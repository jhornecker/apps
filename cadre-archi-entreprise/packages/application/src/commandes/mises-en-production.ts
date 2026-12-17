import {
  bloqueePar, documentsManquants, err, etatRelease, graviteNcComite, idReleaseSuivant, initiativeDeRelease, inscriptionRetirable, LotIniId, ncDocumentsManquantsOuverte, ok,
  releaseInscriptible, RelIniId, TYPES_DOCUMENT_GOUVERNANCE, UrlHttps, verifierDecision, verifierTransition, versionDejaUtilisee,
  DateIso, DecisionComite, NcDuRejet, Release,
  type InstanceId, type TypeDocumentGouvernance, type IniId, type Initiative, type Nc, type NcId, type Passage, type Result,
  estPersonneDesignee,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, creerAvecId, ecrireObjet, enEcriture, noteAction, preparer, prochainId, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Mises en production et comité de mise en production (UX-E16, LLD `docs/lld/mises-en-production.md`) : documents de gouvernance et releases dans le fichier de
// l'initiative ; passages au comité dans la release ; non-conformités du comité = objets `nc` (source `comite_mep`). Les règles sont dans `domaine/mises-en-production.ts`.

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']

/** L'architecte partout ; le porteur sur les initiatives qu'il porte ou a créées, à toute étape non finale (une release se prépare en réalisation). */
const droitSurInitiative = (i: Initiative, u: Utilisateur): boolean => u.roles.includes('architecte') || (u.roles.includes('porteur') && (estPersonneDesignee(i.porteur, u.id, u.idAnnuaire) || i.creePar === u.id))

type Transformation = (initiative: Initiative, utilisateur: Utilisateur) => Result<Initiative, ErreurCommande> | Promise<Result<Initiative, ErreurCommande>>

/** Garde commune : rôle de la matrice, droit sur l'initiative (`droit`), initiative non finale ; le tout exclusif ; `transformer` rend l'initiative modifiée. */
const modifierInitiative = async (
  deps: DepsEcriture,
  action: Action,
  id: IniId,
  droit: 'initiative' | 'comite',
  transformer: Transformation,
): Promise<Result<Initiative, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const u = acces.valeur
  return enEcriture(async () => {
    const lue = await charger(deps.depot, id, 'initiative')
    if (!lue.ok) return lue
    if (droit === 'initiative' && !droitSurInitiative(lue.valeur, u)) {
      deps.journal.refus({ utilisateur: u.id, usecase: action, raison: 'role_insuffisant', objet: id })
      return err({ code: 'non_autorise', usecase: action })
    }
    const final = refuserSiFinal(lue.valeur, FINALS)
    if (!final.ok) return final
    const modifiee = await transformer(lue.valeur, u)
    if (!modifiee.ok) return modifiee
    const prepare = await preparer(deps, modifiee.valeur, u.id)
    if (!prepare.ok) return prepare
    const ecrit = await ecrireObjet(deps, prepare.valeur, u.id, noteAction(action))
    return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
  })
}

const initiativeDeLaRelease = (release: string): Result<IniId, ErreurCommande> => {
  const r = RelIniId.safeParse(release)
  return r.success ? ok(initiativeDeRelease(r.data)) : err(validation('release', 'id_invalide'))
}

const releaseDe = (i: Initiative, id: string): Result<Release, ErreurCommande> => {
  const r = i.releases.find((x) => x.id === id)
  return r === undefined ? err({ code: 'objet_introuvable', id }) : ok(r)
}

const remplacer = (i: Initiative, release: Release): Initiative => ({ ...i, releases: i.releases.map((r) => (r.id === release.id ? release : r)) })

// --- Documents de gouvernance (RG-MEP-011 à 014) ---

export type EntreeDefinirDocument = { initiative: IniId; type: TypeDocumentGouvernance; url: string | null; libelle?: string | null | undefined }

