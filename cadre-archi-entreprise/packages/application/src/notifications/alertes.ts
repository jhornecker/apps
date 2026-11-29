import type { DateIso, DestinataireRole, RegleAlerte, ReglagesNotifications } from '@cadre/domaine'
import { JOUR_MS, tous, type DepsRequete } from '../requetes/commun.ts'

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
const STATUTS_ADR_ATTENDU: ReadonlySet<string> = new Set(['brouillon', 'propose'])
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
  const [revues, adrs, initiatives] = await Promise.all([tous(deps.index, 'revue'), tous(deps.index, 'adr'), tous(deps.index, 'initiative')])
  const initiativeParId = new Map(initiatives.map((i) => [i.id as string, i]))
  const alertes: Alerte[] = []

  for (const revue of revues) {
    if (!STATUTS_REVUE_A_VENIR.has(revue.statut)) continue
    const jours = joursAvant(jour, revue.date)
    if (jours < 0) continue
    const base = { revue: revue.id as string, dateRevue: revue.date, jours }
    const cle = (regle: RegleAlerte, objet: string): string => `${regle}|${objet}|${revue.id}|${revue.date}`

    // ADR « requis avant » cette revue, ou déjà inscrits à son ordre du jour.
    const adrsDeLaRevue = adrs.filter((a) =>
      a.liens.some((l) => (l.type === 'decide_pour' && l.requisAvant === revue.id) || (l.type === 'inscrit_a' && l.cible === revue.id)),
    )

    const r1 = reglages.adrAvantRevue
    if (r1.actif && jours <= r1.delaiJours) {
      for (const adr of adrsDeLaRevue) {
        const lien = adr.liens.find((l) => l.type === 'decide_pour')
        if (lien?.type !== 'decide_pour' || lien.requisAvant !== revue.id || !STATUTS_ADR_ATTENDU.has(adr.statut)) continue
        alertes.push({
          ...base,
          regle: 'adr_avant_revue',
          objet: adr.id,
          titre: adr.titre,
          cle: cle('adr_avant_revue', adr.id),
          destinataires: resoudre(r1.destinataires, {
            architecte: architectes,
            decideur: [adr.decideur],
            porteur: [initiativeParId.get(lien.cible)?.porteur],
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
          porteur: adrsDeLaRevue.map((a) => {
            const lien = a.liens.find((l) => l.type === 'decide_pour')
            return lien?.type === 'decide_pour' ? initiativeParId.get(lien.cible)?.porteur : undefined
          }),
          membre: revue.membres,
        }),
      })
    }

    const r3 = reglages.dossierIncomplet
    if (r3.actif && jours <= r3.delaiJours) {
      const vus = new Set<string>()
      for (const adr of adrsDeLaRevue) {
        const lien = adr.liens.find((l) => l.type === 'decide_pour')
        const ini = lien?.type === 'decide_pour' ? initiativeParId.get(lien.cible) : undefined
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
