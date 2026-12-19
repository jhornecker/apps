import {
  CATALOGUE_SAISIE, coutTotalDemande, ORDRE_COMMANDES,
  type ChangementNormalise, type ChampSaisie, type CommandeSaisie, type Initiative, type LigneSaisie, type LotInitiative, type Objet, type SignalSaisie, type SousEnveloppe,
  type TypeSaisie, type ValeurAffichee, type ValeurNormalisee,
} from '@cadre/domaine'
import { empreinteObjet } from '../../commandes/empreinte.ts'
import type { CasSaisie } from './cas-saisie.ts'

/**
 * Plan d'exécution d'une proposition de modification (UX-E13-L1, RG-MOD-09) : les changements normalisés, regroupés par commande existante
 * et rangés dans `ORDRE_COMMANDES`, plus les lignes « avant → après » de la carte. Pur : aucune lecture, aucune écriture.
 */

/** Entrée de la commande `K`, telle que la commande la reçoit. */
export type EntreeEtape<K extends CommandeSaisie> = Parameters<CasSaisie[K]>[0]
/** Une étape : la commande et son entrée, typées ensemble. */
export type EtapeSaisie = { [K in CommandeSaisie]: { readonly commande: K; readonly entree: EntreeEtape<K> } }[CommandeSaisie]

/** Ce que la proposition vise : l'objet (l'initiative pour un lot) et, pour un lot, le lot. */
export type CibleChargee = { readonly type: TypeSaisie; readonly objet: Objet; readonly lot: LotInitiative | null }

const texte = (v: ValeurNormalisee): string | null | undefined => (typeof v === 'string' ? v : v === null ? null : undefined)

type Brut = Readonly<Record<string, unknown>>
const estBrut = (v: unknown): v is Brut => typeof v === 'object' && v !== null

// --- Valeur actuelle d'un champ (avant) ----------------------------------------------------------------------------------

/** Valeur actuelle du champ du catalogue, telle que stockée ; `undefined` si l'objet ne la porte pas. */
export const valeurActuelle = (cible: CibleChargee, champ: string): unknown => {
  if (cible.lot !== null) return (cible.lot as Brut)[champ]
  const o = cible.objet as Brut
  if (cible.objet.type !== 'initiative') return o[champ]
  const i = cible.objet
  switch (champ) {
    case 'valeurMetier': case 'urgence': case 'reductionRisque': case 'effetLevier': case 'taille': return i.wsjf?.[champ] ?? null
    case 'natureValeur': return i.valeur.nature
    case 'valeurAttendue': return i.valeur.valeurAttendue ?? null
    case 'transversesPct': return Object.entries(i.transversesPct).sort((a, b) => a[0].localeCompare(b[0])).map(([code, pourcentage]) => ({ code, pourcentage }))
    case 'modulation': return [...i.modulation].sort((a, b) => a.trimestre.localeCompare(b.trimestre)).map((m) => ({ trimestre: m.trimestre, montant: m.montant }))
    default: return o[champ]
  }
}

// --- Affichage -------------------------------------------------------------------------------------------------------

const VIDE: ValeurAffichee = { genre: 'vide' }
const coupe = (t: string, n: number): string => (t.length > n ? t.slice(0, n) : t)

const lignesDe = (v: unknown): readonly SousEnveloppe[] => (Array.isArray(v) ? (v as SousEnveloppe[]) : [])

type Afficheur = (brut: unknown) => ValeurAffichee

const texteSimple: Afficheur = (brut) => (typeof brut === 'string' ? { genre: 'texte', texte: coupe(brut, 500) } : VIDE)
const texteLong: Afficheur = (brut) => (typeof brut === 'string' ? { genre: 'texte_long', extrait: coupe(brut, 300), longueur: brut.length } : VIDE)
const codes: Afficheur = (brut) => (Array.isArray(brut) ? { genre: 'codes', codes: brut.map(String).slice(0, 30) } : { genre: 'code', code: coupe(String(brut), 60) })
const nombre: Afficheur = (brut) => (typeof brut === 'number' ? { genre: 'nombre', nombre: brut } : VIDE)
const montant: Afficheur = (brut) => (typeof brut === 'number' ? { genre: 'montant', euros: brut } : VIDE)
const trimestre: Afficheur = (brut) => (typeof brut === 'string' ? { genre: 'trimestre', trimestre: brut as `${number}-T${1 | 2 | 3 | 4}` } : VIDE)
const date: Afficheur = (brut) => (typeof brut === 'string' ? { genre: 'date', date: brut } : VIDE)
const lotsAffiches: Afficheur = (brut) => (Array.isArray(brut) && brut.length > 0
  ? { genre: 'liste', elements: (brut as { titre?: unknown; dureeTrimestres?: unknown }[]).slice(0, 50).map((l) => `${coupe(String(l.titre), 150)}${typeof l.dureeTrimestres === 'number' ? ` (${String(l.dureeTrimestres)} T)` : ''}`) }
  : VIDE)
