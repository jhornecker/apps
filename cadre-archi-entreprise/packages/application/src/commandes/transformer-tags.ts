import { err, ok, transformerTags as transformerListe, Transformation, type Objet, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import type { Journal } from '../ports/journal.ts'
import { TYPE_TAGS } from '../requetes/parc-tags.ts'
import { ecrireObjet, enEcriture, noteAction, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Renommer une famille, fusionner ou supprimer des valeurs de tags sur **toutes** les initiatives (LLD initiative-enjeu-tags § 2.4) : tout ou rien, sur le
// modèle de `passage-exercice.ts`. 1. Verrou global d'écriture. 2. Lecture, calcul et validation (schéma, cohérence, bornes RG-TAG-03) de chaque initiative
// concernée : aucune écriture si une seule est refusée. 3. Écritures une à une, note commune ; sur un échec, les objets déjà écrits sont réécrits dans leur
// état d'avant (index compris), puis `transformation_interrompue`. 4. Une entrée d'historique par objet (la note), une entrée de synthèse au journal technique.
// Portée : toutes les initiatives, même celles que l'état rendrait non modifiables (les tags sont un classement, pas un contenu figé).

export type DepsTransformerTags = DepsEcriture & { journalTechnique?: Journal | undefined }

/** Entrée de la commande (schéma partagé avec la route : une seule source). */
export const SchemaEntreeTransformerTags = z.strictObject({ type: TYPE_TAGS, transformation: Transformation })
export type EntreeTransformerTags = { type: string; transformation: Transformation }

/** Une écriture qui lève (panne technique) devient une erreur retournée : la compensation s'applique comme pour tout autre échec. */
const essayer = async (id: string, ecrire: () => Promise<Result<Objet, ErreurCommande>>): Promise<Result<Objet, ErreurCommande>> => {
  try {
    return await ecrire()
  } catch {
    return err({ code: 'fichier_invalide', id, detail: 'exception_ecriture' })
  }
}

/** Motif de la note commune : code neutre et paramètres (« tags : renommer « Impact » en « Impacts »). */
const motifDe = (t: Transformation): string => {
  switch (t.type) {
    case 'renommer_famille': return `tags : renommer « ${t.de} » en « ${t.vers} »`
    case 'fusionner_valeurs': return `tags : fusionner ${t.de.map((d) => `« ${d} »`).join(', ')} en « ${t.vers} » (${t.famille})`
    case 'supprimer_valeur': return `tags : supprimer « ${t.valeur} » (${t.famille})`
  }
}

export const transformerTags =
  (deps: DepsTransformerTags) =>
  async (entree: EntreeTransformerTags): Promise<Result<{ modifies: number }, ErreurCommande>> => {
    const acces = autoriser(deps, 'transformerTags')
    if (!acces.ok) return acces
    const lu = SchemaEntreeTransformerTags.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'transformation', 'valeur_invalide'))
    const auteur = acces.valeur.id
    const { transformation } = lu.data
    return enEcriture(async () => {
      // 2. Calcul et validation de tout, avant la première écriture.
      const avant: Objet[] = []
      const apres: Objet[] = []
      const refuses: string[] = []
      let premier: ErreurCommande | undefined
      for (const o of await deps.depot.lister('initiative')) {
        const tags = transformerListe(o.tags, transformation)
        if (tags === undefined) continue
        const prepare = await preparer(deps, { ...o, tags }, auteur)
        if (!prepare.ok) {
          refuses.push(o.id)
          premier ??= prepare.erreur
          continue
        }
        avant.push(o)
        apres.push(prepare.valeur)
      }
      if (refuses.length > 0) {
        const detail = premier?.code === 'validation' ? premier.detail : (premier?.code ?? 'refuse')
        return err(validation(refuses.join(','), detail))
      }
      // 3. Écritures, avec compensation : les objets écrits (et celui dont l'écriture a levé) sont rétablis dans leur état d'avant.
      const note = noteAction('transformerTags', { motif: motifDe(transformation) })
      const tentes: Objet[] = []
      for (const [i, objet] of apres.entries()) {
        const original = avant[i]
        const ecrit = await essayer(objet.id, () => ecrireObjet(deps, objet, auteur, note))
        if (ecrit.ok && original !== undefined) tentes.push(original)
        if (!ecrit.ok) {
          if (original !== undefined && ecrit.erreur.code === 'fichier_invalide' && ecrit.erreur.detail === 'exception_ecriture') tentes.push(original)
          for (const o of tentes) {
            const retabli = await essayer(o.id, () => ecrireObjet(deps, o, auteur, noteAction('transformerTags', { motif: 'tags : rétablissement après échec' })))
            if (!retabli.ok) deps.journalTechnique?.ecrire('avertissement', 'transformer_tags_compensation_echec', { objet: o.id })
          }
          deps.journalTechnique?.ecrire('avertissement', 'transformer_tags_interrompue', { objet: objet.id, ecrits: tentes.length })
          return err({ code: 'transformation_interrompue', id: objet.id })
        }
      }
      deps.journalTechnique?.ecrire('info', 'transformer_tags', { transformation: transformation.type, modifies: apres.length })
      return ok({ modifies: apres.length })
    })
  }
