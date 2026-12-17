import {
  compareDatesIso,
  err,
  figerFiche,
  objetVisible,
  ok,
  typeDepuisId,
  verifierTransition,
  type ActionRevue,
  type Decision,
  type Objet,
  type DecisionId,
  type DateIso,
  type IniId,
  type Lien,
  type Instance,
  type Initiative,
  type InstanceId,
  type TypeInstance,
  type CodeParametre,
  type Result,
  type PersonneDesignee,
} from '@cadre/domaine'
import { CORPS_MAX } from './modifier-objet.ts'
import { charger, creerAvecId, ecrireObjet, enEcriture, enregistrer, estDecidable, noteAction, preparer, prochainIdInstance, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { LIBELLES_CHAMPS } from '../chat/modele/libelles-codes.ts'
import { dateProposition } from '../historique/proposition.ts'
import { autoriser } from '../securite/autoriser.ts'
import { extensionsActives, typeInstancePermis } from '../extensions.ts'
import { chargerReferenceFiche, ficheCalculee, type DepsModeleMep } from '../mep/fiche.ts'

const LIBELLES_ORGANES: Readonly<Record<string, string>> = { design_authority: 'Design Authority', comite_architecture: "Comité d'architecture", revue_technique: 'Instance technique' }

/** Titre d'une séance sans titre saisi : « <organe ou type> du JJ/MM/AAAA », jamais un code ni une date ISO. */
const titreParDefaut = (typeInstance: string, organe: string | null | undefined, date: string): string => {
  const libelle = (organe === undefined || organe === null ? undefined : LIBELLES_ORGANES[organe]) ?? LIBELLES_CHAMPS['typeInstance']?.[typeInstance] ?? typeInstance
  const [a, m, j] = date.split('-')
  return `${libelle} du ${j ?? ''}/${m ?? ''}/${a ?? ''}`
}

export type EntreePlanifierRevue = {
  /** Type d'instance (`revue_architecture` par défaut : le MVP ne connaissait que la revue). Le type réservé exige l'extension Architecture. */
  typeInstance?: TypeInstance | undefined
  /** Organe d'une revue d'architecture (ancien champ `instance`). */
  organe?: Instance['organe'] | undefined
  portefeuille?: CodeParametre | null | undefined
  date: DateIso
  dureeMin: number
  /** Heure de début (HH:MM), facultative. */
  heure?: string | null | undefined
  membres?: readonly PersonneDesignee[] | undefined
  titre?: string | undefined
}

/** Planifie une séance d'une instance. L'ID est `INS-NN` : numéro d'ordre de la séance (les `REV-AAAA-NN` existants sont conservés). */
export const planifierRevue =
  (deps: DepsEcriture) =>
  async (entree: EntreePlanifierRevue): Promise<Result<Instance, ErreurCommande>> => {
    const acces = autoriser(deps, 'planifierRevue')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const typeInstance = entree.typeInstance ?? 'revue_architecture'
    const permis = typeInstancePermis(deps, typeInstance)
    if (!permis.ok) return permis
    return enEcriture(async () => {
      const id = await prochainIdInstance(deps.depot)
      const ecrit = await creerAvecId(
        deps,
        id,
        {
          id, type: 'instance', statut: 'planifiee', titre: entree.titre ?? titreParDefaut(typeInstance, entree.organe, entree.date), typeInstance,
          organe: entree.organe ?? null, portefeuille: entree.portefeuille ?? null, date: entree.date, dureeMin: entree.dureeMin, heure: entree.heure ?? null, membres: entree.membres ?? [], creeLe: deps.horloge.aujourdhui(), creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Instance) : ecrit
    })
  }

export type RaisonSujet = 'requis_avant' | 'propose_ancien' | 'ecart_a_revoir' | 'nc_majeure' | 'reporte_precedent'

/** Un sujet proposé pour l'ordre du jour. */
export type SujetPropose = {
  type: 'decision' | 'initiative'
  id: string
  /** Libellé de l'objet, pour ne jamais afficher un ID seul. */
  titre: string
  raisons: readonly RaisonSujet[]
  /** Statut de l'ADR (état de préparation : brouillon, proposé…) ; absent pour une initiative. */
  statut?: string
  /** Jours depuis la dernière modification de l'ADR proposé. */
  attenteJours?: number
  /** Nombre de fois où l'ADR a déjà été reporté. */
  reports: number
  /** Tâches d'instruction complémentaire encore à faire (ADR reporté ou complément demandé) : à regarder avant de le remettre à l'ordre du jour. */
  tachesOuvertes: number
  /** Reporté au moins deux fois : à signaler. */
  signale: boolean
  /** Objets d'origine (NC majeures pour une initiative). */
  references: readonly string[]
}

const JOUR_MS = 86_400_000
const joursEntre = (a: DateIso, b: DateIso): number => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / JOUR_MS))

