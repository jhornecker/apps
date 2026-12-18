import { avecCompletude, numeroFinal,
  err,
  erreursTags,
  ok,
  objetCible,
  Objet,
  schemaIdDuType,
  typeDepuisId,
  verifierCoherence,
  daterLivraisons,
  figerRevueImplicite,
  daterChangementsFin,
  versionsInconnues,
  PREFIXE_PAR_TYPE,
  type Decision,
  type Instance,
  type Lien,
  type NiveauEnjeu,
  type NoteModification,
  prochaineSeance,
  type ErreurMetier,
  type ObjetDuType,
  type ObjetId,
  type Result,
  type TypeObjet,
} from '@cadre/domaine'
import type { DepotObjets, ErreurStockage } from '../ports/depot-objets.ts'
import type { Horloge } from '../ports/horloge.ts'
import type { Index } from '../ports/index-objets.ts'
import type { ParametragePlanning } from '../ports/parametrage-planning.ts'
import type { DepsSecurite } from '../securite/autoriser.ts'
import { enEcriture } from './verrou.ts'
import type { DepsExtensions } from '../extensions.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import type { LecteurParametrageEnjeux } from '../ports/parametrage-enjeux.ts'
import type { CorrespondancePersonnes } from '../ports/correspondance-personnes.ts'
import type { Utilisateur } from '../ports/identite.ts'

export type ErreurCommande = ErreurMetier | ErreurStockage

/** Dépendances d'une commande : écrit dans le dépôt, met l'index à jour, contrôle l'accès. */
export type DepsEcriture = { depot: DepotObjets; index: Index; horloge: Horloge; planning?: ParametragePlanning | undefined; portefeuilles?: LecteurParametragePortefeuilles | undefined; parametrageEnjeux?: LecteurParametrageEnjeux | undefined
  /** Correspondance `sub → oid` tenue au fil des écritures (LLD noms-personnes § 2.1, annuaire-partout § 3) ; absente : rien n'est noté. */
  correspondancePersonnes?: CorrespondancePersonnes | undefined
  /** Journal technique, pour un échec de la correspondance (sans identifiant). */
  journalTechnique?: { ecrire(niveau: 'info' | 'avertissement' | 'erreur', evenement: string, champs?: Readonly<Record<string, string | number | boolean>>): void } | undefined
} & DepsSecurite & DepsExtensions

export const validation = (chemin: string, detail: string): ErreurMetier => ({ code: 'validation', chemin, detail })

/** Lit un objet du type attendu ; l'ID est validé par son motif avant toute lecture. */
export const charger = async <T extends TypeObjet>(
  depot: DepotObjets,
  id: string,
  type: T,
): Promise<Result<ObjetDuType<T>, ErreurCommande>> => {
  const valide = schemaIdDuType(type).safeParse(id)
  if (!valide.success) return err(validation('id', 'id_invalide'))
  const lu = await depot.lire(valide.data)
  if (!lu.ok) return lu
  return lu.valeur.type === type ? ok(lu.valeur as ObjetDuType<T>) : err({ code: 'objet_introuvable', id })
}

/** Niveau de chaque enjeu du référentiel (RG-ENJ-02 et 03 : cible de `repond_a`, gap sur un stratégique). */
export const niveauxDesEnjeux = async (depot: DepotObjets): Promise<Map<string, NiveauEnjeu>> =>
  new Map((await depot.lister('enjeu')).flatMap((o) => (o.type === 'enjeu' ? [[o.id, o.niveau] as const] : [])))

/** ADR du référentiel, pour les règles de cohérence (initiative décidée, NC acceptée). */
export const adrsCourants = async (depot: DepotObjets): Promise<readonly Decision[]> =>
  (await depot.lister('decision')).filter((o): o is Decision => o.type === 'decision')

/**
 * UX-E10-F03 (LLD N3-3) : une initiative existante qui passe livrée (ou dont un lot passe `livre`) reçoit sa date de livraison, posée
 * ici, sur le chemin commun de toute écriture : aucune commande ne peut l'oublier. Jamais à la création.
 */
