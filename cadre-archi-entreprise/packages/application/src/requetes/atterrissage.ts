import { etaler, PropositionEtaler, SituationAtterrissage, Trimestre, trimestreDeDate, situationAtterrissage, type Initiative, type MontantsInitiative } from '@cadre/domaine'
import { z } from 'zod'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'

// Lecture de l'atterrissage d'une initiative (UX-E36, LLD § 4.6) : tout est calculé ici, le front n'additionne rien.

export const RaisonGesteAtterrissage = z.enum(['role', 'initiative_close', 'sans_trimestre'])
export const GesteAtterrissage = z.strictObject({ permis: z.boolean(), raison: RaisonGesteAtterrissage.nullable() })
export type GesteAtterrissage = z.infer<typeof GesteAtterrissage>

export const LectureAtterrissage = SituationAtterrissage.extend({
  dernierReleve: z.strictObject({ trimestre: Trimestre, euros: z.number(), le: z.string(), par: z.string() }).nullable(),
  /** Proposition « Étaler » sur la durée prévue ; nulle sans écart. Une autre durée se demande par `etalerJusqua`. */
  etaler: PropositionEtaler.nullable(),
  /** Trimestre courant du serveur (le dernier relevable). */
  trimestreCourant: Trimestre,
  gestes: z.strictObject({ relever: GesteAtterrissage, moduler: GesteAtterrissage }),
})
export type LectureAtterrissage = z.infer<typeof LectureAtterrissage>

const FINALS = ['cloturee', 'abandonnee']

const geste = (i: Initiative, u: Utilisateur, action: Action, debut: Trimestre | null): GesteAtterrissage => {
  if (!PERMISSIONS[action].some((r) => u.roles.includes(r))) return { permis: false, raison: 'role' }
  const surLesSiennes = u.roles.includes('architecte') || u.roles.includes('decideur') || roleSurObjet(i, u)
  if (!surLesSiennes) return { permis: false, raison: 'role' }
  if (FINALS.includes(i.statut)) return { permis: false, raison: 'initiative_close' }
  if (debut === null) return { permis: false, raison: 'sans_trimestre' }
  return { permis: true, raison: null }
}

export const lireAtterrissage = (i: Initiative, m: MontantsInitiative, u: Utilisateur, aujourdhui: string, etalerJusqua?: Trimestre): LectureAtterrissage => {
  const situation = situationAtterrissage(m.coutTotalAlloue, m.phasage, i.consomme, i.modulation)
  const dernier = [...i.consomme].sort((a, b) => (a.trimestre < b.trimestre ? 1 : -1))[0]
  const debut = i.demarrage ?? i.dateSouhaitee
  return {
    ...situation,
    dernierReleve: dernier === undefined ? null : { trimestre: dernier.trimestre, euros: dernier.euros, le: dernier.le, par: dernier.par },
    etaler: etaler(situation, etalerJusqua === undefined ? {} : { jusqua: etalerJusqua }),
    trimestreCourant: trimestreDeDate(aujourdhui),
    gestes: { relever: geste(i, u, 'releverConsomme', debut), moduler: geste(i, u, 'modulerTrimestres', debut) },
  }
}