type SujetsCollectes = Map<string, { sujet: SujetPropose; raisons: Set<RaisonSujet>; refs: Set<string> }>

type ContexteOrdreDuJour = {
  deps: DepsEcriture
  jour: string
  dateRevue: string
  revue: InstanceId
  dateDeRevue: ReadonlyMap<string, string>
  statutInitiative: ReadonlyMap<string, string>
  titreInitiative: ReadonlyMap<string, string>
  statutNc: ReadonlyMap<string, string>
}

const noterSujet = (sujets: SujetsCollectes, base: Omit<SujetPropose, 'raisons' | 'references'>, raison: RaisonSujet, reference?: string): void => {
  const courant = sujets.get(base.id) ?? { sujet: { ...base, raisons: [], references: [] }, raisons: new Set<RaisonSujet>(), refs: new Set<string>() }
  courant.raisons.add(raison)
  if (reference !== undefined) courant.refs.add(reference)
  sujets.set(base.id, courant)
}

/** L'ADR est requis avant cette revue : revue passée, date échue, ou fin de l'instruction de l'initiative en cours. */
const requisAvant = (adr: Decision, ctx: ContexteOrdreDuJour): boolean =>
  adr.liens.some((l) => {
    if (l.type !== 'decide_pour' || l.requisAvant === null) return false
    if (l.requisAvant === 'fin_instruction') {
      const s = ctx.statutInitiative.get(l.cible)
      return s === 'en_instruction' || s === 'en_arbitrage'
    }
    const revueCible = ctx.dateDeRevue.get(l.requisAvant)
    if (revueCible !== undefined) return l.requisAvant === ctx.revue || compareDatesIso(revueCible, ctx.dateRevue) < 0
    return compareDatesIso(l.requisAvant, ctx.dateRevue) <= 0
  })