/** Pose (ou retire, `url: null`) le lien d'un document de gouvernance. `par` et `le` viennent du code. Cadre ne télécharge jamais le lien. */
export const definirDocumentGouvernance =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirDocument): Promise<Result<Initiative, ErreurCommande>> => {
    if (!TYPES_DOCUMENT_GOUVERNANCE.includes(entree.type)) return err(validation('type', 'valeur_invalide'))
    let url: string | null = null
    if (entree.url !== null) {
      const u = UrlHttps.safeParse(entree.url)
      if (!u.success) return err({ code: 'url_invalide' })
      url = u.data
    }
    const libelle = (entree.libelle ?? '').trim()
    if (libelle.length > 200) return err(validation('libelle', 'trop_long'))
    return modifierInitiative(deps, 'definirDocumentGouvernance', entree.initiative, 'initiative', (i, u) => {
      const lien = url === null ? null : { url, libelle: libelle === '' ? url.slice(0, 200) : libelle, par: u.id, le: deps.horloge.aujourdhui() }
      return ok({ ...i, documentsGouvernance: { ...i.documentsGouvernance, [entree.type]: lien } })
    })
  }

// --- Releases (RG-MEP-021 à 024) ---

type ChampsRelease = { version?: string | undefined; lot?: string | null | undefined; prevue?: string | null | undefined; reelle?: string | null | undefined; heureBascule?: string | null | undefined; commentaire?: string | undefined }

type ChampsLus = Partial<Pick<Release, 'version' | 'lot' | 'prevue' | 'reelle' | 'heureBascule' | 'commentaire'>>

const lireVersion = (version: string): Result<string, ErreurCommande> => {
  const v = version.trim()
  return v === '' || v.length > 40 ? err(validation('version', 'valeur_invalide')) : ok(v)
}

const lireLot = (lot: string | null, lotsDeLInitiative: readonly { id: string }[]): Result<Release['lot'], ErreurCommande> => {
  if (lot === null || lot === '') return ok(null)
  const l = LotIniId.safeParse(lot)
  return !l.success || !lotsDeLInitiative.some((x) => x.id === lot) ? err(validation('lot', 'lot_inconnu')) : ok(l.data)
}

const lireDatePrevueOuReelle = (cle: 'prevue' | 'reelle', v: string | null): Result<Release['prevue'], ErreurCommande> => {
  if (v === null || v === '') return ok(null)
  const d = DateIso.safeParse(v)
  return d.success ? ok(d.data) : err(validation(cle, 'date_invalide'))
}

const lireChamps = (c: ChampsRelease, lotsDeLInitiative: readonly { id: string }[]): Result<ChampsLus, ErreurCommande> => {
  const out: ChampsLus = {}
  if (c.version !== undefined) {
    const v = lireVersion(c.version)
    if (!v.ok) return v
    out.version = v.valeur
  }
  if (c.lot !== undefined) {
    const l = lireLot(c.lot, lotsDeLInitiative)
    if (!l.ok) return l
    out.lot = l.valeur
  }
  for (const cle of ['prevue', 'reelle'] as const) {
    const v = c[cle]
    if (v === undefined) continue
    const d = lireDatePrevueOuReelle(cle, v)
    if (!d.ok) return d
    out[cle] = d.valeur
  }
  if (c.heureBascule !== undefined) {
    if (c.heureBascule === null || c.heureBascule === '') out.heureBascule = null
    else {
      const h = Release.shape.heureBascule.safeParse(c.heureBascule)
      if (!h.success) return err(validation('heureBascule', 'heure_invalide'))
      out.heureBascule = h.data
    }
  }
  if (c.commentaire !== undefined) {
    const t = c.commentaire.trim()
    if (t.length > 500) return err(validation('commentaire', 'trop_long'))
    out.commentaire = t
  }
  return ok(out)
}

export type EntreeAjouterRelease = ChampsRelease & { initiative: IniId; version: string }

