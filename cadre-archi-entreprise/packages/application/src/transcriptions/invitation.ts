import type { Instance } from '@cadre/domaine'

type Libelles = {
  readonly mention: string
  readonly sujet: (instance: string, date: string) => string
  readonly corps: (instance: string, date: string, duree: number, lien: string, mention: string) => string
  /** Libellé de l'instance : l'organe d'une revue d'architecture quand il est connu, sinon le type d'instance. */
  readonly instance: Readonly<Record<NonNullable<Instance['organe']> | Instance['typeInstance'], string>>
}

const LIBELLES: Readonly<Record<string, Libelles>> = {
  fr: {
    mention: "Cette séance est enregistrée et transcrite ; la transcription sert à tenir à jour les décisions, les actions et le compte rendu. Prévenez l'organisateur si vous ne le souhaitez pas.",
    sujet: (instance, date) => `Invitation : ${instance} du ${date}`,
    corps: (instance, date, duree, lien, mention) =>
      `Bonjour,\n\nVous êtes invité(e) à la séance « ${instance} » du ${date} (${String(duree)} minutes).\nOrdre du jour et dossiers : ${lien}\n\n${mention}\n`,
    instance: {
      design_authority: 'Design authority', comite_architecture: "Comité d'architecture", revue_technique: 'Instance technique',
      comite_portefeuille: 'Comité de portefeuille', comite_dsi: 'Comité DSI', revue_architecture: "Revue d'architecture", comite_mep: 'Comité de mise en production', comite_investissement: "Comité d'investissement",
    },
  },
}

const langueSure = (langue: string): string => (langue in LIBELLES ? langue : 'fr')
const libelles = (langue: string): Libelles => LIBELLES[langueSure(langue)] as Libelles

/** Mention d'information des participants : l'enregistrement et la transcription (conventions/securite.md). */
export const mentionEnregistrement = (langue: string): string => libelles(langue).mention

/** Texte d'invitation à une revue ; il mentionne **toujours** l'enregistrement. Le titre de la revue n'y entre pas (saisie libre). */
export const texteInvitation = (revue: Pick<Instance, 'id' | 'organe' | 'typeInstance' | 'date' | 'dureeMin'>, lienBase: string, langue: string): { sujet: string; texte: string } => {
  const l = libelles(langue)
  const instance = l.instance[revue.organe ?? revue.typeInstance]
  return {
    sujet: l.sujet(instance, revue.date),
    texte: l.corps(instance, revue.date, revue.dureeMin, `${lienBase}/fiches/${encodeURIComponent(revue.id)}`, l.mention),
  }
}
