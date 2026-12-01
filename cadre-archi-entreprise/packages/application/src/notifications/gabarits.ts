import type { RegleAlerte } from '@cadre/domaine'

/** Une ligne de mail : un objet (ADR, revue, initiative) et la revue qui motive l'alerte. */
export type LigneMail = {
  readonly regle: RegleAlerte
  readonly id: string
  readonly titre: string
  readonly revue: string
  readonly dateRevue: string
  readonly jours: number
}

export type MailRendu = { readonly sujet: string; readonly texte: string }

type Libelles = {
  readonly bonjour: string
  readonly sujetAlertes: (n: number) => string
  readonly sujetResume: string
  readonly introAlertes: string
  readonly introResume: string
  readonly regle: Readonly<Record<RegleAlerte, (ligne: LigneMail) => string>>
  readonly pied: string
}

const jours = (n: number): string => {
  if (n === 0) return "aujourd'hui"
  if (n === 1) return 'demain'
  return `dans ${String(n)} jours`
}

/** Gabarits par langue ; seul `fr` au MVP. Ajouter une langue = ajouter une entrée ici. */
const LIBELLES: Readonly<Record<string, Libelles>> = {
  fr: {
    bonjour: 'Bonjour,',
    sujetAlertes: (n) => (n === 1 ? '[Cadre] 1 alerte' : `[Cadre] ${String(n)} alertes`),
    sujetResume: '[Cadre] Résumé de la semaine',
    introAlertes: 'Cadre vous signale :',
    introResume: 'Voici ce qui demande votre attention cette semaine :',
    regle: {
      adr_avant_revue: (l) => `ADR attendu avant la revue ${l.revue} (${l.dateRevue}, ${jours(l.jours)})`,
      revue_proche: (l) => `Instance ${l.revue} : ${l.dateRevue} (${jours(l.jours)})`,
      dossier_incomplet: (l) => `Dossier encore incomplet pour la revue ${l.revue} (${l.dateRevue}, ${jours(l.jours)})`,
    },
    pied: "Vous recevez ce message car vous êtes destinataire d'alertes Cadre. Vous pouvez les couper dans Paramétrage › Notifications.",
  },
}

/** Langue supportée la plus proche : `fr` à défaut. */
export const langueMail = (langue: string): string => (langue in LIBELLES ? langue : 'fr')

/** Un titre saisi par un utilisateur ne doit ni couper une ligne, ni allonger le mail : espaces normalisés, 120 signes. */
export const titreSur = (titre: string): string => {
  const propre = titre.replaceAll(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').replaceAll(/\s+/g, ' ').trim()
  return propre.length > 120 ? `${propre.slice(0, 119)}…` : propre
}

const corps = (libelles: Libelles, intro: string, lignes: readonly LigneMail[], lienBase: string): string => {
  const parRegle = new Map<RegleAlerte, LigneMail[]>()
  for (const l of lignes) parRegle.set(l.regle, [...(parRegle.get(l.regle) ?? []), l])
  const blocs = [...parRegle.entries()].map(([regle, liste]) =>
    liste
      .map((l) => `- ${libelles.regle[regle](l)}\n  ${l.id} · ${titreSur(l.titre)}\n  ${lienBase}/fiches/${encodeURIComponent(l.id)}`)
      .join('\n'),
  )
  return [libelles.bonjour, '', intro, '', ...blocs, '', libelles.pied, ''].join('\n')
}

/** Mail d'alertes immédiates : titre et lien de chaque objet, rien d'autre. */
export const mailAlertes = (langue: string, lignes: readonly LigneMail[], lienBase: string): MailRendu => {
  const l = LIBELLES[langueMail(langue)] as Libelles
  return { sujet: l.sujetAlertes(lignes.length), texte: corps(l, l.introAlertes, lignes, lienBase) }
}

export const mailResume = (langue: string, lignes: readonly LigneMail[], lienBase: string): MailRendu => {
  const l = LIBELLES[langueMail(langue)] as Libelles
  return { sujet: l.sujetResume, texte: corps(l, l.introResume, lignes, lienBase) }
}