/** Sujets issus des ADR : requis avant, reportés, proposés depuis longtemps, écarts acceptés à revoir. */
const collecterSujetsAdr = async (ctx: ContexteOrdreDuJour, sujets: SujetsCollectes): Promise<void> => {
  const { deps } = ctx
  for (const adr of await deps.depot.lister('decision')) {
    if (adr.type !== 'decision') continue
    const reports = adr.liens.filter((l) => l.type === 'inscrit_a' && l.issue === 'reporte').length
    const base = { type: 'decision' as const, id: adr.id, titre: adr.titre, statut: adr.statut, reports, signale: reports >= 2, tachesOuvertes: adr.taches.filter((t) => t.statut === 'todo').length }
    const enCours = adr.statut === 'brouillon' || adr.statut === 'soumise'
    if (enCours && requisAvant(adr, ctx)) noterSujet(sujets, base, 'requis_avant')
    const derniere = adr.liens.findLast((l): l is Extract<Lien, { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.issue !== null)
    // Un ADR reporté ou en attente de complément revient à l'ordre du jour suivant : on le dit.
    if (enCours && (derniere?.issue === 'reporte' || derniere?.issue === 'complement_demande')) noterSujet(sujets, base, 'reporte_precedent')
    if (adr.statut === 'soumise') noterSujet(sujets, { ...base, attenteJours: joursEntre(await dateProposition(deps.depot, adr), ctx.jour) }, 'propose_ancien')
    const echue = adr.statut === 'acceptee' && adr.liens.some((l) => l.type === 'accepte' && compareDatesIso(l.dateRevue, ctx.dateRevue) <= 0 && ctx.statutNc.get(l.cible) !== 'levee')
    if (echue) noterSujet(sujets, base, 'ecart_a_revoir')
  }
}

/** Sujets issus des initiatives actives qui portent une NC majeure ouverte. */
const collecterSujetsNc = async (ctx: ContexteOrdreDuJour, sujets: SujetsCollectes): Promise<void> => {
  for (const nc of await ctx.deps.depot.lister('nc')) {
    if (nc.type !== 'nc' || nc.gravite !== 'majeure' || nc.statut !== 'ouverte') continue
    for (const l of nc.liens) {
      const statut = l.type === 'concerne' ? ctx.statutInitiative.get(l.cible) : undefined
      if (statut === undefined || statut === 'cloturee' || statut === 'abandonnee') continue
      noterSujet(sujets, { type: 'initiative', id: l.cible, titre: ctx.titreInitiative.get(l.cible) ?? '', reports: 0, signale: false, tachesOuvertes: 0 }, 'nc_majeure', nc.id)
    }
  }
}

/**
 * Propose les sujets de l'ordre du jour, sans rien écrire :
 * - ADR requis avant cette revue, avant une revue passée (donc dépassée sans décision), avant une date échue, ou avant
 *   la fin de l'instruction d'une initiative encore en instruction ou en arbitrage — même s'ils ne sont pas prêts ;
 * - ADR proposés, signalés (reportés au moins deux fois) d'abord, puis du plus ancien au plus récent ;
 * - écarts acceptés à revoir dont la NC n'est pas levée ;
 * - initiatives actives portant une NC majeure ouverte.
 * L'architecte choisit ; un ADR déjà inscrit à une autre revue planifiée n'est pas écarté.
 */
export const proposerOrdreDuJour =
  (deps: DepsEcriture) =>
  async (entree: { revue: InstanceId }): Promise<Result<{ revue: InstanceId; sujets: readonly SujetPropose[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerOrdreDuJour', entree.revue)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'instance')
    if (!revue.ok) return revue
    if (revue.valeur.statut !== 'planifiee') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
    const jour = deps.horloge.aujourdhui()
    const dateRevue = revue.valeur.date
    const dateDeRevue = new Map((await deps.depot.lister('instance')).map((r) => [r.id as string, r.type === 'instance' ? r.date : dateRevue]))
    const initiativesLues = await deps.depot.lister('initiative')
    const ctx: ContexteOrdreDuJour = {
      deps, jour, dateRevue, revue: revue.valeur.id, dateDeRevue,
      statutInitiative: new Map(initiativesLues.map((i) => [i.id as string, i.statut])),
      titreInitiative: new Map(initiativesLues.map((i) => [i.id as string, i.titre])),
      statutNc: new Map((await deps.depot.lister('nc')).map((n) => [n.id as string, n.statut])),
    }
    const sujets: SujetsCollectes = new Map()
    await collecterSujetsAdr(ctx, sujets)
    await collecterSujetsNc(ctx, sujets)

    const liste = [...sujets.values()].map(({ sujet, raisons, refs }) => ({ ...sujet, raisons: [...raisons], references: [...refs] }))
    // Signalés d'abord, puis du plus ancien au plus récent ; les initiatives (sans attente) à la suite.
    liste.sort((a, b) => Number(b.signale) - Number(a.signale) || (b.attenteJours ?? -1) - (a.attenteJours ?? -1) || a.id.localeCompare(b.id))
    return ok({ revue: revue.valeur.id, sujets: liste })
  }

export type SujetOrdreDuJour = { id: DecisionId | IniId; ordre: number; dureeMin?: number | undefined }
export type EntreeValiderOrdreDuJour = { revue: InstanceId; sujets: readonly SujetOrdreDuJour[] }

/** Refus d'un sujet : objet introuvable, ADR non décidable, initiative close ou abandonnée ; `null` s'il peut être retenu. */
const refusSujet = async (deps: DepsEcriture, id: DecisionId | IniId): Promise<ErreurCommande | null> => {
  const lu = await deps.depot.lire(id)
  if (!lu.ok) return { code: 'objet_introuvable', id }
  if (lu.valeur.type === 'decision' && !estDecidable(lu.valeur)) return { code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut }
  if (lu.valeur.type === 'initiative' && (lu.valeur.statut === 'cloturee' || lu.valeur.statut === 'abandonnee')) return { code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut }
  return null
}

/** Contrôle les sujets retenus (pas de doublon, types permis, objets existants et encore décidables) ; renvoie l'index des sujets et les initiatives. */
const controlerSujets = async (
  deps: DepsEcriture, sujets: readonly SujetOrdreDuJour[],
): Promise<Result<{ retenus: ReadonlyMap<string, SujetOrdreDuJour>; initiatives: IniId[] }, ErreurCommande>> => {
  const retenus = new Map(sujets.map((s) => [s.id as string, s]))
  if (retenus.size !== sujets.length) return err(validation('sujets', 'sujet_en_double'))
  if (new Set(sujets.map((s) => s.ordre)).size !== sujets.length) return err(validation('sujets', 'ordre_en_double'))
  const initiatives: IniId[] = []
  for (const s of sujets) {
    const type = typeDepuisId(s.id)
    if (type !== 'decision' && type !== 'initiative') return err(validation('sujets', 'sujet_invalide'))
    const refus = await refusSujet(deps, s.id)
    if (refus !== null) return err(refus)
    if (type === 'initiative') initiatives.push(s.id as IniId)
  }
  return ok({ retenus, initiatives })
}

/** Prépare l'inscription des ADR retenus et la désinscription des autres ; liste les ADR requis avant la revue qui ne sont pas prêts. */
const preparerInscriptions = async (
  deps: DepsEcriture, revue: Instance, retenus: ReadonlyMap<string, SujetOrdreDuJour>, auteur: string,
) => {
  const adrNonPrets: DecisionId[] = []
  const aEcrire = []
  for (const adr of await deps.depot.lister('decision')) {
    if (adr.type !== 'decision') continue
    const inscrit = adr.liens.find((l) => l.type === 'inscrit_a' && l.cible === revue.id)
    const retenu = retenus.get(adr.id)
    if (retenu === undefined && adr.statut === 'brouillon' && adr.liens.some((l) => l.type === 'decide_pour' && l.requisAvant === revue.id)) adrNonPrets.push(adr.id)
    if (retenu === undefined && inscrit === undefined) continue
    const autres: Lien[] = adr.liens.filter((l) => l !== inscrit)
    const liens: Lien[] =
      retenu === undefined
        ? autres
        : [...autres, { type: 'inscrit_a', cible: revue.id, ordre: retenu.ordre, dureeMin: retenu.dureeMin ?? null, issue: null }]
    const prepare = await preparer(deps, { ...adr, liens }, auteur)
    if (!prepare.ok) return prepare
    aEcrire.push(prepare.valeur)
  }
  return ok({ adrNonPrets, aEcrire })
}

/**
 * Valide l'ordre du jour : la liste est celle de l'architecte. Les ADR retenus sont inscrits (ordre, durée), ceux inscrits
 * puis écartés sont désinscrits ; les initiatives retenues sont liées à la revue (`traite`). Retourne la revue et les ADR
 * requis avant cette séance qui ne sont pas prêts (brouillon), à signaler.
 */
export const validerOrdreDuJour =
  (deps: DepsEcriture) =>
  async (entree: EntreeValiderOrdreDuJour): Promise<Result<{ revue: Instance; adrNonPrets: readonly DecisionId[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'validerOrdreDuJour', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'instance')
      if (!revue.ok) return revue
      const passage = verifierTransition('instance', revue.valeur.statut, 'ordre_du_jour_valide')
      if (!passage.ok || revue.valeur.statut !== 'planifiee') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })

      const sujets = await controlerSujets(deps, entree.sujets)
      if (!sujets.ok) return sujets
      const { retenus, initiatives } = sujets.valeur

      // Tout est préparé (schéma, cohérence) avant la première écriture : un refus ne laisse aucune inscription à moitié faite.
      const inscriptions = await preparerInscriptions(deps, revue.valeur, retenus, auteur)
      if (!inscriptions.ok) return inscriptions
      const { adrNonPrets, aEcrire } = inscriptions.valeur
      const liensRevue: Lien[] = [...revue.valeur.liens.filter((l) => l.type !== 'traite'), ...initiatives.map((cible) => ({ type: 'traite' as const, cible, sujet: 'information' as const }))]
      const validee = await preparer(deps, { ...revue.valeur, statut: 'ordre_du_jour_valide', ordreDuJourValideLe: deps.horloge.aujourdhui(), liens: liensRevue }, auteur)
      if (!validee.ok) return validee
      for (const objet of [...aEcrire, validee.valeur]) await ecrireObjet(deps, objet, auteur)
      return ok({ revue: validee.valeur as Instance, adrNonPrets })
    })
  }