const listeTextes: Afficheur = (brut) => (Array.isArray(brut) ? { genre: 'liste', elements: brut.map((e) => coupe(String(e), 200)).slice(0, 50) } : VIDE)
const run: Afficheur = (brut) => (estBrut(brut) && typeof brut['annuel'] === 'number' ? { genre: 'run', annuel: brut['annuel'], nature: (brut['nature'] ?? 'autre') as 'autre', debut: (brut['debut'] ?? 'livraison') as 'livraison' } : VIDE)
const reference: Afficheur = (brut) => ({ genre: 'reference', id: coupe(String(brut), 40), titre: null })
const sousEnveloppes: Afficheur = (brut) => {
  const lignes = lignesDe(brut)
  return lignes.length === 0 ? VIDE : {
    genre: 'sous_enveloppes',
    lignes: lignes.map((l) => ({ montant: l.montant, nature: l.nature, source: l.source, libelle: l.libelle ?? null })),
    total: lignes.reduce((s, l) => s + l.montant, 0),
  }
}

type LignePct = { readonly code: string; readonly pourcentage: number | null }
type LigneTrimestre = { readonly trimestre: `${number}-T${1 | 2 | 3 | 4}`; readonly montant: number | null }
const pourcentages: Afficheur = (brut) => (Array.isArray(brut) ? { genre: 'pourcentages', lignes: (brut as LignePct[]).map((l) => ({ code: coupe(l.code, 60), pourcentage: l.pourcentage })).slice(0, 20) } : VIDE)
const repartition: Afficheur = (brut) => {
  if (!Array.isArray(brut)) return VIDE
  const lignes = (brut as LigneTrimestre[]).slice(0, 40).map((l) => ({ trimestre: l.trimestre, montant: l.montant }))
  return { genre: 'repartition', lignes, total: lignes.reduce((t, l) => t + (l.montant ?? 0), 0) }
}

const AFFICHEURS: Readonly<Record<ChampSaisie['genre'], Afficheur>> = {
  texte: texteSimple, texte_long: texteLong, code: codes, code_parametre: codes, statut: codes, nombre, note_valeur: nombre, note_taille: nombre,
  montant, trimestre, date, liste_textes: listeTextes, sous_enveloppes: sousEnveloppes, run, lots: lotsAffiches, reference, pourcentages, repartition,
}

const estVide = (champ: ChampSaisie, brut: unknown): boolean =>
  brut === null || brut === undefined || brut === '' || (Array.isArray(brut) && brut.length === 0 && champ.genre !== 'sous_enveloppes')

/** Valeur montrée sur la carte : typée, le front la met en forme. `brut` est une valeur stockée **ou** normalisée du même champ. */
export const afficher = (champ: ChampSaisie, brut: unknown): ValeurAffichee => (estVide(champ, brut) ? VIDE : AFFICHEURS[champ.genre](brut))

/** Sous-enveloppes après le changement : en mode `ajouter`, les lignes actuelles puis les nouvelles ; sinon les nouvelles. */
export const sousEnveloppesApres = (actuelles: readonly SousEnveloppe[], valeur: ValeurNormalisee): readonly SousEnveloppe[] => {
  if (typeof valeur !== 'object' || valeur === null || Array.isArray(valeur) || !('mode' in valeur)) return actuelles
  const nouvelles = valeur.lignes.map((l): SousEnveloppe => ({ montant: l.montant, nature: l.nature, source: l.source, libelle: l.libelle }))
  return valeur.mode === 'ajouter' ? [...actuelles, ...nouvelles] : nouvelles
}