/** Dates posées au passage (UX-E10-L1) : livraison d'une initiative ou d'un lot ; date de revue implicite figée d'une application. */
const avecDatesDeLivraison = async (deps: DepsEcriture, objet: Objet): Promise<Objet> => {
  if (objet.type !== 'initiative' && objet.type !== 'application' && objet.type !== 'technologie') return objet
  const avant = await deps.depot.lire(objet.id)
  if (!avant.ok) return objet
  // UX-E10-F04 (LLD N4-6) : changement effectif d'une fin de support daté sur la version (signal `referentiel_techno` dérivé).
  if (objet.type === 'technologie') return avant.valeur.type === 'technologie' ? daterChangementsFin(avant.valeur, objet, deps.horloge.aujourdhui()) : objet
  if (objet.type === 'application') return avant.valeur.type === 'application' ? figerRevueImplicite(avant.valeur, objet) : objet
  if (avant.valeur.type !== 'initiative') return objet
  return daterLivraisons(avant.valeur, objet, deps.horloge.aujourdhui())
}

/** Chaque lien vise un objet existant ; un enjeu déprécié ne reçoit plus de nouveau lien (UX-E42 RG-DEP-06) ; une application n'utilise que des versions connues d'une technologie. */
const controlerLiens = async (deps: DepsEcriture, objet: Objet, nouveaux: readonly Lien[]): Promise<ErreurCommande | null> => {
  for (const lien of objet.liens) {
    // Une cible de lot (`depend_de`) n'a pas de fichier : son existence est vérifiée par la commande qui pose le lien.
    const visee = objetCible(lien)
    if (visee === null) continue
    const cible = await deps.depot.lire(visee)
    if (!cible.ok) return { code: 'objet_introuvable', id: lien.cible }
    // UX-E42 RG-DEP-06 (remplace RG-IEJ-03) : un enjeu déprécié ne reçoit plus aucun nouveau lien ; les liens existants restent.
    if (nouveaux.includes(lien) && cible.valeur.type === 'enjeu' && cible.valeur.depreciation !== null) return validation('lien.cible', 'cible_depreciee')
    // UX-E10-F04 (LLD N4-3) : une application n'utilise que des versions connues de la technologie.
    if (cible.valeur.type === 'technologie' && versionsInconnues(lien, cible.valeur).length > 0) return validation('lien.versions', 'version_inconnue')
  }
  return null
}

/** RG-IEJ-04 : un enjeu déjà servi par un gap actif visé par l'initiative n'est pas doublé en direct. */
const controlerDoublonSert = async (deps: DepsEcriture, objet: Objet, nouveauxSert: readonly Lien[]): Promise<ErreurCommande | null> => {
  if (nouveauxSert.length === 0) return null
  for (const vise of objet.liens.filter((l) => l.type === 'vise')) {
    const gap = await deps.depot.lire(vise.cible as ObjetId)
    if (!gap.ok || gap.valeur.statut === 'abandonne') continue
    const doublon = nouveauxSert.find((n) => gap.valeur.liens.some((l) => l.type === 'sert' && l.cible === n.cible))
    if (doublon !== undefined) return validation('lien.cible', 'deja_servi_via_gap')
  }
  return null
}

/**
 * Valide un objet sans rien écrire : schéma zod, cohérence du domaine (avec les ADR courants), liens vers des objets
 * existants. `modifieLe` et `modifiePar` viennent de l'horloge et de l'identité, jamais de l'appelant.
 */
export const preparer = async (deps: DepsEcriture, candidat: object, auteur: string): Promise<Result<Objet, ErreurCommande>> => {
  const lu = Objet.safeParse({ ...candidat, modifieLe: deps.horloge.aujourdhui(), modifiePar: auteur })
  if (!lu.success) {
    const [probleme] = lu.error.issues
    return err(validation(probleme?.path.join('.') ?? '', probleme?.message ?? 'invalide'))
  }
  const objet = await avecDatesDeLivraison(deps, lu.data)
  const niveauxEnjeux = objet.type === 'enjeu' || objet.type === 'gap' ? await niveauxDesEnjeux(deps.depot) : undefined
  const coherent = verifierCoherence(objet, { adrs: await adrsCourants(deps.depot), ...(niveauxEnjeux === undefined ? {} : { niveauxEnjeux }) })
  if (!coherent.ok) return coherent
  // RG-TAG-03 : les bornes des tags ne se contrôlent que si les tags changent (un objet déjà hors bornes reste modifiable par ailleurs).
  const stocke = await deps.depot.lire(objet.id)
  const avantObjet = stocke.ok ? stocke.valeur : undefined
  if (avantObjet === undefined || JSON.stringify(avantObjet.tags) !== JSON.stringify(objet.tags)) {
    const [premiere] = erreursTags(objet.tags)
    if (premiere !== undefined) return err(premiere)
  }
  // RG-IEJ-04 (via un gap) : seuls les nouveaux liens directs `sert` d'une initiative sont contrôlés ; un gap abandonné ne compte pas.
  const nouveauxSert = objet.type === 'initiative' ? objet.liens.filter((l) => l.type === 'sert' && !(avantObjet?.liens ?? []).some((x) => x.type === 'sert' && x.cible === l.cible)) : []
  const nouveaux = objet.liens.filter((l) => !(avantObjet?.liens ?? []).some((x) => x.type === l.type && x.cible === l.cible))
  const refusLiens = await controlerLiens(deps, objet, nouveaux)
  if (refusLiens !== null) return err(refusLiens)
  const refusDoublon = await controlerDoublonSert(deps, objet, nouveauxSert)
  if (refusDoublon !== null) return err(refusDoublon)
  return ok(objet)
}