/** Ajoute une release (ID `INI-001-R1`, compteur de l'initiative, jamais réutilisé). Version unique dans l'initiative, sans tenir compte de la casse. */
export const ajouterRelease =
  (deps: DepsEcriture) =>
  async (entree: EntreeAjouterRelease): Promise<Result<Initiative, ErreurCommande>> =>
    modifierInitiative(deps, 'ajouterRelease', entree.initiative, 'initiative', (i) => {
      const champs = lireChamps(entree, i.lots)
      if (!champs.ok) return champs
      if (versionDejaUtilisee(i.releases, champs.valeur.version ?? '')) return err({ code: 'version_deja_utilisee', initiative: i.id })
      const release: Release = Release.parse({ id: idReleaseSuivant(i), version: champs.valeur.version, lot: champs.valeur.lot ?? null, prevue: champs.valeur.prevue ?? null, reelle: champs.valeur.reelle ?? null, heureBascule: champs.valeur.heureBascule ?? null, commentaire: champs.valeur.commentaire ?? '' })
      return ok({ ...i, releases: [...i.releases, release], compteurReleases: i.compteurReleases + 1 })
    })

export type EntreeModifierRelease = ChampsRelease & { release: RelIniId }

/**
 * Modifie une release (liste blanche : version, lot, dates, commentaire). Une release déjà décidée garde ses champs modifiables sauf `version` et `lot`
 * (la décision du comité porte sur eux) ; `reelle` se renseigne après le déploiement.
 */
export const modifierRelease =
  (deps: DepsEcriture) =>
  async (entree: EntreeModifierRelease): Promise<Result<Initiative, ErreurCommande>> => {
    const ini = initiativeDeLaRelease(entree.release)
    if (!ini.ok) return ini
    if (entree.version === undefined && entree.lot === undefined && entree.prevue === undefined && entree.reelle === undefined && entree.heureBascule === undefined && entree.commentaire === undefined) return err(validation('', 'aucun_champ'))
    return modifierInitiative(deps, 'modifierRelease', ini.valeur, 'initiative', (i) => {
      const r = releaseDe(i, entree.release)
      if (!r.ok) return r
      const champs = lireChamps(entree, i.lots)
      if (!champs.ok) return champs
      const decidee = r.valeur.passages.some((p) => p.decision !== null)
      if (decidee && ((champs.valeur.version !== undefined && champs.valeur.version !== r.valeur.version) || (champs.valeur.lot !== undefined && champs.valeur.lot !== r.valeur.lot))) return err({ code: 'etat_incompatible', id: r.valeur.id, statut: etatRelease(r.valeur) })
      if (champs.valeur.version !== undefined && versionDejaUtilisee(i.releases, champs.valeur.version, r.valeur.id)) return err({ code: 'version_deja_utilisee', initiative: i.id })
      return ok(remplacer(i, { ...r.valeur, ...champs.valeur }))
    })
  }

/** Retire une release qui n'a jamais été inscrite au comité (son ID n'est pas réutilisé). */
export const retirerRelease =
  (deps: DepsEcriture) =>
  async (entree: { release: RelIniId }): Promise<Result<Initiative, ErreurCommande>> => {
    const ini = initiativeDeLaRelease(entree.release)
    if (!ini.ok) return ini
    return modifierInitiative(deps, 'retirerRelease', ini.valeur, 'initiative', (i) => {
      const r = releaseDe(i, entree.release)
      if (!r.ok) return r
      if (r.valeur.passages.length > 0) return err({ code: 'etat_incompatible', id: r.valeur.id, statut: etatRelease(r.valeur) })
      return ok({ ...i, releases: i.releases.filter((x) => x.id !== r.valeur.id) })
    })
  }

// --- Comité (RG-MEP-031 à 034) ---

