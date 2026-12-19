import { masquerTableau } from './tableau/texte.ts'
import type { Conversation, DateIso, FichierChat, MessageChat } from '@cadre/domaine'
import type { DonneeAssistant } from '../ports/assistant.ts'
import type { MessageModele } from '../ports/conversation.ts'
import { delimiter } from '../securite/delimiter.ts'
import { resumeCorrespondances } from './correspondance.ts'
import { LIMITES_CHAT } from './limites.ts'

/**
 * Contexte d'un tour de modèle : blocs de données (contexte de l'application, fichiers déposés) puis historique converti,
 * le tout sous un budget de jetons. Fonctions pures, testées sans adaptateur.
 *
 * Stratégie (documentée dans `docs/epics/L3-E01.md`) : consigne et blocs fixes d'abord, fichiers ensuite (au plus la moitié du
 * budget), puis l'historique du plus récent au plus ancien ; les échanges anciens sont **omis** par échanges entiers (jamais
 * coupés au milieu d'un appel d'outil) avec une note ; les résultats d'outils des échanges antérieurs au dernier sont omis.
 */

export const estimerJetons = (caracteres: number): number => Math.ceil(caracteres / LIMITES_CHAT.caracteresParJeton)

const MARQUE_TRONQUE = '\n[… texte tronqué]'
const coupe = (s: string, max: number): string => (s.length > max ? `${s.slice(0, Math.max(0, max - MARQUE_TRONQUE.length))}${MARQUE_TRONQUE}` : s)

/**
 * Un fichier déposé : `[repere] texte` par passage, plafonné. Le contenu est une donnée non fiable, délimitée par l'appelant.
 * Un document texte (txt, md, docx…) qui contient un **tableau** (un grand collage déposé comme fichier) n'est jamais envoyé en clair (A9) : le modèle reçoit le texte sans
 * ses lignes de tableau, remplacées par un repère, et une phrase du code qui dit comment le lire. Le tableau se lit par l'outil, jamais par le modèle.
 */
export const texteFichier = (f: FichierChat, max: number): string => {
  const masque = masquerTableau(f.passages.map((p) => p.texte).join('\n\n'))
  if (masque === null) return coupe(f.passages.map((p) => `[${p.repere}] ${p.texte}`).join('\n\n'), max)
  return coupe(`[tableau lu par Cadre, non transmis à l'assistant : outil preparer_masse_source avec source { genre: "document", fichier: "${f.id}" }]\n${masque}`, max)
}

/** Message de résultat d'outil tel que le modèle le voit : dans un bloc de données délimité. */
export const resultatDelimite = (nom: string, contenu: string): string => delimiter([{ nom: `resultat_${nom}`, contenu }])

const OMIS = '[résultat ancien omis]'

/** Une masse en une ligne pour le modèle : des **comptes** seulement (jamais un identifiant, un titre ou une valeur de ligne) ; l'issue après le « oui » (le bilan). */
const resumeMasse = (m: NonNullable<Conversation['propositions'][number]['masse']>): string => {
  const c = m.comptes
  if (m.origine.genre === 'source') {
    // Des comptes seulement : jamais une ligne, un titre ni une valeur du tableau.
    const k = m.origine.source.comptes
    const fin = m.bilan === null ? '' : ` ; appliquées : ${String(m.bilan.appliquees)}, en conflit : ${String(m.bilan.conflits)}, en échec : ${String(m.bilan.echecs)}, non tentées : ${String(m.bilan.nonTentees)}`
    return `mise à jour depuis un tableau de ${String(k.lues)} lignes : ${String(k.sures)} sûres, ${String(k.problemes)} à décider, ${String(k.sansCorrespondance)} sans correspondance, ${String(k.nonModifiables)} non modifiables, ${String(k.inchangees)} inchangées${fin}`
  }
  const apercu = `mise à jour en masse de ${String(c.lignes)} lignes : ${String(c.modifiees)} modifiées, ${String(c.inchangees)} inchangées, ${String(c.refusees)} refusées`
  const b = m.bilan
  return b === null ? apercu : `${apercu} ; appliquées : ${String(b.appliquees)}, en conflit : ${String(b.conflits)}, en échec : ${String(b.echecs)}, non tentées : ${String(b.nonTentees)}`
}

/**
 * État d'une proposition en clair pour le modèle (5e passe Haiku, C8 : il disait « rien n'est enregistré » d'une carte déjà appliquée) :
 * « enregistrée par l'utilisateur » ne laisse aucun doute.
 */
