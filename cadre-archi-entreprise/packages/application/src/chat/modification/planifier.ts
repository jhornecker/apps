import {
  CATALOGUE_SAISIE, coutTotalDemande, ORDRE_COMMANDES,
  type ChangementNormalise, type ChampSaisie, type CommandeSaisie, type Initiative, type LigneSaisie, type LotInitiative, type Objet, type SignalSaisie, type SousEnveloppe,
  type TypeSaisie, type ValeurAffichee, type ValeurNormalisee,
} from '@cadre/domaine'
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
    default: return o[champ]
  }
}

// --- Affichage -------------------------------------------------------------------------------------------------------

const VIDE: ValeurAffichee = { genre: 'vide' }
const coupe = (t: string, n: number): string => (t.length > n ? t.slice(0, n) : t)

const lignesDe = (v: unknown): readonly SousEnveloppe[] => (Array.isArray(v) ? (v as SousEnveloppe[]) : [])

/** Valeur montrée sur la carte : typée, le front la met en forme. `brut` est une valeur stockée **ou** normalisée du même champ. */
export const afficher = (champ: ChampSaisie, brut: unknown): ValeurAffichee => {
  if (brut === null || brut === undefined || brut === '' || (Array.isArray(brut) && brut.length === 0 && champ.genre !== 'sous_enveloppes')) return VIDE
  switch (champ.genre) {
    case 'texte': return typeof brut === 'string' ? { genre: 'texte', texte: coupe(brut, 500) } : VIDE
    case 'texte_long': return typeof brut === 'string' ? { genre: 'texte_long', extrait: coupe(brut, 300), longueur: brut.length } : VIDE
    case 'code': case 'code_parametre': case 'statut':
      return Array.isArray(brut) ? { genre: 'codes', codes: brut.map(String).slice(0, 30) } : { genre: 'code', code: coupe(String(brut), 60) }
    case 'nombre': case 'note_valeur': case 'note_taille': return typeof brut === 'number' ? { genre: 'nombre', nombre: brut } : VIDE
    case 'montant': return typeof brut === 'number' ? { genre: 'montant', euros: brut } : VIDE
    case 'trimestre': return typeof brut === 'string' ? { genre: 'trimestre', trimestre: brut as `${number}-T${1 | 2 | 3 | 4}` } : VIDE
    case 'date': return typeof brut === 'string' ? { genre: 'date', date: brut } : VIDE
    case 'liste_textes': return Array.isArray(brut) ? { genre: 'liste', elements: brut.map((e) => coupe(String(e), 200)).slice(0, 50) } : VIDE
    case 'sous_enveloppes': {
      const lignes = lignesDe(brut)
      return lignes.length === 0 ? VIDE : {
        genre: 'sous_enveloppes',
        lignes: lignes.map((l) => ({ montant: l.montant, nature: l.nature, source: l.source, libelle: l.libelle ?? null })),
        total: lignes.reduce((s, l) => s + l.montant, 0),
      }
    }
    case 'run': return estBrut(brut) && typeof brut['annuel'] === 'number' ? { genre: 'run', annuel: brut['annuel'], nature: brut['nature'] as 'autre', debut: brut['debut'] as 'livraison' } : VIDE
    case 'reference': return { genre: 'reference', id: coupe(String(brut), 40), titre: null }
  }
}

/** Sous-enveloppes après le changement : en mode `ajouter`, les lignes actuelles puis les nouvelles ; sinon les nouvelles. */
export const sousEnveloppesApres = (actuelles: readonly SousEnveloppe[], valeur: ValeurNormalisee): readonly SousEnveloppe[] => {
  if (typeof valeur !== 'object' || valeur === null || Array.isArray(valeur) || !('mode' in valeur)) return actuelles
  const nouvelles = valeur.lignes.map((l): SousEnveloppe => ({ montant: l.montant, nature: l.nature, source: l.source, libelle: l.libelle }))
  return valeur.mode === 'ajouter' ? [...actuelles, ...nouvelles] : nouvelles
}

/** Valeur « après » d'un changement, prête à afficher et à comparer (sous-enveloppes : résultat du mode). */
export const valeurApres = (champ: ChampSaisie, c: ChangementNormalise, cible: CibleChargee): unknown =>
  champ.genre === 'sous_enveloppes' ? sousEnveloppesApres(lignesDe(valeurActuelle(cible, champ.champ)), c.valeur) : c.valeur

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

