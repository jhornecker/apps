import type { DateIso, DestinataireRole, RegleAlerte, ReglagesNotifications } from '@cadre/domaine'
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
    const base = { revue: revue.id as string, dateRevue: revue.date, jours }
    const cle = (regle: RegleAlerte, objet: string): string => `${regle}|${objet}|${revue.id}|${revue.date}`

    // ADR « requis avant » cette revue, ou déjà inscrits à son ordre du jour, et encore à trancher : un ADR décidé
    // ne justifie ni « revue proche » ni « dossier incomplet ».
    const adrsDeLaRevue = adrs.filter(
      (a) =>
        STATUTS_ADR_ATTENDU.has(a.statut) &&
        a.liens.some((l) => (l.type === 'decide_pour' && l.requisAvant === revue.id) || (l.type === 'inscrit_a' && l.cible === revue.id)),
    )
    /** Initiative visée par l'ADR : le lien `decide_pour` qui exige cette revue, à défaut le premier. */
    const initiativeDe = (a: (typeof adrs)[number]) => {
      const liens = a.liens.filter((l) => l.type === 'decide_pour')
      const lien = liens.find((l) => l.requisAvant === revue.id) ?? liens[0]
      return lien === undefined ? undefined : initiativeParId.get(lien.cible)
    }

    const r1 = reglages.adrAvantRevue
    if (r1.actif && jours <= r1.delaiJours) {
      for (const adr of adrsDeLaRevue) {
        if (!adr.liens.some((l) => l.type === 'decide_pour' && l.requisAvant === revue.id)) continue
        alertes.push({
          ...base,
          regle: 'adr_avant_revue',
          objet: adr.id,
          titre: adr.titre,
          cle: cle('adr_avant_revue', adr.id),
          destinataires: resoudre(r1.destinataires, {
            architecte: architectes,
            decideur: [adr.decideur],
            porteur: [initiativeDe(adr)?.porteur],
            membre: revue.membres,
          }),
        })
      }
    }

    const r2 = reglages.revueProche
    if (r2.actif && jours <= r2.delaiJours) {
      alertes.push({
        ...base,
        regle: 'revue_proche',
        objet: revue.id,
        titre: revue.titre,
        cle: cle('revue_proche', revue.id),
        destinataires: resoudre(r2.destinataires, {
          architecte: architectes,
          decideur: adrsDeLaRevue.map((a) => a.decideur),
          porteur: adrsDeLaRevue.map((a) => initiativeDe(a)?.porteur),
          membre: revue.membres,
        }),
      })
    }

    const r3 = reglages.dossierIncomplet
    if (r3.actif && jours <= r3.delaiJours) {
      const vus = new Set<string>()
      for (const adr of adrsDeLaRevue) {
        const ini = initiativeDe(adr)
        if (ini === undefined || vus.has(ini.id) || STATUTS_INITIATIVE_FERMES.has(ini.statut) || ini.completude >= r3.seuil) continue
        vus.add(ini.id)
        alertes.push({
          ...base,
          regle: 'dossier_incomplet',
          objet: ini.id,
          titre: ini.titre,
          cle: cle('dossier_incomplet', ini.id),
          destinataires: resoudre(r3.destinataires, {
            architecte: architectes,
            decideur: [adr.decideur],
            porteur: [ini.porteur],
            membre: revue.membres,
          }),
        })
      }
    }
  }
  return alertes
}