const ETAT_PROPOSITION: Readonly<Record<Conversation['propositions'][number]['statut'], string>> = {
  en_attente: 'en attente du clic de l\'utilisateur, rien n\'est enregistré',
  en_cours: 'en cours d\'enregistrement',
  executee: 'ENREGISTRÉE par l\'utilisateur (déjà appliquée)',
  echec: 'échec à l\'enregistrement, rien n\'est écrit',
  annulee: 'refusée par l\'utilisateur, rien n\'est écrit',
  remplacee: 'remplacée par une proposition plus récente',
  expiree: 'expirée, rien n\'est écrit',
}

/** Une proposition en une ligne pour le modèle : identifiant, genre, cible et état. Jamais le jeton, jamais une valeur. */
const resumeProposition = (p: Conversation['propositions'][number]): string =>
  `${p.id} (${p.masse !== null ? resumeMasse(p.masse) : p.modification !== null ? `modification de ${p.modification.cible}` : p.collecte !== null ? 'collecte' : 'création'}, ${ETAT_PROPOSITION[p.statut]})`

type Echange = { messages: readonly MessageChat[] }

/** Découpe l'historique en échanges : chacun commence par un message de l'utilisateur. */
const echanges = (messages: readonly MessageChat[]): Echange[] => {
  const sortie: MessageChat[][] = []
  for (const m of messages) {
    if (m.role === 'utilisateur' || sortie.length === 0) sortie.push([m])
    else sortie.at(-1)?.push(m)
  }
  return sortie.map((messages) => ({ messages }))
}

const tailleMessage = (m: MessageChat): number => {
  if (m.role === 'utilisateur') return m.texte.length
  if (m.role === 'assistant') return m.texte.length + JSON.stringify(m.appels).length
  return m.resultats.reduce((n, r) => n + r.contenu.length + 40, 0)
}

const versModele = (m: MessageChat, resultatsOmis: boolean, budgetResultat?: Set<string>): MessageModele => {
  if (m.role === 'utilisateur') return { role: 'utilisateur', contenu: masquerTableau(m.texte) ?? m.texte }
  if (m.role === 'assistant') return { role: 'assistant', contenu: m.texte, appels: m.appels.map((a) => ({ id: a.id, nom: a.nom, entree: a.entree })) }
  return {
          role: 'outils',
          resultats: m.resultats.map((r) => ({
            appel: r.appel, nom: r.nom, erreur: r.erreur,
            contenu: resultatsOmis || budgetResultat?.has(r.appel) === true ? resultatDelimite(r.nom, OMIS) : resultatDelimite(r.nom, r.contenu),
          })),
        }
}

/** Les lectures de source de la conversation, une ligne chacune (identifiant, objet, source, nombres) ; jamais un extrait ni le texte de la source. */
export const resumeLectures = (c: Conversation): string | null =>
  c.lectures.length === 0
    ? null
    : `Lectures de source de cette conversation (le code les garde, ne les recopie pas) : ${c.lectures.slice(-8).map((l) =>
      `${l.id} (${l.objet}, ${l.genre === 'document' ? (l.fichier ?? 'document') : l.genre === 'texte_colle' ? `message ${String(l.message ?? 0)}` : 'qualification'}, ${String(l.retenues.length)} retenue(s), ${String(l.ecartees.length)} écartée(s))`).join(' ; ')}.`

export type ContexteModele = {
  readonly donnees: readonly DonneeAssistant[]
  readonly messages: readonly MessageModele[]
  /** Échanges anciens retranchés pour tenir dans le budget. */
  readonly omis: number
}

/** Les échanges les plus récents qui tiennent dans le budget ; le dernier (le message en cours) est toujours gardé. `utilise` : caractères comptés. */
const garderEchanges = (parEchange: readonly Echange[], fixe: number, budgetCaracteres: number): { readonly gardes: Echange[]; readonly utilise: number } => {
  let utilise = fixe
  const gardes: Echange[] = []
  for (let i = parEchange.length - 1; i >= 0; i--) {
    const e = parEchange[i]
    if (e === undefined) continue
    const taille = e.messages.reduce((n, m) => n + tailleMessage(m), 0)
    if (gardes.length > 0 && utilise + taille > budgetCaracteres) break
    gardes.unshift(e)
    utilise += taille
  }
  return { gardes, utilise }
}

