import {
  err, ok, perimetreDeclareDe, PARAMETRAGE_PERIMETRES_PAR_DEFAUT, REGLAGES_IDEES_PAR_DEFAUT,
  type EnjId, type ErreurMetier, type Idee, type NiveauEnjeu, type ReglagesIdees, type Result, type StatutIdee,
} from '@cadre/domaine'
import { validation, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import { adresseDe } from '../commandes/notifications.ts'
import { titreSur } from '../notifications/gabarits.ts'
import type { CorrespondancePersonnes } from '../ports/correspondance-personnes.ts'
import type { NomsPersonnes, PersonneAffichee } from '../ports/noms-personnes.ts'
import type { Notification } from '../ports/notification.ts'
import type { ParametrageIdees } from '../ports/parametrage-idees.ts'
import type { ParametrageNotifications } from '../ports/parametrage-notifications.ts'
import type { ParametragePerimetres } from '../ports/parametrage-perimetres.ts'
import type { DepotReactionsIdees } from '../ports/reactions-idees.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import type { Utilisateur } from '../ports/identite.ts'

/** Ce qu'un use case d'idéation demande en plus d'une écriture ordinaire (LLD ideation § 4). Tout est facultatif : un adaptateur absent désactive le geste concerné. */
export type DepsIdeation = DepsEcriture & {
  reactions?: DepotReactionsIdees | undefined
  perimetres?: ParametragePerimetres | undefined
  /** Réglages de durée de vie (I5) ; absent : les défauts. */
  parametrageIdees?: ParametrageIdees | undefined
  /** Noms affichés des personnes citées par une idée ; absent : l'écran montre l'identifiant. */
  nomsPersonnes?: NomsPersonnes | undefined
  /** Correspondance `sub → oid` tenue au fil des gestes d'idéation (LLD noms-personnes) ; absente : rien n'est noté. */
  correspondancePersonnes?: CorrespondancePersonnes | undefined
  /** Journal technique, pour un échec de la correspondance (sans identifiant). */
  journalTechnique?: { ecrire(niveau: 'info' | 'avertissement' | 'erreur', evenement: string, champs?: Readonly<Record<string, string | number | boolean>>): void } | undefined
  documents?: StockageDocuments | undefined
  tailleMaxDocument?: number | undefined
  notification?: Notification | undefined
  parametrage?: ParametrageNotifications | undefined
  courrier?: { readonly lienBase: string; readonly langue: string } | undefined
}

export type EnjeuIdee = { readonly id: EnjId; readonly titre: string; readonly niveau: NiveauEnjeu }

/** Un geste annoncé par le serveur : permis, ou la raison (code neutre) pour laquelle il ne l'est pas. Le front ne déduit rien. */
export type RaisonGesteIdee = 'role' | 'statut' | 'perimetre' | 'sans_perimetre' | 'incorporee'
export type GesteIdee = { readonly permis: boolean; readonly raison: RaisonGesteIdee | null }
export type GestesIdee = {
  readonly modifier: boolean
  readonly soutenir: boolean
  readonly commenter: boolean
  readonly incorporer: GesteIdee
  readonly ecarter: GesteIdee
  readonly remettreALEtude: GesteIdee
  /** Ménage (I5, architecte seulement) : archiver, restaurer, supprimer ; le front n'affiche que ce que le serveur annonce. */
  readonly archiver: GesteIdee
  readonly restaurer: GesteIdee
  readonly supprimer: GesteIdee
}

const PERMIS: GesteIdee = { permis: true, raison: null }
const refus = (raison: RaisonGesteIdee): GesteIdee => ({ permis: false, raison })

/** Architecte et gouvernance (rôle `decideur`) : toutes les idées. Le porteur : son périmètre seulement (Q3, LLD § 3.3). */
export const gouvernePartout = (u: Utilisateur): boolean => u.roles.includes('architecte') || u.roles.includes('decideur')
const gouverneDansPerimetre = (u: Utilisateur): boolean => u.roles.includes('porteur')

/** Portefeuilles du périmètre déclaré de la personne (`parametrage/perimetres.yaml`), vide sans périmètre. */
export const portefeuillesDuPerimetre = async (deps: DepsIdeation, utilisateur: Utilisateur): Promise<readonly string[]> =>
  perimetreDeclareDe((await deps.perimetres?.lire())?.parametrage ?? PARAMETRAGE_PERIMETRES_PAR_DEFAUT, utilisateur.id).portefeuilles

/**
 * GesteIdee de gouvernance sur une idée : le rôle, le statut attendu, puis le périmètre du porteur. `portefeuilleRequis` : l'idée doit porter un portefeuille de son
 * périmètre (écarter, remettre à l'étude) ; pour incorporer, le portefeuille se choisit dans la commande et se contrôle là.
 */
const geste = (u: Utilisateur, idee: Pick<Idee, 'statut' | 'portefeuille'>, statut: StatutIdee, perimetre: readonly string[], portefeuilleRequis: boolean): GesteIdee => {
  if (!gouvernePartout(u) && !gouverneDansPerimetre(u)) return refus('role')
  if (idee.statut !== statut) return refus('statut')
  if (gouvernePartout(u)) return PERMIS
  if (perimetre.length === 0) return refus('sans_perimetre')
  if (portefeuilleRequis && (idee.portefeuille === null || !perimetre.includes(idee.portefeuille))) return refus('perimetre')
  return PERMIS
}

/** Ménage : l'architecte seulement (RG-IDE-61). Supprimer est refusé pour une idée incorporée ou archivée depuis un état incorporé : l'initiative la cite (RG-IDE-62). */
const gesteMenage = (u: Utilisateur, ok: boolean, raison: RaisonGesteIdee): GesteIdee => (!u.roles.includes('architecte') ? refus('role') : ok ? PERMIS : refus(raison))

export const estIncorporee = (idee: Pick<Idee, 'incorporation'>): boolean => idee.incorporation !== null

export const gestesDe = (u: Utilisateur, idee: Pick<Idee, 'statut' | 'portefeuille' | 'creePar' | 'incorporation'>, perimetre: readonly string[]): GestesIdee => ({
  modifier: idee.statut === 'a_l_etude' && (idee.creePar === u.id || u.roles.includes('architecte')),
  soutenir: idee.statut === 'a_l_etude',
  commenter: idee.statut === 'a_l_etude',
  incorporer: geste(u, idee, 'a_l_etude', perimetre, false),
  ecarter: geste(u, idee, 'a_l_etude', perimetre, true),
  remettreALEtude: geste(u, idee, 'ecartee', perimetre, true),
  archiver: gesteMenage(u, idee.statut !== 'archivee', 'statut'),
  restaurer: gesteMenage(u, idee.statut === 'archivee', 'statut'),
  supprimer: gesteMenage(u, !estIncorporee(idee), 'incorporee'),
})

/** Réglages de durée de vie lus à chaque appel (défauts si le port est absent ; un fichier invalide sert le dernier valide, jamais d'erreur ici). */
export const reglagesIdees = async (deps: DepsIdeation): Promise<ReglagesIdees> => (await deps.parametrageIdees?.lire())?.reglages ?? REGLAGES_IDEES_PAR_DEFAUT

/** Noms affichés des personnes citées (sans doublon) ; une personne inconnue de l'annuaire est absente et l'écran montre son identifiant. Rien d'autre que le nom et la direction. */
export const personnesDe = async (deps: DepsIdeation, identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>> =>
  deps.nomsPersonnes === undefined ? {} : deps.nomsPersonnes.noms([...new Set(identifiants)])

/**
 * Note la correspondance de la personne qui agit (LLD noms-personnes § 2.1), quand son identifiant d'annuaire diffère de son identifiant de session.
 * Un échec ne fait jamais échouer le geste : il est journalisé, sans identifiant.
 */
export const noterPersonne = async (deps: DepsIdeation, u: Utilisateur): Promise<void> => {
  if (deps.correspondancePersonnes === undefined || u.idAnnuaire === undefined || u.idAnnuaire === u.id) return
  await deps.correspondancePersonnes.noter(u.id, u.idAnnuaire).catch(() => deps.journalTechnique?.ecrire('avertissement', 'correspondance_personne_echec'))
}

/** Archive une idée (manuel ou expiration) : le statut d'avant est gardé pour la restauration. */
export const archivee = (idee: Idee, motif: 'manuel' | 'expiration', par: string, le: string): Idee =>
  idee.statut === 'archivee' ? idee : { ...idee, statut: 'archivee', archive: { motif, statutAvant: idee.statut, par, le } }

/** Badge d'un commentaire (PNG 04) : d'après les rôles de l'auteur au moment où il écrit. L'architecte l'emporte. */
export const roleDeCommentaire = (u: Utilisateur): 'architecte' | 'gouvernance' | undefined =>
  u.roles.includes('architecte') ? 'architecte' : u.roles.includes('decideur') ? 'gouvernance' : undefined

export const reactionsOu = (deps: DepsIdeation): Result<DepotReactionsIdees, ErreurMetier> =>
  deps.reactions === undefined ? err(validation('reactions', 'fonction_inactive')) : ok(deps.reactions)

export const horsStatut = (): ErreurCommande => validation('statut', 'statut_invalide')

/** Prévient le demandeur par mail (titre et lien seulement). Au mieux : un port absent, une adresse inconnue ou un envoi refusé ne bloquent jamais le geste. */
export const prevenirDemandeur = async (deps: DepsIdeation, idee: Pick<Idee, 'id' | 'titre' | 'creePar'>, sujet: string, phrase: string): Promise<void> => {
  if (deps.notification === undefined || deps.parametrage === undefined || deps.courrier === undefined) return
  const adresse = adresseDe(await deps.parametrage.lireReglages(), idee.creePar)
  if (adresse === undefined) return
  const texte = `Bonjour,\n\n${phrase}\n\n${idee.id} : ${titreSur(idee.titre)}\n${deps.courrier.lienBase}/idees/${idee.id}\n`
  await deps.notification.envoyer({ destinataire: adresse, sujet, texte })
}