/** Séance du comité de mise en production : une instance `comite_mep`. `ouverte` : ni tenue ni close pour inscrire ; ni close pour décider. */
const seanceDuComite = async (deps: DepsEcriture, id: string, ouverte: 'inscription' | 'decision'): Promise<Result<InstanceId, ErreurCommande>> => {
  const s = await charger(deps.depot, id, 'instance')
  if (!s.ok) return s
  if (s.valeur.typeInstance !== 'comite_mep') return err(validation('seance', 'seance_hors_comite_mep'))
  const ferme = ouverte === 'inscription' ? s.valeur.statut === 'tenue' || s.valeur.statut === 'close' : s.valeur.statut === 'close'
  return ferme ? err({ code: 'etat_incompatible', id: s.valeur.id, statut: s.valeur.statut }) : ok(s.valeur.id)
}

/** Les non-conformités qui concernent l'initiative (lien `concerne`). */
export const ncsDeLInitiative = async (depot: DepsEcriture['depot'], initiative: IniId): Promise<readonly Nc[]> =>
  (await depot.lister('nc')).filter((o): o is Nc => o.type === 'nc' && o.liens.some((l) => l.type === 'concerne' && l.cible === initiative))

export type EntreeInscrireRelease = { release: RelIniId; seance: InstanceId }

/**
 * Inscrit une release à une séance du comité : ajoute un passage. Refusée si la release est déjà devant le comité ou décidée (sauf reportée), ou si
 * l'initiative a une NC bloquante ouverte (`nc_bloquante_ouverte`, RG-MEP-034). Un document manquant ou une NC non bloquante ne refuse rien.
 */
export const inscrireRelease =
  (deps: DepsEcriture) =>
  async (entree: EntreeInscrireRelease): Promise<Result<Initiative, ErreurCommande>> => {
    const ini = initiativeDeLaRelease(entree.release)
    if (!ini.ok) return ini
    // Séance et NC lues après le contrôle du rôle et sous le verrou : rien n'est révélé à un rôle refusé, aucune NC requalifiée entre-temps n'est manquée.
    return modifierInitiative(deps, 'inscrireRelease', ini.valeur, 'comite', async (i, u) => {
      const seance = await seanceDuComite(deps, entree.seance, 'inscription')
      if (!seance.ok) return seance
      const r = releaseDe(i, entree.release)
      if (!r.ok) return r
      const blocage = bloqueePar(await ncsDeLInitiative(deps.depot, i.id))
      if (!releaseInscriptible(r.valeur, false)) return err({ code: 'etat_incompatible', id: r.valeur.id, statut: etatRelease(r.valeur) })
      if (blocage !== null) return err({ code: 'nc_bloquante_ouverte', initiative: i.id, nc: blocage })
      const passage: Passage = { seance: seance.valeur, inscritPar: u.id, inscritLe: deps.horloge.aujourdhui(), decision: null, decidePar: null, decideLe: null, nc: null, reponses: [], ajouts: [], figee: null }
      return ok(remplacer(i, { ...r.valeur, passages: [...r.valeur.passages, passage] }))
    })
  }

/** Retire l'inscription d'une release dont le dernier passage n'est pas encore décidé. */
export const retirerInscription =
  (deps: DepsEcriture) =>
  async (entree: { release: RelIniId }): Promise<Result<Initiative, ErreurCommande>> => {
    const ini = initiativeDeLaRelease(entree.release)
    if (!ini.ok) return ini
    return modifierInitiative(deps, 'retirerInscription', ini.valeur, 'comite', (i) => {
      const r = releaseDe(i, entree.release)
      if (!r.ok) return r
      if (!inscriptionRetirable(r.valeur)) return err({ code: 'etat_incompatible', id: r.valeur.id, statut: etatRelease(r.valeur) })
      return ok(remplacer(i, { ...r.valeur, passages: r.valeur.passages.slice(0, -1) }))
    })
  }

const LIBELLE_DOCUMENT: Readonly<Record<TypeDocumentGouvernance, string>> = { cadrage: 'note de cadrage', hld: 'HLD', securite: 'formulaire de sécurité', conformite: 'formulaire de conformité', pv_recette: 'PV de recette', retour_arriere: 'plan de retour arrière' }

