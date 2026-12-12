import {
  appliquerRegle, champSaisie, type ChampSaisie, type ChangementNormalise, type CommandeSaisie, type ConsigneChamp, type LigneMasse, type MotifInchange, type ObjetId,
  type RaisonLigneMasse, type SousEnveloppe, type ValeurAffichee, type ValeurNormalisee,
} from '@cadre/domaine'
import { empreinteObjet } from '../../commandes/empreinte.ts'
import type { Utilisateur } from '../../ports/identite.ts'
import type { DepsChat } from '../deps.ts'
import { obstacleSaisie } from '../modification/gardes.ts'
import { afficher, estInchange, sousEnveloppesApres, valeurActuelle, valeurApres, type CibleChargee } from '../modification/planifier.ts'
import { chargerCible, type ChargerCible } from '../outils-modification.ts'

type Entree = LigneMasse['valeurs'][number]

/** Le calcul d'un champ de la consigne pour un objet. */
type Calcul =
  | { readonly genre: 'change'; readonly champ: ChampSaisie; readonly changement: ChangementNormalise; readonly entree: Entree }
  | { readonly genre: 'inchange'; readonly motif: MotifInchange; readonly entree: Entree }
  | { readonly genre: 'inapplicable'; readonly champ: string; readonly entree: Entree }

const VIDE: ValeurAffichee = { genre: 'vide' }
const lignesDe = (v: unknown): readonly SousEnveloppe[] => (Array.isArray(v) ? (v as SousEnveloppe[]) : [])

/** Somme des lignes de la nature visée (`toutes` : toutes) : ce que la carte montre pour un pourcentage sur des sous-enveloppes (le front n'additionne rien). */
const sommeVisee = (lignes: readonly { readonly montant: number; readonly nature: string }[], nature: string | null): ValeurAffichee => {
  const visees = lignes.filter((l) => nature === null || nature === 'toutes' || l.nature === nature)
  return visees.length === 0 ? VIDE : { genre: 'montant', euros: visees.reduce((s, l) => s + l.montant, 0) }
}

const calculer = (cible: CibleChargee, c: ConsigneChamp, champ: ChampSaisie): Calcul => {
  const actuelle = valeurActuelle(cible, c.champ)
  const pctSousEnveloppes = c.regle.genre === 'pourcentage' && champ.genre === 'sous_enveloppes'
  const natureVisee = c.regle.genre === 'pourcentage' ? c.regle.nature : null
  const avant = pctSousEnveloppes ? sommeVisee(lignesDe(actuelle), natureVisee) : afficher(champ, actuelle)
  const r = appliquerRegle(champ, c, actuelle)
  if (r === 'regle_inapplicable') return { genre: 'inapplicable', champ: c.champ, entree: { champ: c.champ, avant, apres: VIDE } }
  if (r === 'sans_valeur') return { genre: 'inchange', motif: 'sans_valeur', entree: { champ: c.champ, avant, apres: avant } }
  // Sous-enveloppes : la valeur écrite est le chiffrage **final** (mode `remplacer`), figé à l'aperçu : réappliqué, il ne s'ajoute jamais deux fois.
  const valeur: ValeurNormalisee = champ.genre === 'sous_enveloppes'
    ? { mode: 'remplacer', lignes: sousEnveloppesApres(lignesDe(actuelle), r.apres).map((l) => ({ montant: l.montant, nature: l.nature, source: l.source, libelle: l.libelle ?? null })) }
    : r.apres
  const changement: ChangementNormalise = { champ: c.champ, valeur }
  const apres = pctSousEnveloppes && typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur) && 'mode' in valeur
    ? sommeVisee(valeur.lignes, natureVisee)
    : afficher(champ, valeurApres(champ, changement, cible))
  const entree: Entree = { champ: c.champ, avant, apres }
  return estInchange(champ, changement, cible) ? { genre: 'inchange', motif: 'deja_a_cette_valeur', entree } : { genre: 'change', champ, changement, entree }
}

type RefusChamp = { readonly raison: RaisonLigneMasse; readonly champ: string }

/** Refus qu'oppose un calcul : règle inapplicable, ou premier obstacle de saisie (le rôle ne dépend pas de l'objet : `sansDroit` retient les commandes refusées). */
const refusDuCalcul = async (
  deps: DepsChat, utilisateur: Utilisateur, cible: CibleChargee, calcul: Calcul, c: ConsigneChamp, champ: ChampSaisie, sansDroit: Set<CommandeSaisie>,
): Promise<RefusChamp | null> => {
  if (calcul.genre === 'inapplicable') return { raison: 'regle_inapplicable', champ: c.champ }
  if (calcul.genre !== 'change') return null
  const vers = typeof calcul.changement.valeur === 'string' ? calcul.changement.valeur : null
  const obstacle: RaisonLigneMasse | null = sansDroit.has(champ.commande) ? 'non_autorise' : await obstacleSaisie(deps, utilisateur, cible, champ.commande, champ.champ, vers)
  if (obstacle === 'non_autorise') sansDroit.add(champ.commande)
  return obstacle === null ? null : { raison: obstacle, champ: c.champ }
}

