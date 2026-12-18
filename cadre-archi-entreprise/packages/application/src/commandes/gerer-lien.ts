import {
  compareDatesIso, err, estModifiable, lienGerable, liensGerablesDansEtat, liensGerablesDuType, ok, typeDepuisId,
  type DecisionId, type IniId, type Lien, type LienGerable, type Objet, type ObjetId, type Result, type TypeObjet,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { contenuStable, empreinteObjet } from './empreinte.ts'
import { roleSurObjet } from './modifier-objet.ts'
import { charger, enEcriture, enregistrer, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Statuts d'une revue qui accepte encore une inscription (pas de décision déjà prise ni d'ordre du jour figé). */
const REVUE_OUVERTE = 'planifiee'

/**
 * Liens que **cet utilisateur** peut gérer sur **cet objet dans son état actuel** : vide si le rôle, la propriété ou l'état
 * l'interdisent. Pure ; rendue au front par `LireFiche`, et revalidée à l'écriture.
 */
export const liensGerablesPour = (objet: Objet, utilisateur: Utilisateur): readonly LienGerable[] =>
  roleSurObjet(objet, utilisateur) && estModifiable(objet.type, objet.statut) && liensGerablesDansEtat(objet.type, objet.statut)
    ? liensGerablesDuType(objet.type)
    : []

type Base = {
  id: ObjetId
  /** Empreinte lue avec la fiche : si l'objet a changé depuis, l'écriture est refusée (`conflit_modification`). */
  empreinte?: string | undefined
}
/** `ajouter` : le lien complet (si la cible est déjà liée par ce type, ses attributs sont remplacés) ; `retirer` : type et cible suffisent. */
export type EntreeGererLien =
  | (Base & { action: 'ajouter'; lien: Lien })
  | (Base & { action: 'retirer'; lien: Pick<Lien, 'type' | 'cible'> })
  /** `modifier` : change les attributs d'un lien déjà posé (aujourd'hui les versions d'un lien `utilise`) ; refus `lien_introuvable` si le lien n'existe pas. */
  | (Base & { action: 'modifier'; lien: Lien })

type Controle = ErreurCommande | null

const cleDe = (l: Pick<Lien, 'type' | 'cible'>): string => `${l.type}>${l.cible}`

const introuvable = (id: string): ErreurCommande => ({ code: 'objet_introuvable', id: id as ObjetId })

/** Contexte d'un ajout : l'objet porteur (état courant), son type, le lien proposé et le lien déjà posé sur la même cible. */
type ContexteAjout = {
  readonly deps: DepsEcriture
  readonly objet: Objet
  readonly type: TypeObjet
  readonly lien: Lien
  readonly existant: Lien | undefined
}

const controlerRetrait = async (deps: DepsEcriture, existant: Lien | undefined): Promise<Controle> => {
  if (existant === undefined) return validation('lien.cible', 'lien_introuvable')
  if (existant.type !== 'inscrit_a') return null
  // Une issue posée en revue est la trace d'une décision : on ne désinscrit pas.
  if ((existant.issue ?? null) !== null) return validation('lien.cible', 'lien_decision_prise')
  // Comme `desinscrireAdr` : on ne retire une inscription que d'une revue encore ouverte.
  const revue = await deps.depot.lire(existant.cible)
  if (revue.ok && revue.valeur.statut !== 'planifiee' && revue.valeur.statut !== 'ordre_du_jour_valide') return { code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut }
  return null
}

/** Contrôles d'un ajout qui ne lisent rien : auto-référence et attributs obligatoires. */
const controlerAjoutLocal = ({ objet, type, lien }: ContexteAjout): Controle => {
  if (lien.cible === objet.id) return validation('lien.cible', 'lien_vers_soi_meme')
  // Un lien `modifie` dit ce que l'ADR change : sans valeur, il n'apprend rien (les fichiers antérieurs peuvent n'en pas avoir).
  if (lien.type === 'modifie' && (lien.valeur ?? null) === null) return validation('lien.valeur', 'requis')
  // Une application dit comment elle sert une capacité : sans couverture, le lien n'apprend rien.
  if (lien.type === 'sert' && type === 'application' && (lien.couverture ?? null) === null) return validation('lien.couverture', 'requis')
  return null
}

/** Comme `inscrireAdrARevue` : seule une décision soumise s'inscrit, dans une revue encore ouverte. */
const controlerInscription = async ({ deps, objet, lien }: ContexteAjout): Promise<Controle> => {
  if (lien.type !== 'inscrit_a') return null
  if (objet.statut !== 'soumise') return { code: 'etat_incompatible', id: objet.id, statut: objet.statut }
  const revue = await deps.depot.lire(lien.cible)
  if (!revue.ok) return introuvable(lien.cible)
  if (revue.valeur.statut !== REVUE_OUVERTE) return { code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut }
  // L'issue ne se pose que par la décision en revue : jamais par cette commande.
  if ((lien.issue ?? null) !== null) return validation('lien.issue', 'champ_non_modifiable')
  return null
}

const controlerTraite = async ({ deps, lien }: ContexteAjout): Promise<Controle> => {
  if (lien.type !== 'traite') return null
  const initiative = await deps.depot.lire(lien.cible)
  if (!initiative.ok) return introuvable(lien.cible)
  if (initiative.valeur.statut === 'cloturee' || initiative.valeur.statut === 'abandonnee') return { code: 'etat_incompatible', id: initiative.valeur.id, statut: initiative.valeur.statut }
  return null
}

/**
 * Lien direct initiative → enjeu : un enjeu déprécié ne reçoit plus de lien (RG-IEJ-03, UX-E42), et un enjeu déjà servi par un gap de l'initiative n'est pas doublé (RG-IEJ-04).
 * Seul l'ajout est contrôlé : un lien existant reste (et se relit barré) quand l'enjeu est déprécié ensuite.
 */
const controlerEnjeuServi = async ({ deps, objet, type, lien, existant }: ContexteAjout): Promise<Controle> => {
  if (lien.type !== 'sert' || type !== 'initiative' || existant !== undefined) return null
  const enjeu = await deps.depot.lire(lien.cible)
  if (!enjeu.ok) return introuvable(lien.cible)
  // UX-E42 (RG-DEP-06) : un enjeu déprécié ne reçoit plus de lien.
  if (enjeu.valeur.type === 'enjeu' && enjeu.valeur.depreciation !== null) return validation('lien.cible', 'cible_depreciee')
  for (const vise of objet.liens.filter((l) => l.type === 'vise')) {
    const gap = await deps.depot.lire(vise.cible as ObjetId)
    if (gap.ok && gap.valeur.statut !== 'abandonne' && gap.valeur.liens.some((l) => l.type === 'sert' && l.cible === lien.cible)) return validation('lien.cible', 'deja_servi_via_gap')
  }
  return null
}

const controlerAccepte = async ({ deps, lien }: ContexteAjout): Promise<Controle> => {
  if (lien.type !== 'accepte') return null
  if (compareDatesIso(lien.dateRevue, deps.horloge.aujourdhui()) <= 0) return validation('lien.dateRevue', 'date_revue_passee')
  const nc = await deps.depot.lire(lien.cible)
  if (!nc.ok) return introuvable(lien.cible)
  if (nc.valeur.statut === 'levee') return { code: 'etat_incompatible', id: nc.valeur.id, statut: nc.valeur.statut }
  return null
}

/** Règle de cohérence côté initiative : un ADR bloquant non tranché ne peut viser une initiative déjà décidée. */
const controlerDecidePour = async ({ deps, objet, type, lien }: ContexteAjout): Promise<Controle> => {
  if (lien.type !== 'decide_pour' || !lien.bloquant || type !== 'decision' || !['brouillon', 'soumise'].includes(objet.statut)) return null
  const initiative = await deps.depot.lire(lien.cible)
  if (!initiative.ok) return introuvable(lien.cible)
  if (['decidee', 'en_realisation', 'cloturee'].includes(initiative.valeur.statut)) return { code: 'adr_bloquant_non_tranche', initiative: initiative.valeur.id as IniId, adrs: [objet.id as DecisionId] }
  return null
}

const CONTROLES_AJOUT = [controlerInscription, controlerTraite, controlerEnjeuServi, controlerAccepte, controlerDecidePour] as const

const controlerAjout = async (contexte: ContexteAjout): Promise<Controle> => {
  const local = controlerAjoutLocal(contexte)
  if (local !== null) return local
  for (const controle of CONTROLES_AJOUT) {
    const erreur = await controle(contexte)
    if (erreur !== null) return erreur
  }
  return null
}

/** Liens après ajout : un enjeu répond à un seul stratégique (RG-ENJ-02), en rattacher un autre change de stratégique. */
const liensApresAjout = (objet: Objet, lien: Lien, existant: Lien | undefined): readonly Lien[] => {
  if (existant !== undefined) return objet.liens.map((l) => (cleDe(l) === cleDe(lien) ? lien : l))
  const base = lien.type === 'repond_a' ? objet.liens.filter((l) => l.type !== 'repond_a') : objet.liens
  return [...base, lien]
}

/**
 * Ajoute, met à jour ou retire un lien sortant d'un objet, dans la limite de `LIENS_GERABLES` (type de lien, type de cible).
 * Les règles de cohérence du domaine s'appliquent comme pour toute écriture ; sans changement réel, rien n'est écrit.
 */
export const gererLien =
  (deps: DepsEcriture) =>
  async (entree: EntreeGererLien): Promise<Result<Objet, ErreurCommande>> => {
    const acces = autoriser(deps, 'gererLien', entree.id)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur
    const type = typeDepuisId(entree.id)
    if (type === null) return err(validation('id', 'id_invalide'))
    const typeCible = typeDepuisId(entree.lien.cible)
    if (typeCible === null || !lienGerable(type, entree.lien.type, typeCible)) return err(validation('lien.type', 'lien_non_gerable'))

    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, type)
      if (!lu.ok) return lu
      const objet = lu.valeur as Objet
      if (!roleSurObjet(objet, utilisateur)) {
        deps.journal.refus({ utilisateur: utilisateur.id, usecase: 'gererLien', raison: 'role_insuffisant', objet: entree.id })
        return err({ code: 'non_autorise', usecase: 'gererLien' })
      }
      if (!estModifiable(type, objet.statut) || !liensGerablesDansEtat(type, objet.statut)) return err({ code: 'etat_incompatible', id: objet.id, statut: objet.statut })
      if (entree.empreinte !== undefined && entree.empreinte !== empreinteObjet(objet)) return err({ code: 'conflit_modification', id: objet.id })

      const existant = objet.liens.find((l) => cleDe(l) === cleDe(entree.lien))
      let liens: readonly Lien[]
      if (entree.action === 'retirer') {
        const refus = await controlerRetrait(deps, existant)
        if (refus !== null) return err(refus)
        liens = objet.liens.filter((l) => cleDe(l) !== cleDe(entree.lien))
      } else if (entree.action === 'modifier') {
        if (entree.lien.type !== 'utilise') return err(validation('lien.type', 'modification_non_supportee'))
        if (existant === undefined) return err(validation('lien.cible', 'lien_introuvable'))
        liens = liensApresAjout(objet, entree.lien, existant)
      } else {
        const refus = await controlerAjout({ deps, objet, type, lien: entree.lien, existant })
        if (refus !== null) return err(refus)
        liens = liensApresAjout(objet, entree.lien, existant)
      }

      const fusion = { ...objet, liens }
      const prepare = await preparer(deps, fusion, utilisateur.id)
      if (!prepare.ok) return prepare
      if (contenuStable(prepare.valeur) === contenuStable(objet)) return ok(objet)
      return enregistrer(deps, fusion, utilisateur.id)
    })
  }