const construireNc = (id: string, initiative: Initiative, auteur: string, aujourdhui: string, c: { titre: string; corps: string; bloquante: boolean; motif: 'documents_manquants' | null; release: RelIniId | null }): object => ({
  id, type: 'nc', statut: 'ouverte', titre: c.titre, gravite: graviteNcComite(c.bloquante), source: 'comite_mep', bloquante: c.bloquante, motif: c.motif, release: c.release,
  responsable: null, echeance: null, corps: c.corps, liens: [{ type: 'concerne', cible: initiative.id }], creeLe: aujourdhui, creePar: auteur,
})

export type EntreeDeciderRelease = { release: RelIniId; seance: InstanceId; decision: DecisionComite; nc?: { intitule: string; description?: string | undefined; bloquante: boolean } | undefined }

type EffetNc = { ncId: NcId | null; creee: NcId | null; ancienneNc: Nc | null }

/** Crée la NC d'un rejet, ou crée / met à jour la NC « Documents de gouvernance manquants » à la validation (RG-MEP-045). */
const traiterNcDecision = async (
  deps: DepsEcriture, ini: Initiative, release: Release, decision: DecisionComite, rejet: NcDuRejet | null, auteur: string, aujourdhui: string,
): Promise<Result<EffetNc, ErreurCommande>> => {
  if (rejet !== null) {
    const id = await prochainId(deps.depot, 'nc')
    const ecrite = await creerAvecId(deps, id, construireNc(id, ini, auteur, aujourdhui, { titre: rejet.intitule, corps: rejet.description, bloquante: rejet.bloquante, motif: null, release: release.id }), auteur)
    if (!ecrite.ok) return ecrite
    const ncId = ecrite.valeur.id as NcId
    return ok({ ncId, creee: ncId, ancienneNc: null })
  }
  if (decision !== 'validee') return ok({ ncId: null, creee: null, ancienneNc: null })
  const manquants = documentsManquants(ini.documentsGouvernance)
  if (manquants.length === 0) return ok({ ncId: null, creee: null, ancienneNc: null })
  const corps = `Documents de gouvernance absents à la validation de la release ${release.version} : ${manquants.map((t) => LIBELLE_DOCUMENT[t]).join(', ')}.`
  const existante = ncDocumentsManquantsOuverte(await ncsDeLInitiative(deps.depot, ini.id))
  if (existante !== null) return mettreAJourNcManquants(deps, existante, corps, auteur)
  const id = await prochainId(deps.depot, 'nc')
  const ecrite = await creerAvecId(deps, id, construireNc(id, ini, auteur, aujourdhui, { titre: 'Documents de gouvernance manquants', corps, bloquante: false, motif: 'documents_manquants', release: release.id }), auteur)
  if (!ecrite.ok) return ecrite
  const ncId = ecrite.valeur.id as NcId
  return ok({ ncId, creee: ncId, ancienneNc: null })
}

/** Met à jour le texte de la NC « documents manquants » déjà ouverte ; garde son ancien état pour la restaurer si la décision échoue. */
const mettreAJourNcManquants = async (deps: DepsEcriture, existante: NcId, corps: string, auteur: string): Promise<Result<EffetNc, ErreurCommande>> => {
  const lueNc = await charger(deps.depot, existante, 'nc')
  if (!lueNc.ok) return lueNc
  const miseAJour = await preparer(deps, { ...lueNc.valeur, corps }, auteur)
  if (!miseAJour.ok) return miseAJour
  const ecriteNc = await ecrireObjet(deps, miseAJour.valeur, auteur, noteAction('deciderRelease'))
  if (!ecriteNc.ok) return ecriteNc
  return ok({ ncId: existante, creee: null, ancienneNc: lueNc.valeur })
}