/**
 * Étapes de la proposition, dans l'ordre de `ORDRE_COMMANDES`. Une seule étape par commande : ses champs sont regroupés. Les
 * changements sont déjà normalisés et vérifiés ; l'entrée de chaque commande est typée par `CasSaisie`.
 */
export const planifierSaisie = (cible: CibleChargee, changements: readonly ChangementNormalise[]): readonly EtapeSaisie[] => {
  const catalogue = CATALOGUE_SAISIE[cible.type]
  const parCommande = new Map<CommandeSaisie, ChangementNormalise[]>()
  for (const c of changements) {
    const champ = catalogue.find((x) => x.champ === c.champ)
    if (champ === undefined) continue
    parCommande.set(champ.commande, [...(parCommande.get(champ.commande) ?? []), c])
  }
  const etapes: EtapeSaisie[] = []
  const id = cible.objet.id
  for (const commande of ORDRE_COMMANDES) {
    const liste = parCommande.get(commande)
    if (liste === undefined) continue
    const champs = Object.fromEntries(liste.map((c) => [c.champ, c.valeur]))
    switch (commande) {
      case 'modifierObjet': etapes.push({ commande, entree: { id: id as EntreeEtape<'modifierObjet'>['id'], champs } }); break
      case 'modifierRegle': etapes.push({ commande, entree: { id, ...champs } as EntreeEtape<'modifierRegle'> }); break
      case 'mettreAJourApplication': etapes.push({ commande, entree: { id, ...champs } as EntreeEtape<'mettreAJourApplication'> }); break
      case 'definirPriorite': {
        const v = texte(liste[0]?.valeur ?? null)
        if (v === null) break // `normaliser` refuse `null` pour la priorité : jamais d'écriture sans valeur.
        etapes.push({ commande, entree: { id: id as EntreeEtape<'definirPriorite'>['id'], priorite: v as EntreeEtape<'definirPriorite'>['priorite'] } })
        break
      }
      case 'noterValeur': {
        const entree: { -readonly [K in keyof EntreeEtape<'noterValeur'>]: EntreeEtape<'noterValeur'>[K] } = { id }
        for (const c of liste) {
          if ((NOTES as readonly string[]).includes(c.champ)) Object.assign(entree, { [c.champ]: typeof c.valeur === 'number' ? c.valeur : null })
          else if (c.champ === 'natureValeur') entree.nature = Array.isArray(c.valeur) ? c.valeur.map(String) : typeof c.valeur === 'string' ? [c.valeur] : []
          else if (c.champ === 'valeurAttendue') entree.valeurAttendue = texte(c.valeur) ?? null
        }
        etapes.push({ commande, entree })
        break
      }
      case 'definirSousEnveloppes': etapes.push({ commande, entree: { id: id as EntreeEtape<'definirSousEnveloppes'>['id'], sousEnveloppes: lignesFinales(cible, liste[0]?.valeur ?? null) } }); break
      case 'definirRunInitiative': etapes.push({ commande, entree: { id: id as EntreeEtape<'definirRunInitiative'>['id'], run: entreeRun(liste[0]?.valeur ?? null) } }); break
      case 'definirDemarrage': etapes.push({ commande, entree: { id: id as EntreeEtape<'definirDemarrage'>['id'], demarrage: (texte(liste[0]?.valeur ?? null) ?? null) as EntreeEtape<'definirDemarrage'>['demarrage'] } }); break
      case 'definirStatutBudget': etapes.push({ commande, entree: { id: id as EntreeEtape<'definirStatutBudget'>['id'], statut: (texte(liste[0]?.valeur ?? null) ?? null) as EntreeEtape<'definirStatutBudget'>['statut'] } }); break
      case 'changerStatut': etapes.push({ commande, entree: { id: id as EntreeEtape<'changerStatut'>['id'], vers: texte(liste[0]?.valeur ?? null) ?? '' } }); break
      case 'modifierLot': etapes.push({ commande, entree: { lot: cible.lot?.id, ...champs } as EntreeEtape<'modifierLot'> }); break
      case 'changerStatutLot': etapes.push({ commande, entree: { lot: cible.lot?.id, vers: texte(liste[0]?.valeur ?? null) ?? '' } as EntreeEtape<'changerStatutLot'> }); break
    }
  }
  return etapes
}

/** Initiative vue par la cible (l'initiative elle-même, ou celle du lot) ; `null` pour les autres types. */
export const initiativeDe = (cible: CibleChargee): Initiative | null => (cible.objet.type === 'initiative' ? cible.objet : null)
