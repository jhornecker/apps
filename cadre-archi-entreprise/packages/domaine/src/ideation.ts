import { z } from 'zod'
import { IdeId, type EnjId } from './id.ts'
import { IdUtilisateurPerimetre } from './perimetres.ts'
import { BORNES_IDEE, type Idee } from './objets/idee.ts'
import { ajouterJours, compareDatesIso, type DateIso } from './temps.ts'

// Idéation (UX-E17, LLD docs/lld/ideation.md) : réactions, ligne de carte, pile du matcher et affinité. Tout est pur : aucun accès au stockage.

/** Bornes des deux fichiers de réactions (LLD § 2.4). */
export const REACTIONS_BORNES = { personnes: 10000, idees: 2000 } as const

/** `ideation/reactions.json` : les soutiens « +1 » par idée. Fichier absent : aucune réaction. La liste des votants n'est jamais renvoyée. */
export const ReactionsIdees = z
  .record(IdeId, z.strictObject({ votes: z.array(IdUtilisateurPerimetre).max(REACTIONS_BORNES.personnes) }))
  .refine((r) => Object.keys(r).length <= REACTIONS_BORNES.idees, { message: 'trop_d_idees' })
export type ReactionsIdees = z.infer<typeof ReactionsIdees>

/** `parametrage/idees-passees.json` : « Pas pour moi », par personne. Privé : exclu de l'export. */
export const IdeesPassees = z
  .record(IdUtilisateurPerimetre, z.array(IdeId).max(REACTIONS_BORNES.idees))
  .refine((r) => Object.keys(r).length <= REACTIONS_BORNES.personnes, { message: 'trop_de_personnes' })
export type IdeesPassees = z.infer<typeof IdeesPassees>

/**
 * `parametrage/correspondance-personnes.json` (LLD noms-personnes) : identifiant de session (`sub`) → identifiant d'annuaire (`oid` chez Entra), pour retrouver le
 * nom d'une personne citée par une idée. Deux identifiants opaques, rien d'autre ; privé : exclu de l'export. Fichier absent : aucune correspondance.
 */
export const CorrespondancePersonnes = z
  .record(IdUtilisateurPerimetre, z.string().min(1).max(200))
  .refine((r) => Object.keys(r).length <= REACTIONS_BORNES.personnes, { message: 'trop_de_personnes' })
export type CorrespondancePersonnes = z.infer<typeof CorrespondancePersonnes>

/** Bascule le soutien d'une personne : le retire s'il existe (D5), l'ajoute sinon. Rend la liste suivante. */
export const basculerSoutien = (votes: readonly string[], personne: string): { readonly votes: readonly string[]; readonly aVote: boolean } =>
  votes.includes(personne) ? { votes: votes.filter((v) => v !== personne), aVote: false } : { votes: [...votes, personne], aVote: true }

/** Le corps est coupé avant les regex de mise en forme (S5852) : la ligne de carte n'en garde de toute façon que 140 caractères. */
const LONGUEUR_ANALYSE_CARTE = 4000

