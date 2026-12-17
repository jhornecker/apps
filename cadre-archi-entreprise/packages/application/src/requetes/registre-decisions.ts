import { agendaInstance, alertesDecision, echeancesInstances, ajouterJours, HORIZON_ECHEANCES_JOURS, err, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, TypeInstance, type AlerteDecision, type CodeParametre, type DateIso, type DecisionId, type InstanceId, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { validation } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

/** Alertes d'une décision (calculées à la lecture, jamais stockées, jamais bloquantes) : aucune séance prévue, portefeuille inconnu. */
export const lireAlertesDecision =
  (deps: DepsPortefeuilles) =>
  async (entree: { id: DecisionId }): Promise<Result<{ alertes: readonly AlerteDecision[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireAlertesDecision', entree.id)
    if (!acces.ok) return acces
    const objet = await deps.index.lire(entree.id)
    if (objet?.type !== 'decision') return err({ code: 'objet_introuvable', id: entree.id })
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const seances = await tousVisibles(deps, 'instance')
    const initiatives = await tousVisibles(deps, 'initiative')
    return ok({
      alertes: alertesDecision(objet, {
        seances, initiatives, portefeuilles: etat.parametrage.portefeuilles.map((p) => p.code), aujourdhui: deps.horloge.aujourdhui(),
      }),
    })
  }

export type SeanceAgenda = {
  readonly id: InstanceId
  readonly titre: string
  readonly date: string
  readonly statut: string
  readonly dureeMin: number
  /** Décisions inscrites à cette séance (lien `inscrit_a`). */
  readonly decisions: number
  /** Séance pleine : les durées prévues pour les points atteignent ou dépassent la durée de la séance (calculé par le serveur). */
  readonly pleine: boolean
}
export type AgendaInstance = {
  readonly typeInstance: TypeInstance
  readonly portefeuille: CodeParametre | null
  readonly seances: readonly SeanceAgenda[]
  /** Première séance planifiée, datée d'aujourd'hui ou plus tard ; `null` : aucune (état vide à l'écran). */
  readonly prochaine: InstanceId | null
}

/**
 * Agenda des instances : les séances regroupées par instance (type d'instance, portefeuille), triées par date, avec la prochaine.
 * Filtrable par type et portefeuille. Une extension inactive ne laisse aucune trace : la revue d'architecture n'y figure pas.
 */
export const lireAgenda =
  (deps: DepsPortefeuilles) =>
  async (entree: { typeInstance?: TypeInstance | undefined; portefeuille?: CodeParametre | undefined } = {}): Promise<Result<readonly AgendaInstance[], ErreurCommande>> => {
    const acces = autoriser(deps, 'lireAgenda')
    if (!acces.ok) return acces
    if (entree.typeInstance !== undefined && !TypeInstance.safeParse(entree.typeInstance).success) return err(validation('typeInstance', 'type_inconnu'))
    const aujourdhui = deps.horloge.aujourdhui()
    const toutes = (await tousVisibles(deps, 'instance')).filter(
      (s) => (entree.typeInstance === undefined || s.typeInstance === entree.typeInstance) && (entree.portefeuille === undefined || s.portefeuille === entree.portefeuille),
    )
    const decisions = await tousVisibles(deps, 'decision')
    const inscrites = new Map<string, number>()
    const minutes = new Map<string, number>()
    for (const d of decisions) for (const l of d.liens) if (l.type === 'inscrit_a') {
      inscrites.set(l.cible, (inscrites.get(l.cible) ?? 0) + 1)
      minutes.set(l.cible, (minutes.get(l.cible) ?? 0) + (l.dureeMin ?? 0))
    }
    const cles = new Map<string, { typeInstance: TypeInstance; portefeuille: CodeParametre | null }>()
    for (const s of toutes) cles.set(`${s.typeInstance}|${s.portefeuille ?? ''}`, { typeInstance: s.typeInstance, portefeuille: s.portefeuille })
    const agendas: AgendaInstance[] = []
    for (const [, cle] of [...cles.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const siennes = toutes.filter((s) => s.typeInstance === cle.typeInstance && s.portefeuille === cle.portefeuille)
      const triees = agendaInstance(siennes, { typeInstance: cle.typeInstance })
      const prochaine = triees.find((s) => s.statut === 'planifiee' && s.date >= aujourdhui)
      agendas.push({
        ...cle,
        seances: triees.map((s) => ({ id: s.id, titre: s.titre, date: s.date, statut: s.statut, dureeMin: s.dureeMin, decisions: inscrites.get(s.id) ?? 0, pleine: (minutes.get(s.id) ?? 0) >= s.dureeMin })),
        prochaine: prochaine?.id ?? null,
      })
    }
    return ok(agendas)
  }

export type EcheanceInstance = {
  readonly id: InstanceId
  readonly titre: string
  readonly date: string
  readonly statut: string
  readonly dureeMin: number
  readonly typeInstance: TypeInstance
  readonly portefeuille: CodeParametre | null
  /** Décisions inscrites à cette séance (lien `inscrit_a`), dans l'ordre de l'ordre du jour. */
  readonly decisions: readonly { readonly id: DecisionId; readonly titre: string; readonly statut: string }[]
  /** Séance pleine : les durées prévues pour les points atteignent ou dépassent la durée de la séance (calculé par le serveur). */
  readonly pleine: boolean
}
export type EcheancesInstances = {
  readonly aujourdhui: DateIso
  readonly jusquau: DateIso
  readonly horizonJours: number
  readonly seances: readonly EcheanceInstance[]
}

/**
 * Échéances des instances : les séances à tenir dans l'horizon (30 jours) qui suit aujourd'hui (jour du serveur), chacune avec les décisions qui y sont inscrites.
 * C'est le serveur qui borne la fenêtre : l'écran ne calcule ni date limite ni filtre. Une extension inactive ne laisse aucune trace (séances et décisions réservées).
 */
export const lireEcheancesInstances =
  (deps: DepsPortefeuilles) =>
  async (): Promise<Result<EcheancesInstances, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireEcheancesInstances')
    if (!acces.ok) return acces
    const aujourdhui = deps.horloge.aujourdhui()
    const seances = echeancesInstances(await tousVisibles(deps, 'instance'), aujourdhui, HORIZON_ECHEANCES_JOURS)
    // Une décision repassée en brouillon garde son lien `inscrit_a` mais ne figure plus à l'ordre du jour : seules les décisions inscriptibles (soumises, puis décidées) sont listées.
    const decisions = (await tousVisibles(deps, 'decision')).filter((d) => d.statut !== 'brouillon')
    return ok({
      aujourdhui,
      jusquau: ajouterJours(aujourdhui, HORIZON_ECHEANCES_JOURS),
      horizonJours: HORIZON_ECHEANCES_JOURS,
      seances: seances.map((s) => ({
        id: s.id, titre: s.titre, date: s.date, statut: s.statut, dureeMin: s.dureeMin, typeInstance: s.typeInstance, portefeuille: s.portefeuille,
        decisions: decisions
          .flatMap((d) => d.liens.flatMap((l) => (l.type === 'inscrit_a' && l.cible === s.id ? [{ d, ordre: l.ordre ?? Number.MAX_SAFE_INTEGER }] : [])))
          .toSorted((a, b) => a.ordre - b.ordre || Number(a.d.id > b.d.id) - Number(a.d.id < b.d.id))
          .map(({ d }) => ({ id: d.id, titre: d.titre, statut: d.statut })),
        pleine: decisions.reduce((n, d) => n + d.liens.reduce((m, l) => m + (l.type === 'inscrit_a' && l.cible === s.id ? (l.dureeMin ?? 0) : 0), 0), 0) >= s.dureeMin,
      })),
    })
  }