/**
 * Pourcentages ou répartition après le changement : les lignes actuelles, remplacées ligne à ligne par les nouvelles (clé = code ou trimestre) ;
 * une valeur nulle retire la ligne (taux de l'exercice, prévu d'origine). Triées par clé.
 */
const fusionner = <L extends Readonly<Record<string, unknown>>>(actuelles: unknown, nouvelles: ValeurNormalisee, cle: 'code' | 'trimestre', valeur: 'pourcentage' | 'montant'): L[] => {
  const par = new Map<string, L>()
  for (const l of (Array.isArray(actuelles) ? actuelles : []) as L[]) par.set(String(l[cle]), l)
  for (const l of (Array.isArray(nouvelles) ? nouvelles : []) as unknown as L[]) {
    if (l[valeur] === null) par.delete(String(l[cle]))
    else par.set(String(l[cle]), l)
  }
  return [...par.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([, l]) => l)
}

/** Valeur « après » d'un changement, prête à afficher et à comparer (sous-enveloppes : résultat du mode ; pourcentages et répartition : fusion). */
export const valeurApres = (champ: ChampSaisie, c: ChangementNormalise, cible: CibleChargee): unknown => {
  if (champ.genre === 'sous_enveloppes') return sousEnveloppesApres(lignesDe(valeurActuelle(cible, champ.champ)), c.valeur)
  if (champ.genre === 'pourcentages') return fusionner(valeurActuelle(cible, champ.champ), c.valeur, 'code', 'pourcentage')
  if (champ.genre === 'repartition') return fusionner(valeurActuelle(cible, champ.champ), c.valeur, 'trimestre', 'montant')
  return c.valeur
}

/** Vrai si le changement ne change rien (valeur normalisée égale à la valeur actuelle). */
export const estInchange = (champ: ChampSaisie, c: ChangementNormalise, cible: CibleChargee): boolean => {
  const avant = valeurActuelle(cible, champ.champ)
  const apres = valeurApres(champ, c, cible)
  const norm = (v: unknown): string => JSON.stringify(v === undefined || v === '' || (Array.isArray(v) && v.length === 0) ? null : v)
  return norm(avant) === norm(apres)
}

/** Lignes de la carte : une par changement (avec la note de lecture du champ, s'il y en a une), plus le coût total demandé quand le chiffrage change (ligne dérivée, `derive: true`). */
export const lignesSaisie = (
  cible: CibleChargee, changements: readonly ChangementNormalise[], tauxAccompagnementPct: number | null, notes: ReadonlyMap<string, SignalSaisie> = new Map(),
): readonly LigneSaisie[] => {
  const catalogue = CATALOGUE_SAISIE[cible.type]
  const lignes: LigneSaisie[] = []
  for (const c of changements) {
    const champ = catalogue.find((x) => x.champ === c.champ)
    if (champ === undefined) continue
    lignes.push({ champ: c.champ, avant: afficher(champ, valeurActuelle(cible, c.champ)), apres: afficher(champ, valeurApres(champ, c, cible)), derive: false, note: notes.get(c.champ) ?? null, appui: null })
  }
  const se = changements.find((c) => c.champ === 'sousEnveloppes')
  if (se !== undefined && cible.objet.type === 'initiative' && tauxAccompagnementPct !== null) {
    const avant = coutTotalDemande({ sousEnveloppes: cible.objet.sousEnveloppes }, tauxAccompagnementPct)
    const apres = coutTotalDemande({ sousEnveloppes: [...sousEnveloppesApres(cible.objet.sousEnveloppes, se.valeur)] }, tauxAccompagnementPct)
    lignes.push({ champ: 'coutTotalDemande', avant: { genre: 'montant', euros: Math.round(avant) }, apres: { genre: 'montant', euros: Math.round(apres) }, derive: true, note: null, appui: null })
  }
  return lignes
}

// --- Plan ------------------------------------------------------------------------------------------------------------

const NOTES = ['valeurMetier', 'urgence', 'reductionRisque', 'effetLevier', 'taille'] as const