/** Cohérence quand l'écriture de l'initiative échoue : la NC créée est supprimée, la NC « documents manquants » revient à son texte d'avant. */
const annulerNcDecision = async (deps: DepsEcriture, creee: NcId | null, ancienneNc: Nc | null, auteur: string): Promise<void> => {
  // Jamais silencieux : si la suppression échoue, la NC reste visible.
  if (creee !== null) {
    const retiree = await deps.depot.supprimer(creee, auteur)
    if (retiree.ok) await deps.index.retirer(creee)
  }
  if (ancienneNc !== null) {
    const restauree = await preparer(deps, ancienneNc, auteur)
    if (restauree.ok) await ecrireObjet(deps, restauree.valeur, auteur, noteAction('deciderRelease'))
  }
}

/**
 * Décision du comité sur une release (réservée au responsable de la production). Le rejet exige une NC (`nc_obligatoire_au_rejet`) ; valider alors qu'un
 * document de gouvernance manque crée (ou met à jour) la NC non bloquante « Documents de gouvernance manquants » (RG-MEP-045), sans rien bloquer.
 * Écriture en deux fichiers : la NC d'abord, puis l'initiative ; si la seconde échoue, la NC créée est supprimée dans le même verrou.
 */
export const deciderRelease =
  (deps: DepsEcriture) =>
  async (entree: EntreeDeciderRelease): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'deciderRelease', entree.release)
    if (!acces.ok) return acces
    const u = acces.valeur
    const iniId = initiativeDeLaRelease(entree.release)
    if (!iniId.ok) return iniId
    if (!DecisionComite.safeParse(entree.decision).success) return err(validation('decision', 'valeur_invalide'))
    return enEcriture(async () => {
      const seance = await seanceDuComite(deps, entree.seance, 'decision')
      if (!seance.ok) return seance
      const lue = await charger(deps.depot, iniId.valeur, 'initiative')
      if (!lue.ok) return lue
      const final = refuserSiFinal(lue.valeur, FINALS)
      if (!final.ok) return final
      const ini = lue.valeur
      const r = releaseDe(ini, entree.release)
      if (!r.ok) return r
      const dernier = r.valeur.passages.at(-1)
      if (dernier === undefined || dernier.seance !== seance.valeur) return err(validation('seance', 'release_hors_seance'))
      const verifiee = verifierDecision(r.valeur, entree.decision, entree.nc)
      if (!verifiee.ok) return verifiee
      const rejet: NcDuRejet | null = verifiee.valeur
      const aujourdhui = deps.horloge.aujourdhui()
      const nc = await traiterNcDecision(deps, ini, r.valeur, entree.decision, rejet, u.id, aujourdhui)
      if (!nc.ok) return nc
      const { ncId, creee, ancienneNc } = nc.valeur
      const passage: Passage = { ...dernier, decision: entree.decision, decidePar: u.id, decideLe: aujourdhui, nc: ncId }
      const candidat = remplacer(ini, { ...r.valeur, passages: [...r.valeur.passages.slice(0, -1), passage] })
      const prepare = await preparer(deps, candidat, u.id)
      const ecrit = prepare.ok ? await ecrireObjet(deps, prepare.valeur, u.id, noteAction('deciderRelease')) : prepare
      if (!ecrit.ok) {
        await annulerNcDecision(deps, creee, ancienneNc, u.id)
        return ecrit
      }
      return ok(ecrit.valeur as Initiative)
    })
  }

// --- Non-conformités du comité (RG-MEP-041 à 044) ---

const chargerNcComite = async (deps: DepsEcriture, id: string): Promise<Result<Nc, ErreurCommande>> => {
  const nc = await charger(deps.depot, id, 'nc')
  if (!nc.ok) return nc
  return nc.valeur.source === 'comite_mep' ? ok(nc.valeur) : err(validation('nc', 'nc_hors_comite_mep'))
}