/** Les calculs de chaque champ de la consigne pour un objet, et le premier refus rencontré. */
const evaluerConsigne = async (
  deps: DepsChat, utilisateur: Utilisateur, cible: CibleChargee, consigne: readonly ConsigneChamp[], sansDroit: Set<CommandeSaisie>,
): Promise<{ readonly calculs: Calcul[]; readonly refus: RefusChamp | null }> => {
  const calculs: Calcul[] = []
  let refus: RefusChamp | null = null
  for (const c of consigne) {
    const champ = champSaisie(cible.type, c.champ)
    if (champ === undefined) {
      refus ??= { raison: 'champ_non_modifiable', champ: c.champ }
      continue
    }
    const calcul = calculer(cible, c, champ)
    calculs.push(calcul)
    if (refus === null) refus = await refusDuCalcul(deps, utilisateur, cible, calcul, c, champ, sansDroit)
  }
  return { calculs, refus }
}

type BaseLigne = { readonly cible: ObjetId; readonly type: null; readonly rang: null; readonly titre: string; readonly empreinte: string; readonly motif: null; readonly champ: null; readonly raison: null; readonly bilan: null }

/** La ligne d'un objet : `refusee` si un champ est refusé, `modifiee` si au moins un champ change, `inchangee` sinon. */
const ligneDesCalculs = (base: BaseLigne, calculs: readonly Calcul[], refus: RefusChamp | null): LigneMasse => {
  const toutes = calculs.map((x) => x.entree)
  if (refus !== null) return { ...base, issue: 'refusee', raison: refus.raison, champ: refus.champ, valeurs: toutes, cibles: [] }
  const changes = calculs.flatMap((x) => (x.genre === 'change' ? [x] : []))
  if (changes.length > 0) return { ...base, issue: 'modifiee', valeurs: changes.map((x) => x.entree), cibles: changes.map((x) => x.changement) }
  const motif: MotifInchange = calculs.some((x) => x.genre === 'inchange' && x.motif === 'deja_a_cette_valeur') ? 'deja_a_cette_valeur' : 'sans_valeur'
  return { ...base, issue: 'inchangee', motif, valeurs: toutes, cibles: [] }
}

/**
 * RG-SEG-03, 04 : applique la consigne à chaque objet du segment. Pour chaque identifiant : `chargerCible` (masqué ou disparu : ligne retirée et comptée dans
 * `disparus`), puis par champ `appliquerRegle`, `estInchange` et `obstacleSaisie` (le premier obstacle refuse la ligne, avec sa raison ; un champ sans valeur est
 * `inchangee` avec le motif `sans_valeur`) ; `afficher` avant et après (`montant` pour une règle de pourcentage sur des sous-enveloppes) ; `cibles` = les
 * changements utiles. `modifiee` si au moins un champ change et qu'aucun n'est refusé, `inchangee` si rien ne change, `refusee` sinon. Chaque ligne porte
 * son empreinte (RG-SEG-11) et un `rang` nul.
 */
export const lignesMasse = async (
  deps: DepsChat, utilisateur: Utilisateur, ids: readonly ObjetId[], consigne: readonly ConsigneChamp[], charger: ChargerCible = chargerCible,
): Promise<{ readonly lignes: LigneMasse[]; readonly disparus: number }> => {
  const lignes: LigneMasse[] = []
  let disparus = 0
  // Le rôle ne dépend pas de l'objet : un refus de rôle pour une commande vaut pour toutes les lignes (un seul refus journalisé, pas deux mille).
  const sansDroit = new Set<CommandeSaisie>()
  for (const id of ids) {
    const chargee = await charger(deps, id)
    if (typeof chargee === 'string') {
      disparus++
      continue
    }
    const base = { cible: id, type: null, rang: null, titre: chargee.objet.titre.slice(0, 200), empreinte: empreinteObjet(chargee.objet), motif: null, champ: null, raison: null, bilan: null } as const
    const { calculs, refus } = await evaluerConsigne(deps, utilisateur, chargee.cible, consigne, sansDroit)
    lignes.push(ligneDesCalculs(base, calculs, refus))
  }
  return { lignes, disparus }
}