/** Sous-enveloppes à écrire : les lignes finales (la commande remplace toujours). */
const lignesFinales = (cible: CibleChargee, valeur: ValeurNormalisee): SousEnveloppe[] => [...sousEnveloppesApres(cible.objet.type === 'initiative' ? cible.objet.sousEnveloppes : [], valeur)]

const entreeRun = (valeur: ValeurNormalisee): EntreeEtape<'definirRunInitiative'>['run'] =>
  typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur) && 'annuel' in valeur ? valeur : null

const entreeNoterValeur = (id: string, liste: readonly ChangementNormalise[]): EntreeEtape<'noterValeur'> => {
  const entree: { -readonly [K in keyof EntreeEtape<'noterValeur'>]: EntreeEtape<'noterValeur'>[K] } = { id }
  for (const c of liste) {
    if ((NOTES as readonly string[]).includes(c.champ)) Object.assign(entree, { [c.champ]: typeof c.valeur === 'number' ? c.valeur : null })
    else if (c.champ === 'natureValeur') entree.nature = Array.isArray(c.valeur) ? c.valeur.map(String) : typeof c.valeur === 'string' ? [c.valeur] : []
    else if (c.champ === 'valeurAttendue') entree.valeurAttendue = texte(c.valeur) ?? null
  }
  return entree
}

type Contexte = { readonly cible: CibleChargee; readonly id: string; readonly liste: readonly ChangementNormalise[]; readonly valeur: ValeurNormalisee; readonly dit: string | null }
type Fabrique = (x: Contexte) => EtapeSaisie | null

const champsDe = (liste: readonly ChangementNormalise[]): Record<string, ValeurNormalisee> => Object.fromEntries(liste.map((c) => [c.champ, c.valeur]))

const FABRIQUES: { readonly [K in CommandeSaisie]: Fabrique } = {
  modifierObjet: (x) => ({ commande: 'modifierObjet', entree: { id: x.id as EntreeEtape<'modifierObjet'>['id'], champs: champsDe(x.liste) } }),
  modifierRegle: (x) => ({ commande: 'modifierRegle', entree: { id: x.id, ...champsDe(x.liste) } as EntreeEtape<'modifierRegle'> }),
  mettreAJourApplication: (x) => ({ commande: 'mettreAJourApplication', entree: { id: x.id, ...champsDe(x.liste) } as EntreeEtape<'mettreAJourApplication'> }),
  // `normaliser` refuse `null` pour la priorité : jamais d'écriture sans valeur.
  definirPriorite: (x) => (x.dit === null ? null : { commande: 'definirPriorite', entree: { id: x.id as EntreeEtape<'definirPriorite'>['id'], priorite: x.dit as EntreeEtape<'definirPriorite'>['priorite'] } }),
  noterValeur: (x) => ({ commande: 'noterValeur', entree: entreeNoterValeur(x.id, x.liste) }),
  definirSousEnveloppes: (x) => ({ commande: 'definirSousEnveloppes', entree: { id: x.id as EntreeEtape<'definirSousEnveloppes'>['id'], sousEnveloppes: lignesFinales(x.cible, x.valeur) } }),
  definirRunInitiative: (x) => ({ commande: 'definirRunInitiative', entree: { id: x.id as EntreeEtape<'definirRunInitiative'>['id'], run: entreeRun(x.valeur) } }),
  definirDemarrage: (x) => ({ commande: 'definirDemarrage', entree: { id: x.id as EntreeEtape<'definirDemarrage'>['id'], demarrage: x.dit as EntreeEtape<'definirDemarrage'>['demarrage'] } }),
  definirStatutBudget: (x) => ({ commande: 'definirStatutBudget', entree: { id: x.id as EntreeEtape<'definirStatutBudget'>['id'], statut: x.dit as EntreeEtape<'definirStatutBudget'>['statut'] } }),
  changerStatut: (x) => ({ commande: 'changerStatut', entree: { id: x.id as EntreeEtape<'changerStatut'>['id'], vers: x.dit ?? '' } }),
  modifierLot: (x) => ({ commande: 'modifierLot', entree: { lot: x.cible.lot?.id, ...champsDe(x.liste) } as EntreeEtape<'modifierLot'> }),
  changerStatutLot: (x) => ({ commande: 'changerStatutLot', entree: { lot: x.cible.lot?.id, vers: x.dit ?? '' } as EntreeEtape<'changerStatutLot'> }),
  // Création par l'assistant : le build en une somme (porte A). L'empreinte est relue à l'exécution (les étapes précédentes ont pu écrire).
  chiffrerInitiative: (x) => ({ commande: 'chiffrerInitiative', entree: { id: x.id as EntreeEtape<'chiffrerInitiative'>['id'], empreinte: empreinteObjet(x.cible.objet), porte: 'a', build: typeof x.valeur === 'number' ? x.valeur : undefined } }),
  enregistrerLots: (x) => ({
    commande: 'enregistrerLots',
    entree: { id: x.id as EntreeEtape<'enregistrerLots'>['id'], avecLots: true, lots: (Array.isArray(x.valeur) ? x.valeur : []).flatMap((l) => (typeof l === 'object' && l !== null && 'titre' in l ? [{ titre: String(l.titre), dureeTrimestres: 'dureeTrimestres' in l && typeof l.dureeTrimestres === 'number' ? l.dureeTrimestres : null }] : [])) },
  }),
  // La commande remplace tous les pourcentages propres à l'initiative : elle reçoit la fusion (actuels + changés, nuls retirés).
  definirTransversesInitiative: (x) => ({
    commande: 'definirTransversesInitiative',
    entree: {
      id: x.id as EntreeEtape<'definirTransversesInitiative'>['id'],
      transversesPct: Object.fromEntries(fusionner<LignePct>(valeurActuelle(x.cible, 'transversesPct'), x.valeur, 'code', 'pourcentage').map((l) => [l.code, l.pourcentage ?? 0])),
    } as EntreeEtape<'definirTransversesInitiative'>,
  }),
  // La modulation s'écrit trimestre par trimestre : un `null` remet le prévu d'origine.
  modulerTrimestres: (x) => ({
    commande: 'modulerTrimestres',
    entree: { id: x.id as EntreeEtape<'modulerTrimestres'>['id'], trimestres: (Array.isArray(x.valeur) ? x.valeur : []) as unknown as LigneTrimestre[] } as EntreeEtape<'modulerTrimestres'>,
  }),
}

