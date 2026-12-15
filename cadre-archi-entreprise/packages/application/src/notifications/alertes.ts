import { referencePersonneDesignee, type DateIso, type Decision, type DestinataireRole, type Initiative, type Instance, type RegleAlerte, type ReglagesNotifications } from '@cadre/domaine'
import { JOUR_MS, tous, tousVisibles, type DepsRequete } from '../requetes/commun.ts'

/** Une alerte : un objet, la revue qui la motive, et les identifiants (IdP) de ceux qui doivent la recevoir. */
export type Alerte = {
  readonly regle: RegleAlerte
  readonly objet: string
  readonly titre: string
  readonly revue: string
  readonly dateRevue: DateIso
  /** Jours restants avant la revue (0 : aujourd'hui). */
  readonly jours: number
  readonly destinataires: readonly string[]
  /** Identité de l'alerte pour le journal d'envoi : change si la revue est replanifiée. */
  readonly cle: string
}

const STATUTS_REVUE_A_VENIR: ReadonlySet<string> = new Set(['planifiee', 'ordre_du_jour_valide'])
const STATUTS_ADR_ATTENDU: ReadonlySet<string> = new Set(['brouillon', 'soumise'])
const STATUTS_INITIATIVE_FERMES: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])

const joursAvant = (jour: DateIso, date: DateIso): number => Math.round((Date.parse(date) - Date.parse(jour)) / JOUR_MS)

/** Résout des rôles en identifiants, sans doublon ni valeur vide. */
const resoudre = (
  roles: readonly DestinataireRole[],
  sources: Readonly<Record<DestinataireRole, readonly (string | null | undefined)[]>>,
): readonly string[] => [...new Set(roles.flatMap((r) => sources[r]).filter((id): id is string => typeof id === 'string' && id.trim() !== ''))]

/** Ce que les trois règles partagent pour une revue à venir. */
type ContexteRevue = {
  readonly revue: Instance
  readonly jours: number
  readonly architectes: readonly string[]
  /** ADR « requis avant » cette revue, ou déjà inscrits à son ordre du jour, et encore à trancher. */
  readonly adrsDeLaRevue: readonly Decision[]
  readonly initiativeDe: (a: Decision) => Initiative | undefined
  readonly cle: (regle: RegleAlerte, objet: string) => string
  readonly base: { revue: string; dateRevue: DateIso; jours: number }
}

const adrAvantRevue = (c: ContexteRevue, r: ReglagesNotifications['adrAvantRevue']): Alerte[] => {
  if (!r.actif || c.jours > r.delaiJours) return []
  const alertes: Alerte[] = []
  for (const adr of c.adrsDeLaRevue) {
    if (!adr.liens.some((l) => l.type === 'decide_pour' && l.requisAvant === c.revue.id)) continue
    alertes.push({
      ...c.base,
      regle: 'adr_avant_revue',
      objet: adr.id,
      titre: adr.titre,
      cle: c.cle('adr_avant_revue', adr.id),
      destinataires: resoudre(r.destinataires, {
        architecte: c.architectes,
        decideur: [referencePersonneDesignee(adr.decideur)],
        porteur: [referencePersonneDesignee(c.initiativeDe(adr)?.porteur)],
        membre: c.revue.membres.map((m) => referencePersonneDesignee(m)),
      }),
    })
  }
  return alertes
}

const revueProche = (c: ContexteRevue, r: ReglagesNotifications['revueProche']): Alerte[] => {
  if (!r.actif || c.jours > r.delaiJours) return []
  return [{
    ...c.base,
    regle: 'revue_proche',
    objet: c.revue.id,
    titre: c.revue.titre,
    cle: c.cle('revue_proche', c.revue.id),
    destinataires: resoudre(r.destinataires, {
      architecte: c.architectes,
      decideur: c.adrsDeLaRevue.map((a) => referencePersonneDesignee(a.decideur)),
      porteur: c.adrsDeLaRevue.map((a) => referencePersonneDesignee(c.initiativeDe(a)?.porteur)),
      membre: c.revue.membres.map((m) => referencePersonneDesignee(m)),
    }),
  }]
}

const dossierIncomplet = (c: ContexteRevue, r: ReglagesNotifications['dossierIncomplet']): Alerte[] => {
  if (!r.actif || c.jours > r.delaiJours) return []
  const alertes: Alerte[] = []
  const vus = new Set<string>()
  for (const adr of c.adrsDeLaRevue) {
    const ini = c.initiativeDe(adr)
    if (ini === undefined || vus.has(ini.id) || STATUTS_INITIATIVE_FERMES.has(ini.statut) || ini.completude >= r.seuil) continue
    vus.add(ini.id)
    alertes.push({
      ...c.base,
      regle: 'dossier_incomplet',
      objet: ini.id,
      titre: ini.titre,
      cle: c.cle('dossier_incomplet', ini.id),
      destinataires: resoudre(r.destinataires, {
        architecte: c.architectes,
        decideur: [referencePersonneDesignee(adr.decideur)],
        porteur: [referencePersonneDesignee(ini.porteur)],
        membre: c.revue.membres.map((m) => referencePersonneDesignee(m)),
      }),
    })
  }
  return alertes
}

/**
 * Alertes à émettre au `jour`, d'après les trois règles du MVP. Pure : lit l'index, n'écrit rien.
 * Seules les revues à venir (planifiée, ordre du jour validé) et dont la date n'est pas passée comptent.
 */
export const evaluerAlertes = async (
  deps: DepsRequete,
  reglages: ReglagesNotifications,
  jour: DateIso,
  architectes: readonly string[],
): Promise<readonly Alerte[]> => {
  const [revues, adrs, initiatives] = await Promise.all([tousVisibles(deps, 'instance'), tousVisibles(deps, 'decision'), tous(deps.index, 'initiative')])
  const initiativeParId = new Map(initiatives.map((i) => [i.id as string, i]))
  const alertes: Alerte[] = []

  for (const revue of revues) {
    if (!STATUTS_REVUE_A_VENIR.has(revue.statut)) continue
    const jours = joursAvant(jour, revue.date)
    if (jours < 0) continue
    // ADR « requis avant » cette revue, ou déjà inscrits à son ordre du jour, et encore à trancher : un ADR décidé
    // ne justifie ni « revue proche » ni « dossier incomplet ».
    const adrsDeLaRevue = adrs.filter(
      (a) =>
        STATUTS_ADR_ATTENDU.has(a.statut) &&
        a.liens.some((l) => (l.type === 'decide_pour' && l.requisAvant === revue.id) || (l.type === 'inscrit_a' && l.cible === revue.id)),
    )
    const c: ContexteRevue = {
      revue, jours, architectes, adrsDeLaRevue,
      // Initiative visée par l'ADR : le lien `decide_pour` qui exige cette revue, à défaut le premier.
      initiativeDe: (a) => {
        const liens = a.liens.filter((l) => l.type === 'decide_pour')
        const lien = liens.find((l) => l.requisAvant === revue.id) ?? liens[0]
        return lien === undefined ? undefined : initiativeParId.get(lien.cible)
      },
      cle: (regle, objet) => `${regle}|${objet}|${revue.id}|${revue.date}`,
      base: { revue: revue.id as string, dateRevue: revue.date, jours },
    }
    alertes.push(...adrAvantRevue(c, reglages.adrAvantRevue), ...revueProche(c, reglages.revueProche), ...dossierIncomplet(c, reglages.dossierIncomplet))
  }
  return alertes
}