export type EntreeCloreRevue = { revue: InstanceId; actions: readonly ActionRevue[]; compteRendu?: string | undefined }

/**
 * Clôture d'une séance du comité de mise en production (UX-E37, LLD § 2.5) : les versions inscrites sans verdict passent à « reportée » (`decidePar` : la personne qui clôt,
 * `decideLe` : aujourd'hui, fiche figée), ce qui les rend inscriptibles à la séance suivante. Rien ne bloque la clôture. Tracé : note d'écriture `cloreRevue`, motif `reportee_a_la_cloture`.
 */
const reporterVersionsSansVerdict = async (deps: DepsEcriture & DepsModeleMep, seance: InstanceId, auteur: string): Promise<Result<null, ErreurCommande>> => {
  const aReporter = (await deps.depot.lister('initiative')).filter((o): o is Initiative => o.type === 'initiative' && o.releases.some((r) => r.passages.at(-1)?.seance === seance && r.passages.at(-1)?.decision === null))
  if (aReporter.length === 0) return ok(null)
  const ref = await chargerReferenceFiche(deps)
  const aujourdhui = deps.horloge.aujourdhui()
  for (const ini of aReporter) {
    const releases = ini.releases.map((r) => {
      const p = r.passages.at(-1)
      if (p === undefined || p.seance !== seance || p.decision !== null) return r
      const reportee = { ...p, decision: 'reportee' as const, decidePar: auteur, decideLe: aujourdhui, figee: figerFiche(ficheCalculee(ref, ini, r, p)) }
      return { ...r, passages: [...r.passages.slice(0, -1), reportee] }
    })
    const prepare = await preparer(deps, { ...ini, releases }, auteur)
    if (!prepare.ok) return prepare
    const ecrit = await ecrireObjet(deps, prepare.valeur, auteur, noteAction('cloreRevue', { motif: 'reportee_a_la_cloture' }))
    if (!ecrit.ok) return ecrit
  }
  return ok(null)
}