/** Passe une NC du comité de bloquante à non bloquante et inversement ; la gravité suit. Tracé par l'historique du dépôt (avant, après, auteur). */
export const requalifierNc =
  (deps: DepsEcriture) =>
  async (entree: { nc: NcId; bloquante: boolean }): Promise<Result<Nc, ErreurCommande>> => {
    const acces = autoriser(deps, 'requalifierNc', entree.nc)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const nc = await chargerNcComite(deps, entree.nc)
      if (!nc.ok) return nc
      if (nc.valeur.statut === 'levee') return err({ code: 'etat_incompatible', id: nc.valeur.id, statut: nc.valeur.statut })
      const prepare = await preparer(deps, { ...nc.valeur, bloquante: entree.bloquante, gravite: graviteNcComite(entree.bloquante) }, acces.valeur.id)
      if (!prepare.ok) return prepare
      const ecrit = await ecrireObjet(deps, prepare.valeur, acces.valeur.id, noteAction('requalifierNc'))
      return ecrit.ok ? ok(ecrit.valeur as Nc) : ecrit
    })
  }

export type EntreeOuvrirNcComite = { initiative: IniId; intitule: string; description?: string | undefined; bloquante: boolean; /** La version dépliée de la séance (UX-E37) : une release de cette initiative ; sans elle, la NC vise l'initiative. */ release?: RelIniId | undefined }

/** Ouvre une NC du comité sans rejet de release (RG-MEP-044), à tout moment ; `release` : la version concernée (une release de l'initiative). */
export const ouvrirNcComite =
  (deps: DepsEcriture) =>
  async (entree: EntreeOuvrirNcComite): Promise<Result<Nc, ErreurCommande>> => {
    const acces = autoriser(deps, 'ouvrirNcComite', entree.initiative)
    if (!acces.ok) return acces
    const u = acces.valeur
    const saisie = NcDuRejet.safeParse({ intitule: entree.intitule, description: entree.description ?? '', bloquante: entree.bloquante })
    if (!saisie.success) return err(validation(saisie.error.issues[0]?.path.join('.') ?? 'nc', 'valeur_invalide'))
    return enEcriture(async () => {
      const ini = await charger(deps.depot, entree.initiative, 'initiative')
      if (!ini.ok) return ini
      const final = refuserSiFinal(ini.valeur, FINALS)
      if (!final.ok) return final
      let release: RelIniId | null = null
      if (entree.release !== undefined) {
        const r = RelIniId.safeParse(entree.release)
        if (!r.success || !ini.valeur.releases.some((x) => x.id === r.data)) return err(validation('release', 'release_inconnue'))
        release = r.data
      }
      const id = await prochainId(deps.depot, 'nc')
      const ecrite = await creerAvecId(deps, id, construireNc(id, ini.valeur, u.id, deps.horloge.aujourdhui(), { titre: saisie.data.intitule, corps: saisie.data.description, bloquante: saisie.data.bloquante, motif: null, release }), u.id)
      return ecrite.ok ? ok(ecrite.valeur as Nc) : ecrite
    })
  }

/** Lève une NC du comité (statut final). Le responsable de la production seul ; les autres NC passent par `leverNc` (architecte). */
export const leverNcComite =
  (deps: DepsEcriture) =>
  async (entree: { nc: NcId }): Promise<Result<Nc, ErreurCommande>> => {
    const acces = autoriser(deps, 'leverNcComite', entree.nc)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const nc = await chargerNcComite(deps, entree.nc)
      if (!nc.ok) return nc
      if (nc.valeur.statut === 'levee') return err({ code: 'etat_incompatible', id: nc.valeur.id, statut: nc.valeur.statut })
      const passage = verifierTransition('nc', nc.valeur.statut, 'levee')
      if (!passage.ok) return passage
      const prepare = await preparer(deps, { ...nc.valeur, statut: 'levee' }, acces.valeur.id)
      if (!prepare.ok) return prepare
      const ecrit = await ecrireObjet(deps, prepare.valeur, acces.valeur.id, noteAction('leverNcComite'))
      return ecrit.ok ? ok(ecrit.valeur as Nc) : ecrit
    })
  }
