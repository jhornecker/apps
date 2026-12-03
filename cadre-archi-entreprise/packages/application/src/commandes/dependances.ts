import {
  calculerDependances, CibleDependance, DependanceDeclaree, err, erreursDependances, LotIniId, ObjetId, ok, SourceDependance,
  type Initiative, type IniId, type LienLot, type Result,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, ecrireObjet, enEcriture, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']

/** Initiative qui porte la source : l'ID du lot sans son suffixe `-L<n>`, ou l'ID de l'initiative. */
const initiativeDeLaSource = (source: string): IniId => (LotIniId.safeParse(source).success ? source.slice(0, source.lastIndexOf('-L')) : source) as IniId

export type EntreeDeclarerDependance = {
  /** Lot (`INI-009-L2`), ou initiative (`INI-009` : son lot implicite, ou l'initiative entière si elle a des lots). */
  source: string
  /** Lot, initiative (équivaut à son dernier lot) ou décision. */
  cible: string
  nature?: string | undefined
  criticite?: string | undefined
  justification?: string | null | undefined
  livrableAttendu?: string | null | undefined
  /** Proposée par l'assistant : à confirmer par un humain (le lien porte alors `aConfirmer`). */
  aConfirmer?: boolean | undefined
}

export type ResultatDependance = {
  initiative: Initiative
  /** Chemin du cycle que la dépendance ferme (`A → B → … → A`) ; `null` : aucun. Un cycle est signalé, jamais refusé (RG-DEP-01). */
  cycle: readonly string[] | null
}

type Miseajour = (initiative: Initiative) => Result<{ initiative: Initiative; cle: string }, ErreurCommande>

/**
 * Garde commune : rôle de la matrice, puis rôle sur l'initiative (architecte, ou porteur d'une initiative en instruction), initiative
 * non finale ; le tout exclusif (verrou d'écriture). `transformer` rend l'initiative modifiée et la clé `source>cible` du lien touché.
 */
const modifierDependances = async (
  deps: DepsEcriture,
  action: Action,
  initiativeId: IniId,
  verifierCible: (initiatives: readonly Initiative[]) => Promise<Result<null, ErreurCommande>>,
  transformer: Miseajour,
): Promise<Result<ResultatDependance, ErreurCommande>> => {
  const acces = autoriser(deps, action, initiativeId)
  if (!acces.ok) return acces
  const utilisateur = acces.valeur
  return enEcriture(async () => {
    const lue = await charger(deps.depot, initiativeId, 'initiative')
    if (!lue.ok) return lue
    if (!roleSurObjet(lue.valeur, utilisateur)) {
      deps.journal.refus({ utilisateur: utilisateur.id, usecase: action, raison: 'role_insuffisant', objet: initiativeId })
      return err({ code: 'non_autorise', usecase: action })
    }
    const final = refuserSiFinal(lue.valeur, FINALS)
    if (!final.ok) return final
    const modifiee = transformer(lue.valeur)
    if (!modifiee.ok) return modifiee
    const initiatives = (await deps.depot.lister('initiative')).filter((o): o is Initiative => o.type === 'initiative')
    const verifiee = await verifierCible(initiatives)
    if (!verifiee.ok) return verifiee
    // Tout est validé (schéma, cohérence, auto-dépendance résolue) avant la première écriture.
    const prepare = await preparer(deps, modifiee.valeur.initiative, utilisateur.id)
    if (!prepare.ok) return prepare
    const ecrite = prepare.valeur as Initiative
    const apres = initiatives.map((i) => (i.id === ecrite.id ? ecrite : i))
    const soi = erreursDependances(apres, ecrite.id)[0]
    if (soi !== undefined) return err(soi)
    const ecrit = await ecrireObjet(deps, ecrite, utilisateur.id)
    if (!ecrit.ok) return ecrit
    const calcul = calculerDependances(apres.map((i) => (i.id === ecrite.id ? (ecrit.valeur as Initiative) : i)), { aujourdhui: deps.horloge.aujourdhui(), placements: {}, decisions: [], derogations: [] })
    const cycle = calcul.dependances.find((d) => d.id === modifiee.valeur.cle)?.cycle ?? null
    return ok({ initiative: ecrit.valeur as Initiative, cycle })
  })
}

/**
 * Déclare (ou modifie) une dépendance : la source est un lot ou une initiative, la cible un lot, une initiative ou une décision. Le lien
 * est écrit dans le fichier de la source (entrée de lot, ou liens de l'initiative) ; le sens inverse vient de l'index. Il existe au plus
 * une dépendance par couple source/cible : redéclarer remplace la nature, la criticité et les textes.
 *
 * Refus : cible inconnue, auto-dépendance (y compris résolue : un lot qui dépend de sa propre initiative dont il est le dernier lot),
 * `livrable_attendu` manquant pour la nature `livrable`, initiative finale, rôle. **Jamais** pour un cycle : il est enregistré, rendu
 * avec son chemin (RG-DEP-01) et signalé ensuite par les alertes. Dépendre d'une initiative d'un autre portefeuille est permis.
 */
export const declarerDependance =
  (deps: DepsEcriture) =>
  async (entree: EntreeDeclarerDependance): Promise<Result<ResultatDependance, ErreurCommande>> => {
    const source = SourceDependance.safeParse(entree.source)
    if (!source.success) return err(validation('source', 'id_invalide'))
    const cible = CibleDependance.safeParse(entree.cible)
    if (!cible.success) return err(validation('cible', 'id_invalide'))
    const lien = DependanceDeclaree.safeParse({
      type: 'depend_de', cible: cible.data,
      ...(entree.nature === undefined ? {} : { nature: entree.nature }),
      ...(entree.criticite === undefined ? {} : { criticite: entree.criticite }),
      ...(entree.justification === undefined ? {} : { justification: entree.justification }),
      ...(entree.livrableAttendu === undefined ? {} : { livrableAttendu: entree.livrableAttendu }),
      ...(entree.aConfirmer === undefined ? {} : { aConfirmer: entree.aConfirmer }),
    })
    if (!lien.success) return err(validation(lien.error.issues[0]?.path.join('.') ?? 'lien', 'invalide'))
    if (lien.data.nature === 'livrable' && lien.data.livrableAttendu === null) return err(validation('livrableAttendu', 'requis'))
    const idSource = source.data
    const idCible = cible.data
    const estLot = LotIniId.safeParse(idSource).success
    return modifierDependances(
      deps, 'declarerDependance', initiativeDeLaSource(idSource),
      async (initiatives) => {
        const visee = ObjetId.safeParse(idCible)
        const existe = LotIniId.safeParse(idCible).success ? initiatives.some((i) => i.lots.some((l) => l.id === idCible)) : (visee.success && (await deps.depot.lire(visee.data)).ok)
        return existe ? ok(null) : err({ code: 'objet_introuvable', id: idCible })
      },
      (i) => {
        const cle = `${idSource}>${idCible}`
        if (estLot) {
          const lot = i.lots.find((l) => l.id === idSource)
          if (lot === undefined) return err({ code: 'objet_introuvable', id: idSource })
          const liens: LienLot[] = [...lot.liens.filter((l) => !(l.type === 'depend_de' && l.cible === idCible)), lien.data]
          return ok({ initiative: { ...i, lots: i.lots.map((l) => (l.id === lot.id ? { ...l, liens } : l)) }, cle })
        }
        return ok({ initiative: { ...i, liens: [...i.liens.filter((l) => !(l.type === 'depend_de' && l.cible === idCible)), lien.data] }, cle })
      },
    )
  }

export type EntreeRetirerDependance = { source: string; cible: string }

/** Retire la dépendance d'une source vers une cible ; absente : `objet_introuvable`. Les mêmes règles de rôle et d'état que la déclaration. */
export const retirerDependance =
  (deps: DepsEcriture) =>
  async (entree: EntreeRetirerDependance): Promise<Result<ResultatDependance, ErreurCommande>> => {
    const source = SourceDependance.safeParse(entree.source)
    if (!source.success) return err(validation('source', 'id_invalide'))
    const cible = CibleDependance.safeParse(entree.cible)
    if (!cible.success) return err(validation('cible', 'id_invalide'))
    const idSource = source.data
    const idCible = cible.data
    return modifierDependances(
      deps, 'retirerDependance', initiativeDeLaSource(idSource),
      async () => ok(null),
      (i) => {
        const cle = `${idSource}>${idCible}`
        const garde = <T extends { type: string; cible: string }>(liens: readonly T[]): T[] => liens.filter((l) => !(l.type === 'depend_de' && l.cible === idCible))
        if (LotIniId.safeParse(idSource).success) {
          const lot = i.lots.find((l) => l.id === idSource)
          if (!lot?.liens.some((l) => l.type === 'depend_de' && l.cible === idCible)) return err({ code: 'objet_introuvable', id: cle })
          return ok({ initiative: { ...i, lots: i.lots.map((l) => (l.id === lot.id ? { ...l, liens: garde(l.liens) } : l)) }, cle })
        }
        if (!i.liens.some((l) => l.type === 'depend_de' && l.cible === idCible)) return err({ code: 'objet_introuvable', id: cle })
        return ok({ initiative: { ...i, liens: garde(i.liens) }, cle })
      },
    )
  }