/**
 * Clôt la séance : chaque ADR inscrit doit avoir une issue ; les actions (responsable, échéance) sont enregistrées ;
 * le compte rendu remplace le corps de la revue s'il est fourni. La séance passe par `tenue` puis `close`.
 */
export const cloreRevue =
  (deps: DepsEcriture & DepsModeleMep) =>
  async (entree: EntreeCloreRevue): Promise<Result<Instance, ErreurCommande>> => {
    const acces = autoriser(deps, 'cloreRevue', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'instance')
      if (!revue.ok) return revue
      if (revue.valeur.statut !== 'ordre_du_jour_valide' && revue.valeur.statut !== 'tenue') {
        return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      }
      for (const adr of await deps.depot.lister('decision')) {
        if (adr.type !== 'decision') continue
        // Un ADR devenu non décidable depuis son inscription (refusé, remplacé…) n'a plus besoin d'issue.
        if (estDecidable(adr) && adr.liens.some((l) => l.type === 'inscrit_a' && l.cible === revue.valeur.id && l.issue === null)) {
          return err(validation(`adr.${adr.id}`, 'adr_sans_issue'))
        }
      }
      const tenue = verifierTransition('instance', revue.valeur.statut, 'tenue')
      const close = tenue.ok ? verifierTransition('instance', 'tenue', 'close') : tenue
      if (!close.ok) return close
      if (revue.valeur.typeInstance === 'comite_mep') {
        const reportees = await reporterVersionsSansVerdict(deps, revue.valeur.id, auteur)
        if (!reportees.ok) return reportees
      }
      const ecrit = await enregistrer(
        deps,
        { ...revue.valeur, statut: 'close', actions: [...revue.valeur.actions, ...entree.actions], ...(entree.compteRendu === undefined ? {} : { corps: entree.compteRendu }) },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Instance) : ecrit
    })
  }

