import { etatPorte, type AvisArchitecture, type DateIso, type DecisionId, type Initiative, type IssueRevue, type TypeRevue } from '@cadre/domaine'
import type { AttenduRevueVue, RevueVue } from '../requetes/revues-vue.ts'

/**
 * Ce que les dossiers et le deck de porte lisent d'une revue (UX-E21-R5) : la carte de la revue, calculée par `lireValidation` (`RevueVue`), mise sous la forme que
 * les faits de porte attendent. Une seule lecture, la même que l'écran : le dossier ne recalcule rien.
 */
export type CarteRevue = {
  readonly code: TypeRevue
  readonly revue: RevueVue['id']
  /** Libellé du paramétrage (« Lancement ») ; le titre « Porte B » vient des fichiers de langue. */
  readonly libelle: string
  readonly etat: string
  readonly issue: IssueRevue | null
  readonly prevue: DateIso | null
  readonly instance: string
  readonly attendus: readonly { readonly code: string; readonly statut: AttenduRevueVue['statut']; readonly calcule: boolean; readonly note: string | null }[]
  readonly score: RevueVue['score']
  /** Avis de la Design Authority rattaché à la revue ; `requis` : le paramétrage l'exige pour cette revue. */
  readonly avis: {
    readonly requis: boolean
    readonly decision: DecisionId | null
    readonly avis: AvisArchitecture | null
    readonly demande: { readonly id: DecisionId } | null
    readonly seance: DateIso | null
  }
}

const AVIS_PAR_ETAT: Readonly<Record<RevueVue['avisPrealable']['etat'], AvisArchitecture | null>> = {
  a_demander: null, demande: null, favorable: 'favorable', reserves: 'avec_reserves', defavorable: 'defavorable',
}

/** `libelle` : celui du paramétrage (« Lancement ») ; `exigeAvis` : porte B dont le paramétrage demande l'avis de la Design Authority. */
export const carteDeRevue = (ini: Initiative, revue: RevueVue, libelle: string, exigeAvis: boolean): CarteRevue => ({
  code: revue.type,
  revue: revue.id,
  libelle,
  etat: revue.type === 'intermediaire' ? revue.etat : etatPorte(ini, revue.type),
  issue: revue.issue,
  prevue: revue.seance?.date ?? null,
  instance: revue.instance,
  attendus: revue.attendus.map((a) => ({ code: a.code, statut: a.statut, calcule: a.auto, note: a.note })),
  score: revue.score,
  avis: {
    requis: exigeAvis,
    decision: revue.avisPrealable.decision,
    avis: AVIS_PAR_ETAT[revue.avisPrealable.etat],
    demande: revue.avisPrealable.etat === 'demande' && revue.avisPrealable.decision !== null ? { id: revue.avisPrealable.decision } : null,
    seance: revue.avisPrealable.seance?.date ?? null,
  },
})