/**
 * Note d'une écriture (UX-E04-F03) : le **use case** qui écrit, jamais le client. `action` est le nom du use case (code neutre, libellé
 * dans `locales/fr`) ; `motif` et `snapshot` ne sont posés que par les écritures qui les portent.
 */
export const noteAction = (action: string, complement: Partial<Pick<NoteModification, 'motif' | 'snapshot'>> = {}): NoteModification => ({
  action,
  motif: complement.motif ?? null,
  snapshot: complement.snapshot ?? null,
  canal: null,
  saisie: null,
  source: null,
})

/**
 * Note la correspondance de la personne qui agit (LLD noms-personnes § 2.1), quand son identifiant d'annuaire diffère de son identifiant de session.
 * Un échec ne fait jamais échouer le geste : il est journalisé, sans identifiant.
 */
export const noterPersonne = async (deps: Pick<DepsEcriture, 'correspondancePersonnes' | 'journalTechnique'>, u: Utilisateur): Promise<void> => {
  if (deps.correspondancePersonnes === undefined || u.idAnnuaire === undefined || u.idAnnuaire === u.id) return
  await deps.correspondancePersonnes.noter(u.id, u.idAnnuaire).catch(() => deps.journalTechnique?.ecrire('avertissement', 'correspondance_personne_echec'))
}

/**
 * Écrit un objet déjà préparé (avec la note facultative de l'écriture), puis met l'index à jour. Socle de toutes les commandes d'écriture : après l'écriture
 * réussie (donc après le contrôle d'accès), la personne connectée qui en est l'auteur est notée dans la correspondance, pour que son nom se retrouve dans l'annuaire.
 */
export const ecrireObjet = async (deps: DepsEcriture, objet: Objet, auteur: string, note?: NoteModification): Promise<Result<Objet, ErreurCommande>> => {
  const ecrit = await deps.depot.ecrire(objet, auteur, note)
  if (ecrit.ok) {
    await deps.index.indexer(ecrit.valeur)
    const u = deps.identite.utilisateur()
    if (u !== undefined && u.id === auteur) await noterPersonne(deps, u)
  }
  return ecrit
}

/** Enregistre un objet : `preparer` puis `ecrireObjet`. */
export const enregistrer = async (deps: DepsEcriture, candidat: object, auteur: string, note?: NoteModification): Promise<Result<Objet, ErreurCommande>> => {
  const prepare = await preparer(deps, candidat, auteur)
  return prepare.ok ? ecrireObjet(deps, prepare.valeur, auteur, note) : prepare
}

/**
 * Un ADR dont l'issue peut être posée en revue : proposé, ou accepté avec un écart à revoir (lien `accepte`) dont la
 * date de revue est échue. Les autres (refusés, remplacés, dépréciés, brouillons) ne le sont jamais.
 */
export const estDecidable = (adr: Decision): boolean =>
  adr.statut === 'soumise' || (adr.statut === 'acceptee' && adr.liens.some((l) => l.type === 'accepte'))

/**
 * Lien d'inscription à la **prochaine séance de l'instance** de la décision (séance planifiée, à venir), ou aucun : décision déjà
 * inscrite quelque part, ou aucune séance prévue (l'alerte `aucune_seance_prevue` est alors calculée à la lecture).
 */
