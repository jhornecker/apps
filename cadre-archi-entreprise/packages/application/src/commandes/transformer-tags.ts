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
export type EntreeTransformerTags = z.input<typeof SchemaEntreeTransformerTags>

/** Une écriture qui lève (panne technique) devient une erreur retournée : la compensation s'applique comme pour tout autre échec. */
const essayer = async (id: string, ecrire: () => Promise<Result<Objet, ErreurCommande>>): Promise<Result<Objet, ErreurCommande>> => {
  try {
    return await ecrire()
  } catch {
    return err({ code: 'fichier_invalide', id, detail: 'exception_ecriture' })
  }
}

/** Longueur maximale du motif de la note commune (au-delà : « … et n autres »). */
const MOTIF_MAX = 500
/** Nombre maximal d'ID rendus dans le chemin d'un refus (au-delà : « +n »). */
const IDS_REFUS_MAX = 20

/** Motif de la note commune : code neutre et paramètres (« tags : renommer « Impact » en « Impacts »), borné à 500 caractères. */
const motifDe = (t: Transformation): string => {
  switch (t.type) {
    case 'renommer_famille': return `tags : renommer « ${t.de} » en « ${t.vers} »`.slice(0, MOTIF_MAX)
    case 'supprimer_valeur': return `tags : supprimer « ${t.valeur} » (${t.famille})`.slice(0, MOTIF_MAX)
    case 'fusionner_valeurs': {
      const fin = (n: number): string => `${n > 0 ? ` … et ${String(n)} autres` : ''} en « ${t.vers} » (${t.famille})`
      let retenus = t.de.length
      const texte = (n: number): string => `tags : fusionner ${t.de.slice(0, n).map((d) => `« ${d} »`).join(', ')}${fin(t.de.length - n)}`
      while (retenus > 1 && texte(retenus).length > MOTIF_MAX) retenus--
      return texte(retenus).slice(0, MOTIF_MAX)
    }
  }
}

/** Objets d'initiative dont les tags changent, avant et après, tous validés ; un refus liste les objets refusés. */
const calculerTransformation = async (
  deps: DepsEcriture, transformation: Transformation, auteur: string,
): Promise<Result<{ avant: Objet[]; apres: Objet[] }, ErreurCommande>> => {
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
    return err(validation(cheminRefus(refuses), detail))
  }
  return ok({ avant, apres })
}

/** Réécrit les objets dans leur état d'avant ; un rétablissement qui échoue est consigné au journal technique. */
const retablir = async (deps: DepsTransformerTags, objets: readonly Objet[], auteur: string): Promise<void> => {
  for (const o of objets) {
    const retabli = await essayer(o.id, () => ecrireObjet(deps, o, auteur, noteAction('transformerTags', { motif: 'tags : rétablissement après échec' })))
    if (!retabli.ok) deps.journalTechnique?.ecrire('avertissement', 'transformer_tags_compensation_echec', { objet: o.id })
  }
}

/** Écrit chaque objet ; au premier échec, rétablit les objets écrits (et celui dont l'écriture a levé) dans leur état d'avant. */
const ecrireAvecCompensation = async (
  deps: DepsTransformerTags, avant: readonly Objet[], apres: readonly Objet[], auteur: string, note: ReturnType<typeof noteAction>,
): Promise<Result<null, ErreurCommande>> => {
  const tentes: Objet[] = []
  for (const [i, objet] of apres.entries()) {
    const original = avant[i]
    const ecrit = await essayer(objet.id, () => ecrireObjet(deps, objet, auteur, note))
    if (ecrit.ok && original !== undefined) tentes.push(original)
    if (!ecrit.ok) {
      if (original !== undefined && ecrit.erreur.code === 'fichier_invalide' && ecrit.erreur.detail === 'exception_ecriture') tentes.push(original)
      await retablir(deps, tentes, auteur)
      deps.journalTechnique?.ecrire('avertissement', 'transformer_tags_interrompue', { objet: objet.id, ecrits: tentes.length })
      return err({ code: 'transformation_interrompue', id: objet.id })
    }
  }
  return ok(null)
}

/** Chemin d'un refus : les ID concernés, bornés (« INI-001,… ,+n »). */
const cheminRefus = (ids: readonly string[]): string => (ids.length <= IDS_REFUS_MAX ? ids.join(',') : `${ids.slice(0, IDS_REFUS_MAX).join(',')},+${String(ids.length - IDS_REFUS_MAX)}`)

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
      const calcule = await calculerTransformation(deps, transformation, auteur)
      if (!calcule.ok) return calcule
      const { avant, apres } = calcule.valeur
      // 3. Écritures, avec compensation : les objets écrits (et celui dont l'écriture a levé) sont rétablis dans leur état d'avant.
      const note = noteAction('transformerTags', { motif: motifDe(transformation) })
      const ecrites = await ecrireAvecCompensation(deps, avant, apres, auteur, note)
      if (!ecrites.ok) return ecrites
      deps.journalTechnique?.ecrire('info', 'transformer_tags', { transformation: transformation.type, modifies: apres.length })
      return ok({ modifies: apres.length })
    })
  }