/** Dans l'échange en cours, des résultats d'outils trop gros sont omis, du plus ancien au plus récent, jusqu'à tenir. */
const omettreResultats = (dernier: Echange | undefined, utiliseDepart: number, budgetCaracteres: number): Set<string> => {
  const omisDansDernier = new Set<string>()
  let utilise = utiliseDepart
  for (const m of dernier?.messages ?? []) {
    if (m.role !== 'outils') continue
    for (const r of m.resultats) {
      if (utilise <= budgetCaracteres) break
      utilise -= r.contenu.length
      omisDansDernier.add(r.appel)
    }
  }
  return omisDansDernier
}

/**
 * Construit le contexte du prochain tour. `texteContexte` est le bloc de contexte de l'application (date, rôle, types créables) :
 * du texte écrit par le code, pas une donnée utilisateur.
 */
export const construireContexte = (entree: {
  conversation: Conversation
  date: DateIso
  roles: readonly string[]
  outilsCaracteres: number
  limiteJetons?: number | undefined
  complement?: string | undefined
  /** Ce que l'utilisateur a sous les yeux (bloc `page`, UX-E13-F01) : lignes de valeurs revalidées, délimitées par l'adaptateur ; `null` : aucun. */
  page?: string | null | undefined
}): ContexteModele => {
  const budgetCaracteres = (entree.limiteJetons ?? LIMITES_CHAT.contexteJetons) * LIMITES_CHAT.caracteresParJeton
  const c = entree.conversation

  // Fichiers : au plus la moitié du budget, répartie entre eux, plafonnée par fichier.
  // § 22 : un fichier retiré n'est jamais montré au modèle (ni son nom ni son rang).
  const actifs = c.fichiers.filter((f) => f.retireLe === null)
  const parFichier = actifs.length === 0 ? 0 : Math.min(LIMITES_CHAT.fichierContexte, Math.floor((budgetCaracteres * LIMITES_CHAT.partFichiers) / actifs.length))
  const blocsFichiers: DonneeAssistant[] = actifs.map((f, i) => ({ nom: `fichier_${String(i + 1)}`, contenu: `${f.id} · ${f.nom}\n${texteFichier(f, parFichier)}` }))

  const correspondances = resumeCorrespondances(c, masquerTableau)
  const lectures = resumeLectures(c)
  const parEchange = echanges(c.messages)
  const blocPage: DonneeAssistant[] = entree.page === undefined || entree.page === null ? [] : [{ nom: 'page', contenu: entree.page }]
  const fixe = entree.outilsCaracteres + blocsFichiers.reduce((n, b) => n + b.contenu.length, 0) + 600 + (entree.complement?.length ?? 0) + c.propositions.length * 80 + (entree.page?.length ?? 0) + (correspondances?.length ?? 0) + (lectures?.length ?? 0)
  const { gardes, utilise: utiliseGardes } = garderEchanges(parEchange, fixe, budgetCaracteres)
  const omis = parEchange.length - gardes.length
  const omisDansDernier = omettreResultats(gardes.at(-1), utiliseGardes, budgetCaracteres)

  const messages: MessageModele[] = []
  gardes.forEach((e, i) => {
    const ancien = i < gardes.length - 1
    for (const m of e.messages) messages.push(versModele(m, ancien, i === gardes.length - 1 ? omisDansDernier : undefined))
  })

  const contexte = [
    `Date du jour : ${entree.date}.`,
    `Rôle(s) de l'utilisateur : ${entree.roles.join(', ')}.`,
    ...(omis > 0 ? [`${String(omis)} échange(s) plus anciens de la conversation ont été omis pour tenir dans le contexte : si besoin, demande à l'utilisateur de rappeler ce qui manque.`] : []),
    ...(c.propositions.length === 0 ? [] : [`Propositions de cette conversation (le code les gère ; tu ne confirmes jamais ; cet état prime sur tout ce que tu as dit avant : une proposition enregistrée ne doit plus être dite « en attente ») : ${c.propositions.slice(-8).map(resumeProposition).join(' ; ')}.`]),
    ...(correspondances === null ? [] : [correspondances]),
    ...(lectures === null ? [] : [lectures]),
    ...(entree.complement === undefined ? [] : [entree.complement]),
  ].join('\n')
  return { donnees: [{ nom: 'contexte', contenu: contexte }, ...blocPage, ...blocsFichiers], messages, omis }
}