export type EntreeGererActionRevue =
  | { revue: InstanceId; operation: 'ajouter'; action: ActionRevue }
  | { revue: InstanceId; operation: 'modifier'; index: number; action: ActionRevue }
  | { revue: InstanceId; operation: 'retirer'; index: number }

/**
 * Ajoute, modifie ou supprime une action de suivi d'une revue (libellé, responsable, échéance, statut). Possible à tout moment,
 * revue close comprise : les actions vivent après la séance (on les passe à « fait »). Les actions sont désignées par leur rang
 * dans la liste ; le schéma de la revue valide chaque action ; sans changement réel, rien n'est écrit.
 */
export const gererActionRevue =
  (deps: DepsEcriture) =>
  async (entree: EntreeGererActionRevue): Promise<Result<Instance, ErreurCommande>> => {
    const acces = autoriser(deps, 'gererActionRevue', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'instance')
      if (!revue.ok) return revue
      const actuelles = revue.valeur.actions
      if (entree.operation !== 'ajouter' && (!Number.isInteger(entree.index) || entree.index < 0 || entree.index >= actuelles.length)) {
        return err(validation('index', 'action_introuvable'))
      }
      let actions: readonly ActionRevue[]
      if (entree.operation === 'ajouter') actions = [...actuelles, entree.action]
      else if (entree.operation === 'modifier') actions = actuelles.map((a, i) => (i === entree.index ? entree.action : a))
      else actions = actuelles.filter((_, i) => i !== entree.index)
      const prepare = await preparer(deps, { ...revue.valeur, actions }, auteur)
      if (!prepare.ok) return prepare
      if (JSON.stringify(prepare.valeur.type === 'instance' ? prepare.valeur.actions : []) === JSON.stringify(actuelles)) return ok(revue.valeur)
      const ecrit = await ecrireObjet(deps, prepare.valeur, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Instance) : ecrit
    })
  }

/**
 * Rédige ou corrige le compte rendu (corps markdown) d'une revue, à tout moment, revue close comprise : on corrige un compte
 * rendu après la séance. Plafonné comme tout corps ; sans changement réel, rien n'est écrit.
 */
export const redigerCompteRendu =
  (deps: DepsEcriture) =>
  async (entree: { revue: InstanceId; compteRendu: string }): Promise<Result<Instance, ErreurCommande>> => {
    const acces = autoriser(deps, 'redigerCompteRendu', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (entree.compteRendu.length > CORPS_MAX) return err(validation('compteRendu', 'trop_long'))
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'instance')
      if (!revue.ok) return revue
      if ((revue.valeur.corps ?? '') === entree.compteRendu) return ok(revue.valeur)
      const ecrit = await enregistrer(deps, { ...revue.valeur, corps: entree.compteRendu }, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Instance) : ecrit
    })
  }

/**
 * Démarre la séance (UX-E29) : une séance planifiée passe par l'ordre du jour validé puis tenue, en une écriture ; l'ordre du jour déjà validé passe à tenue.
 * La date de démarrage est posée par le code. Sans effet sur une séance déjà tenue ; refusée si elle est close.
 */
export const demarrerSeance =
  (deps: DepsEcriture) =>
  async (entree: { revue: InstanceId; presents?: Instance['presents'] | undefined; excuses?: Instance['excuses'] | undefined }): Promise<Result<Instance, ErreurCommande>> => {
    const acces = autoriser(deps, 'demarrerSeance', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'instance')
      if (!revue.ok) return revue
      const r = revue.valeur
      if (!objetVisible(r, extensionsActives(deps))) return err({ code: 'objet_introuvable', id: r.id })
      if (r.statut === 'tenue') return ok(r)
      if (r.statut !== 'planifiee' && r.statut !== 'ordre_du_jour_valide') return err({ code: 'etat_incompatible', id: r.id, statut: r.statut })
      const aujourdhui = deps.horloge.aujourdhui()
      // Une séance s'ouvre quelle que soit sa date (déplacée, avancée, rattrapée) : la date prévue reste lisible, la date réelle est `demarreeLe`.
      const valide = r.statut === 'planifiee' ? verifierTransition('instance', 'planifiee', 'ordre_du_jour_valide') : ok('ordre_du_jour_valide')
      if (!valide.ok) return valide
      const tenue = verifierTransition('instance', 'ordre_du_jour_valide', 'tenue')
      if (!tenue.ok) return tenue
      const prepare = await preparer(deps, { ...r, statut: 'tenue', demarreeLe: aujourdhui, ...(entree.presents === undefined ? {} : { presents: entree.presents }), ...(entree.excuses === undefined ? {} : { excuses: entree.excuses }), ...(r.statut === 'planifiee' ? { ordreDuJourValideLe: aujourdhui } : {}) }, auteur)
      if (!prepare.ok) return prepare
      const ecrit = await ecrireObjet(deps, prepare.valeur, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Instance) : ecrit
    })
  }