/** L'étape d'une commande et de ses changements regroupés ; `null` quand il n'y a rien à écrire (une priorité sans valeur). */
const etapeDe = (cible: CibleChargee, commande: CommandeSaisie, liste: readonly ChangementNormalise[]): EtapeSaisie | null => {
  const valeur = liste[0]?.valeur ?? null
  return FABRIQUES[commande]({ cible, id: cible.objet.id, liste, valeur, dit: texte(valeur) ?? null })
}

/** Les changements regroupés par commande du catalogue (un changement hors catalogue est ignoré). */
const parCommandeDe = (cible: CibleChargee, changements: readonly ChangementNormalise[]): Map<CommandeSaisie, ChangementNormalise[]> => {
  const catalogue = CATALOGUE_SAISIE[cible.type]
  const parCommande = new Map<CommandeSaisie, ChangementNormalise[]>()
  for (const c of changements) {
    const champ = catalogue.find((x) => x.champ === c.champ)
    if (champ !== undefined) parCommande.set(champ.commande, [...(parCommande.get(champ.commande) ?? []), c])
  }
  return parCommande
}

/**
 * Étapes de la proposition, dans l'ordre de `ORDRE_COMMANDES`. Une seule étape par commande : ses champs sont regroupés. Les
 * changements sont déjà normalisés et vérifiés ; l'entrée de chaque commande est typée par `CasSaisie`.
 */
export const planifierSaisie = (cible: CibleChargee, changements: readonly ChangementNormalise[]): readonly EtapeSaisie[] => {
  const parCommande = parCommandeDe(cible, changements)
  return ORDRE_COMMANDES.flatMap((commande) => {
    const liste = parCommande.get(commande)
    const etape = liste === undefined ? null : etapeDe(cible, commande, liste)
    return etape === null ? [] : [etape]
  })
}

/** Initiative vue par la cible (l'initiative elle-même, ou celle du lot) ; `null` pour les autres types. */
export const initiativeDe = (cible: CibleChargee): Initiative | null => (cible.objet.type === 'initiative' ? cible.objet : null)