export const inscriptionProchaineSeance = async (deps: DepsEcriture, decision: Pick<Decision, 'typeDecision' | 'typeInstance' | 'portefeuille' | 'liens'>): Promise<Lien[]> => {
  if (decision.liens.some((l) => l.type === 'inscrit_a')) return []
  const seances = (await deps.depot.lister('instance')).filter((o): o is Instance => o.type === 'instance')
  const prochaine = prochaineSeance(decision, seances, deps.horloge.aujourdhui())
  return prochaine === null ? [] : [{ type: 'inscrit_a', cible: prochaine.id, ordre: null, dureeMin: null, issue: null }]
}


/** Prochain ID d'un type : plus grand numéro existant + 1, au gabarit `<préfixe>-<n>` (largeur du motif d'ID). */
export const prochainId = async (depot: DepotObjets, type: Exclude<TypeObjet, 'instance' | 'regle'>): Promise<string> => {
  let max = 0
  for (const o of await depot.lister(type)) max = Math.max(max, numeroFinal(o.id))
  const largeur = type === 'gap' || type === 'enjeu' || type === 'capacite' || type === 'donnee_maitre' ? 2 : 3
  return `${PREFIXE_PAR_TYPE[type]}-${String(max + 1).padStart(largeur, '0')}`
}

/** Statuts finals d'une initiative : plus aucune modification. */
export const refuserSiFinal = (objet: { id: string; statut: string }, finals: readonly string[]): Result<null, ErreurMetier> =>
  finals.includes(objet.statut) ? err({ code: 'etat_incompatible', id: objet.id, statut: objet.statut }) : ok(null)

/**
 * Crée un objet avec le prochain ID de son type, en exclusivité : deux créations simultanées n'obtiennent jamais
 * le même ID, et un ID déjà pris n'est jamais écrasé.
 */
export const creer = (
  deps: DepsEcriture,
  type: Exclude<TypeObjet, 'instance' | 'regle'>,
  construire: (id: string) => object,
  auteur: string,
): Promise<Result<Objet, ErreurCommande>> =>
  enEcriture(async () => {
    const id = await prochainId(deps.depot, type)
    return creerAvecId(deps, id, construire(id), auteur)
  })

/** Écrit un nouvel objet sous un ID choisi ; refuse s'il existe déjà (jamais d'écrasement). */
export const creerAvecId = async (deps: DepsEcriture, id: string, candidat: object, auteur: string): Promise<Result<Objet, ErreurCommande>> => {
  const type = typeDepuisId(id)
  if (type === null) return err(validation('id', 'id_invalide'))
  if ((await deps.depot.lire(id as ObjetId)).ok) return err({ code: 'objet_deja_existant', id })
  const prepare = await preparer(deps, candidat, auteur)
  if (!prepare.ok) return prepare
  // Une initiative naît avec sa complétude : la nature (catégorie) et le sponsor saisis sont des réponses déduites (Q4, LLD fiche-initiative-serveur § 2.5).
  return ecrireObjet(deps, prepare.valeur.type === 'initiative' ? avecCompletude(prepare.valeur) : prepare.valeur, auteur)
}

export { avecVerrou, enEcriture } from './verrou.ts'

/** Lit un objet, applique `modifier`, l'enregistre : la séquence entière est exclusive. À n'appeler qu'au plus haut niveau. */
export const modifier = <T extends TypeObjet>(
  deps: DepsEcriture,
  type: T,
  id: string,
  auteur: string,
  transformer: (o: ObjetDuType<T>) => Result<object, ErreurCommande>,
  note?: NoteModification,
): Promise<Result<Objet, ErreurCommande>> =>
  enEcriture(async () => {
    const lu = await charger(deps.depot, id, type)
    if (!lu.ok) return lu
    const nouveau = transformer(lu.valeur)
    return nouveau.ok ? enregistrer(deps, nouveau.valeur, auteur, note) : nouveau
  })

/**
 * Prochain ID d'instance : `INS-NN`, numéroté après le plus grand numéro des `INS-` existants. Les `REV-AAAA-NN` d'avant le registre
 * gardent leur ID et n'entrent pas dans la séquence (leur numéro est celui de l'année).
 */
export const prochainIdInstance = async (depot: DepotObjets): Promise<string> => {
  let max = 0
  for (const o of await depot.lister('instance')) if (o.id.startsWith('INS-')) max = Math.max(max, numeroFinal(o.id))
  return `INS-${String(max + 1).padStart(2, '0')}`
}
