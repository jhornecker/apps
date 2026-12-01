import { agendaInstance, alertesDecision, dependancesDeclarees, err, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, TypeInstance, type AlerteDecision, type CodeParametre, type Decision, type DecisionId, type InstanceId, type Result } from '@cadre/domaine'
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
    const scenarios = await tousVisibles(deps, 'scenario')
    const initiatives = await tousVisibles(deps, 'initiative')
    const dependances = dependancesDeclarees(initiatives).map((d) => ({ source: d.source, cible: d.lien.cible as string }))
    // La décision de priorisation acceptée la plus récente de chaque portefeuille : seule elle doit être portée par les initiatives (L4-E05).
    const decisions = await tousVisibles(deps, 'decision')
    const dernieres = new Map<string, Decision>()
    for (const d of decisions) {
      if (d.typeDecision !== 'priorisation' || d.statut !== 'acceptee') continue
      const cle = d.portefeuille ?? ''
      const courante = dernieres.get(cle)
      if (courante === undefined || (d.dateDecision ?? '') > (courante.dateDecision ?? '') || ((d.dateDecision ?? '') === (courante.dateDecision ?? '') && d.id > courante.id)) dernieres.set(cle, d)
    }
    return ok({
      alertes: alertesDecision(objet, {
        seances, scenarios, initiatives, dependances, portefeuilles: etat.parametrage.portefeuilles.map((p) => p.code), aujourdhui: deps.horloge.aujourdhui(),
        priorites: initiatives.map((i) => ({ id: i.id, priorite: i.priorite, rang: i.rang })), dernieresPriorisations: new Set([...dernieres.values()].map((d) => d.id)),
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
    for (const d of decisions) for (const l of d.liens) if (l.type === 'inscrit_a') inscrites.set(l.cible, (inscrites.get(l.cible) ?? 0) + 1)
    const cles = new Map<string, { typeInstance: TypeInstance; portefeuille: CodeParametre | null }>()
    for (const s of toutes) cles.set(`${s.typeInstance}|${s.portefeuille ?? ''}`, { typeInstance: s.typeInstance, portefeuille: s.portefeuille })
    const agendas: AgendaInstance[] = []
    for (const [, cle] of [...cles.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const siennes = toutes.filter((s) => s.typeInstance === cle.typeInstance && s.portefeuille === cle.portefeuille)
      const triees = agendaInstance(siennes, { typeInstance: cle.typeInstance })
      const prochaine = triees.find((s) => s.statut === 'planifiee' && s.date >= aujourdhui)
      agendas.push({
        ...cle,
        seances: triees.map((s) => ({ id: s.id, titre: s.titre, date: s.date, statut: s.statut, dureeMin: s.dureeMin, decisions: inscrites.get(s.id) ?? 0 })),
        prochaine: prochaine?.id ?? null,
      })
    }
    return ok(agendas)
  }
