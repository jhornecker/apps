import type { Revue } from '@cadre/domaine'

type Libelles = {
  readonly mention: string
  readonly sujet: (instance: string, date: string) => string
  readonly corps: (instance: string, date: string, duree: number, lien: string, mention: string) => string
  readonly instance: Readonly<Record<Revue['instance'], string>>
}

const LIBELLES: Readonly<Record<string, Libelles>> = {
  fr: {
    mention: "Cette séance est enregistrée et transcrite ; la transcription sert à tenir à jour les décisions, les actions et le compte rendu. Prévenez l'organisateur si vous ne le souhaitez pas.",
    sujet: (instance, date) => `Invitation : ${instance} du ${date}`,
    corps: (instance, date, duree, lien, mention) =>
      `Bonjour,\n\nVous êtes invité(e) à la revue d'architecture « ${instance} » du ${date} (${String(duree)} minutes).\nOrdre du jour et dossiers : ${lien}\n\n${mention}\n`,
    instance: { design_authority: 'Design authority', comite_architecture: "Comité d'architecture", revue_technique: 'Revue technique' },
  },
}

const langueSure = (langue: string): string => (langue in LIBELLES ? langue : 'fr')
const libelles = (langue: string): Libelles => LIBELLES[langueSure(langue)] as Libelles

/** Mention d'information des participants : l'enregistrement et la transcription (conventions/securite.md). */
export const mentionEnregistrement = (langue: string): string => libelles(langue).mention

/** Texte d'invitation à une revue ; il mentionne **toujours** l'enregistrement. Le titre de la revue n'y entre pas (saisie libre). */
export const texteInvitation = (revue: Pick<Revue, 'id' | 'instance' | 'date' | 'dureeMin'>, lienBase: string, langue: string): { sujet: string; texte: string } => {
  const l = libelles(langue)
  const instance = l.instance[revue.instance]
  return {
    sujet: l.sujet(instance, revue.date),
    texte: l.corps(instance, revue.date, revue.dureeMin, `${lienBase}/fiches/${encodeURIComponent(revue.id)}`, l.mention),
  }
}