/** La ligne de la carte : la première phrase du corps, 140 caractères au plus (coupée avec « … »), sans mise en forme markdown courante. */
export const ligneDeCarte = (corps: string): string => {
  const texte = corps.slice(0, LONGUEUR_ANALYSE_CARTE).replaceAll(/[`*_#>]/g, '').replaceAll(/\[([^\]]*)\]\([^)]*\)/g, '$1').replaceAll(/\s+/g, ' ').trim()
  if (texte === '') return ''
  const fin = /[.!?](?:\s|$)/.exec(texte)
  const phrase = fin === null ? texte : texte.slice(0, fin.index + 1)
  return phrase.length <= BORNES_IDEE.ligneCarte ? phrase : `${phrase.slice(0, BORNES_IDEE.ligneCarte - 1).trimEnd()}…`
}

/** Initiales de la tuile neutre d'une idée sans visuel : deux lettres au plus, en majuscules. */
export const initialesDeTitre = (titre: string): string =>
  titre.split(/[\s'’-]+/).filter((m) => /^\p{L}/u.test(m)).slice(0, 2).map((m) => m.slice(0, 1).toLocaleUpperCase('fr')).join('')

type EnjeuxEtPortefeuille = Pick<Idee, 'liens' | 'portefeuille'>

/** Les enjeux visés d'une idée (ses liens `sert`). */
export const enjeuxDeIdee = (idee: Pick<Idee, 'liens'>): readonly EnjId[] => idee.liens.filter((l) => l.type === 'sert').map((l) => l.cible as EnjId)

/** Ce qui est « à vous » (LLD § 5.2) : enjeux de vos idées et de celles que vous aimez, portefeuilles de votre périmètre. */
export type ContexteAffinite = { readonly enjeux: ReadonlySet<string>; readonly portefeuilles: ReadonlySet<string> }

export const contexteAffinite = (idees: readonly EnjeuxEtPortefeuille[], portefeuillesDuPerimetre: readonly string[]): ContexteAffinite => ({
  enjeux: new Set(idees.flatMap((i) => enjeuxDeIdee(i))),
  portefeuilles: new Set(portefeuillesDuPerimetre),
})

/**
 * Affinité (Q4, LLD § 5.2) : la part des éléments de l'idée (ses enjeux visés et son portefeuille) qui sont aussi à la personne, en pourcentage entier.
 * Deux enjeux et un portefeuille, un enjeu et le portefeuille en commun : 2 ÷ 3 = 67. Aucun élément commun, ou aucun élément : `null` (l'écran affiche « — »).
 */
export const affinite = (idee: EnjeuxEtPortefeuille, contexte: ContexteAffinite): number | null => {
  const enjeux = enjeuxDeIdee(idee)
  const total = enjeux.length + (idee.portefeuille === null ? 0 : 1)
  if (total === 0) return null
  const communs = enjeux.filter((e) => contexte.enjeux.has(e)).length + (idee.portefeuille !== null && contexte.portefeuilles.has(idee.portefeuille) ? 1 : 0)
  return communs === 0 ? null : Math.round((communs * 100) / total)
}

/** Ordre de « Mes matchs » : affinité décroissante (sans affinité en dernier), puis votes décroissants, puis ID. */
export const comparerMatchs = (a: { readonly id: string; readonly affinite: number | null; readonly votes: number }, b: typeof a): number =>
  (b.affinite ?? -1) - (a.affinite ?? -1) || b.votes - a.votes || a.id.localeCompare(b.id)

/** Ordre de la pile du matcher : les plus soutenues d'abord, puis les plus récentes, puis ID (stable). */
export const comparerPile = (a: { readonly id: string; readonly votes: number; readonly deposeeLe: string }, b: typeof a): number =>
  b.votes - a.votes || b.deposeeLe.localeCompare(a.deposeeLe) || a.id.localeCompare(b.id)

/**
 * Champs d'idéation omis du fichier tant qu'ils sont nuls (aucune migration, un fichier d'avant se relit à l'identique) : `ideeOrigine` d'une initiative, et pour
 * une idée `visuel`, `gains`, `incorporation`, `archive`, `fusion`, `ecart` et `repriseLe` ; `fusion` d'une initiative (UX-E24).
 */
export const sansIdeationVide = (entete: Record<string, unknown>): Record<string, unknown> => {
  const retire = (o: Record<string, unknown>, cles: readonly string[]): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([k, v]) => !(cles.includes(k) && v === null)))
  if (entete['type'] === 'initiative') return retire(entete, ['ideeOrigine', 'fusion'])
  if (entete['type'] === 'idee') return retire(entete, ['visuel', 'gains', 'incorporation', 'archive', 'fusion', 'ecart', 'repriseLe'])
  return entete
}

// Durée de vie des idées à l'étude (I5, LLD § 5 bis.2). Réglage `parametrage/ideation.yaml` ; l'échéance se calcule à la lecture, jamais stockée.

export const REGLAGES_IDEES_BORNES = { dureeMin: 30, dureeMax: 730, rappelMin: 1, rappelMax: 60 } as const

/** `duree_vie_jours` : 30 à 730, ou 0 = sans limite (180 par défaut) ; `rappel_jours` : 1 à 60 (14 par défaut). */
export const ReglagesIdees = z.strictObject({
  dureeVieJours: z.union([z.literal(0), z.number().int().min(REGLAGES_IDEES_BORNES.dureeMin).max(REGLAGES_IDEES_BORNES.dureeMax)]).default(180),
  rappelJours: z.number().int().min(REGLAGES_IDEES_BORNES.rappelMin).max(REGLAGES_IDEES_BORNES.rappelMax).default(14),
})
export type ReglagesIdees = z.infer<typeof ReglagesIdees>
export const REGLAGES_IDEES_PAR_DEFAUT: ReglagesIdees = { dureeVieJours: 180, rappelJours: 14 }

type VieIdee = Pick<Idee, 'statut' | 'creeLe' | 'repriseLe'>

/** Échéance d'une idée **à l'étude** : le jour de son dépôt (ou de sa reprise après restauration) plus la durée de vie. `null` : sans limite, ou idée qui n'expire pas. */
export const echeanceIdee = (idee: VieIdee, reglages: ReglagesIdees): DateIso | null =>
  idee.statut !== 'a_l_etude' || reglages.dureeVieJours === 0 ? null : ajouterJours(idee.repriseLe ?? idee.creeLe, reglages.dureeVieJours)

/** « Expire le … » ne s'affiche que dans les `rappelJours` derniers jours avant l'échéance (échéance comprise) ; sinon `null`. */
export const expirationAnnoncee = (idee: VieIdee, reglages: ReglagesIdees, aujourdhui: DateIso): DateIso | null => {
  const echeance = echeanceIdee(idee, reglages)
  return echeance !== null && compareDatesIso(aujourdhui, ajouterJours(echeance, -reglages.rappelJours)) >= 0 ? echeance : null
}

/** Idées à archiver ce jour : à l'étude, échéance **passée** (strictement avant aujourd'hui : le jour de l'échéance, l'idée vit encore). */
export const ideesAExpirer = <T extends VieIdee>(idees: readonly T[], reglages: ReglagesIdees, aujourdhui: DateIso): readonly T[] =>
  idees.filter((i) => { const e = echeanceIdee(i, reglages); return e !== null && compareDatesIso(e, aujourdhui) < 0 })

/** Entrée de `modifierParametrageIdees` : les deux réglages, remplacés ensemble. */
export const EntreeModifierParametrageIdees = ReglagesIdees.required()
export type EntreeModifierParametrageIdees = z.infer<typeof EntreeModifierParametrageIdees>