export type EntreeReglerPointSeance = { revue: InstanceId; decision: DecisionId; dureeMin?: number | undefined; ordre?: number | undefined }

/** Règle la durée et la place d'un point de la séance (UX-E29) ; l'ordre déplace les autres points. Séance ni tenue ni close seulement pour l'ordre ; refusée si close. */
export const reglerPointSeance =
  (deps: DepsEcriture) =>
  async (entree: EntreeReglerPointSeance): Promise<Result<Instance, ErreurCommande>> => {
    const acces = autoriser(deps, 'reglerPointSeance', entree.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (entree.dureeMin !== undefined && (!Number.isInteger(entree.dureeMin) || entree.dureeMin < 1 || entree.dureeMin > 1440)) return err(validation('dureeMin', 'valeur_invalide'))
    if (entree.ordre !== undefined && (!Number.isInteger(entree.ordre) || entree.ordre < 1)) return err(validation('ordre', 'valeur_invalide'))
    return enEcriture(async () => {
      const revue = await charger(deps.depot, entree.revue, 'instance')
      if (!revue.ok) return revue
      if (!objetVisible(revue.valeur, extensionsActives(deps))) return err({ code: 'objet_introuvable', id: revue.valeur.id })
      if (revue.valeur.statut === 'close') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      if (entree.ordre !== undefined && revue.valeur.statut === 'tenue') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      type Inscrite = { adr: Decision; lien: Extract<Lien, { type: 'inscrit_a' }> }
      const inscrites: Inscrite[] = []
      for (const d of await deps.depot.lister('decision')) {
        if (d.type !== 'decision') continue
        const lien = d.liens.find((l): l is Extract<Lien, { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.cible === entree.revue)
        if (lien !== undefined) inscrites.push({ adr: d, lien })
      }
      const cible = inscrites.find((i) => i.adr.id === entree.decision)
      if (cible === undefined) return err({ code: 'objet_introuvable', id: entree.decision })
      inscrites.sort((a, b) => (a.lien.ordre ?? 9999) - (b.lien.ordre ?? 9999) || a.adr.id.localeCompare(b.adr.id))
      let ordres = new Map(inscrites.map((i, k) => [i.adr.id, k + 1] as const))
      if (entree.ordre !== undefined) {
        const rang = inscrites.filter((i) => i.adr.id !== entree.decision)
        rang.splice(Math.min(entree.ordre, inscrites.length) - 1, 0, cible)
        ordres = new Map(rang.map((i, k) => [i.adr.id, k + 1] as const))
      }
      const aEcrire: Objet[] = []
      for (const i of inscrites) {
        const ordre = ordres.get(i.adr.id) ?? null
        const duree = i.adr.id === entree.decision && entree.dureeMin !== undefined ? entree.dureeMin : i.lien.dureeMin
        if (ordre === i.lien.ordre && duree === i.lien.dureeMin) continue
        const p = await preparer(deps, { ...i.adr, liens: i.adr.liens.map((l) => (l === i.lien ? { ...i.lien, ordre, dureeMin: duree } : l)) }, auteur)
        if (!p.ok) return p
        aEcrire.push(p.valeur)
      }
      for (const o of aEcrire) {
        const e = await ecrireObjet(deps, o, auteur)
        if (!e.ok) return e
      }
      return ok(revue.valeur)
    })
  }
