import {
  conformiteRenseignee, extraitPresent, finDeSupportApplication, noteArchitecture, noteArchitectureCascade, objetVisible, pointsATrancher, versionsUtilisees,
  type Application, type CitationNotation, type Evaluation, type Extension, type Initiative, type Instance, type Nc, type Objet, type Regle, type SourceProposition, type Technologie,
} from '@cadre/domaine'
import type { DonneeAssistant } from '../ports/assistant.ts'
import type { LecteurDocuments } from '../ports/documents.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { evaluationRetenueDe, technologiesDe } from '../requetes/notation.ts'
import { lireTranscription } from '../requetes/transcription.ts'
import { extensionsActives } from '../extensions.ts'
import type { DepsEcriture } from './commun.ts'

// Sources lues par l'assistant pour une application (UX-E10-F12, LLD N12-3, N12-4) : la fiche (faits injectés par le code), ses pièces
// jointes lisibles, les transcriptions qui la citent et les initiatives qui la touchent. Tout est donnée délimitée, bornée en taille.
// Sans l'extension Architecture, rien des NC ni des revues d'architecture n'est lu (audit M2).

export const MAX_SOURCES = 8
export const MAX_CARACTERES_SOURCES = 120_000
export const MAX_CARACTERES_SOURCE = 30_000
const FORMATS = /\.(pptx|docx|pdf|md)$/i

export type DepsSources = DepsEcriture & { documents?: StockageDocuments | undefined; lecteurDocuments?: LecteurDocuments | undefined }

/** Nom d'un bloc tel que le modèle le voit (le délimiteur remplace tout caractère non alphanumérique). */
export const nomBloc = (nom: string): string => nom.replaceAll(/\W/g, '_').slice(0, 80)

const borne = (texte: string, max: number): string => (texte.length <= max ? texte : `${texte.slice(0, max)}\n[… tronqué]`)

/** Passage d'une source (diapositive, segment de transcription) : où l'extrait cité se retrouve, et qui parle. */
export type PassageSource = { readonly repere: string | null; readonly locuteur: string | null; readonly texte: string }

/** Bloc `fiche` : faits du référentiel, écrits par le code (aucun texte libre d'un document). NC seulement avec l'extension Architecture. */
export const faitsApplication = (
  app: Application, technologies: readonly Technologie[], evaluation: Evaluation | null, ncs: readonly Nc[], aujourdhui: string, extensions: readonly Extension[],
  regles: readonly Pick<Regle, 'id' | 'famille'>[] = [],
): string => {
  const fin = finDeSupportApplication(app, technologies)
  const archi = noteArchitecture(app.architecture, evaluation)
  // UX-E19 : la conformité portée par l'application (cascade règles → familles → note globale) remplace l'ancien calcul quand elle est renseignée.
  const cascade = regles.length > 0 && conformiteRenseignee(app.conformite) ? noteArchitectureCascade(app.conformite, regles) : null
  const criteres = Object.entries(app.criteres).map(([c, v]) => `  ${c} : ${v === null ? 'non renseigné' : `${v.valeur} (${v.provenance})`}`)
  const avecNc = extensions.includes('architecture')
  const ecarts = evaluation === null ? [] : pointsATrancher(evaluation).ecarts.filter((v) => v.nc === null)
  return [
    `Application ${app.id} : ${app.titre}`,
    `Nature : ${app.nature} ; hébergement : ${app.hebergement} ; criticité : ${app.criticite} ; statut : ${app.statut}`,
    `Stack : ${app.stack.length === 0 ? 'non renseignée' : app.stack.join(', ')}`,
    'Technologies utilisées :',
    ...versionsUtilisees(app, technologies).map(({ technologie, version }) => `  ${technologie.titre} ${version.cycle}`),
    `Fin de support retenue : ${fin === null ? 'inconnue' : (fin.le ?? 'atteinte')} (au ${aujourdhui})`,
    'Critères actuels :',
    ...criteres,
    ...(cascade === null
      ? [`Note d'architecture : ${archi.note === null ? 'aucune' : `${String(archi.note)} (niveau ${archi.niveau ?? '?'})`}`, ...app.architecture.avisFamilles.map((a) => `  avis ${a.cible} : ${a.avis}`)]
      : [
          `Note d'architecture : ${cascade.note === null ? 'aucune' : `${String(cascade.note)} (${cascade.etat ?? '?'})`}`,
          ...cascade.familles.filter((f) => f.effectif !== null).map((f) => `  famille ${f.famille} : ${f.effectif ?? '?'} (${f.etat})`),
          `Verdicts par règle déjà posés : ${String(app.conformite.verdicts.length)}`,
        ]),
    `Évaluation validée : ${evaluation === null ? 'aucune' : `${evaluation.id}, ${String(evaluation.verdicts.length)} verdicts`}`,
    // RG-IAN-01 (audit m10) : les écarts relevés sans NC sont des « NC proposées » ; sans l'extension Architecture, de simples écarts.
    avecNc ? 'NC proposées (écarts sans NC) :' : 'Écarts relevés :',
    ...(ecarts.length === 0 ? ['  aucun'] : ecarts.map((v) => `  ${v.regle} (gravité ${v.gravite ?? '?'})${v.explication === null ? '' : ` : ${v.explication}`}`)),
    ...(avecNc ? ['Non-conformités ouvertes :', ...(ncs.length === 0 ? ['  aucune'] : ncs.map((n) => `  ${n.id} : ${n.titre} (gravité ${n.gravite})`))] : []),
  ].join('\n')
}

const echapper = (s: string): string => s.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Le texte cite l'application : son ID ou son titre, sur des limites de mots (audit m5). */
export const citeApplication = (texte: string, app: Pick<Application, 'id' | 'titre'>): boolean =>
  [app.id, app.titre].some((m) => m.trim() !== '' && new RegExp(`(?<![\\p{L}\\p{N}])${echapper(m.trim())}(?![\\p{L}\\p{N}])`, 'iu').test(texte))

export type SourcesLues = {
  donnees: DonneeAssistant[]
  /** Contenu de chaque bloc, pour vérifier les extraits. */
  textes: ReadonlyMap<string, string>
  /** Descripteur de chaque bloc, dans l'ordre (posé par le code). */
  sources: SourceProposition[]
  /** Passages des blocs qui en ont (documents, transcriptions). */
  passages: ReadonlyMap<string, readonly PassageSource[]>
}

/**
 * Vérifie une citation (RG-IAN-03) : son extrait doit se retrouver tel quel dans le bloc cité ; le repère et le locuteur sont alors ceux du
 * passage où il se trouve (posés par le code). `null` si l'extrait est introuvable.
 */
export const verifierCitation = (c: CitationNotation, lues: Pick<SourcesLues, 'textes' | 'passages'>): CitationNotation | null => {
  const nom = nomBloc(c.source)
  if (!extraitPresent(c.extrait, lues.textes.get(nom) ?? '')) return null
  const passage = (lues.passages.get(nom) ?? []).find((p) => extraitPresent(c.extrait, p.texte))
  return { ...c, source: nom, repere: passage?.repere ?? c.repere, locuteur: passage?.locuteur ?? null }
}

type Collecteur = {
  readonly blocs: DonneeAssistant[]
  readonly sources: SourceProposition[]
  readonly passages: Map<string, readonly PassageSource[]>
  plein(): boolean
  ajouter(source: Omit<SourceProposition, 'nom'> & { nom: string }, contenu: string, morceaux?: readonly PassageSource[]): void
}

/** Collecte bornée des blocs : 8 blocs au plus, 30 000 caractères par bloc, 120 000 en tout. */
const creerCollecteur = (blocs: DonneeAssistant[], sources: SourceProposition[]): Collecteur => {
  const passages = new Map<string, readonly PassageSource[]>()
  const plein = (): boolean => blocs.length >= MAX_SOURCES
  const ajouter: Collecteur['ajouter'] = (source, contenu, morceaux = []) => {
    const reste = MAX_CARACTERES_SOURCES - blocs.reduce((n, b) => n + b.contenu.length, 0)
    if (plein() || reste <= 200 || contenu.trim() === '') return
    const nom = nomBloc(source.nom)
    blocs.push({ nom, contenu: borne(contenu, Math.min(MAX_CARACTERES_SOURCE, reste)) })
    sources.push({ ...source, nom })
    if (morceaux.length > 0) passages.set(nom, morceaux)
  }
  return { blocs, sources, passages, plein, ajouter }
}

/** Pièces jointes de l'application, les plus récentes d'abord. */
const ajouterDocuments = async (deps: DepsSources, app: Application, col: Collecteur): Promise<void> => {
  if (deps.documents === undefined || deps.lecteurDocuments === undefined) return
  const pieces = app.piecesJointes.filter((p) => FORMATS.test(p.nom)).toSorted((a, b) => b.date.localeCompare(a.date))
  for (const [i, p] of pieces.entries()) {
    if (col.plein()) break
    const octets = await deps.documents.lire(p.chemin)
    if (octets === undefined) continue
    const lu = deps.lecteurDocuments.lire({ nom: p.nom, octets })
    if (!lu.ok) continue
    const morceaux = lu.valeur.passages.map((x) => ({ repere: x.repere, locuteur: null, texte: x.texte }))
    col.ajouter({ nom: `document_${String(i + 1)}`, nature: 'document', objet: app.id, titre: p.nom, date: p.date.slice(0, 10) as SourceProposition['date'] },
      `Document « ${p.nom} »\n${morceaux.map((x) => `[${x.repere}] ${x.texte}`).join('\n')}`, morceaux)
  }
}

/** Transcriptions des revues liées à l'application (revue qui traite une initiative qui la touche, ou texte qui la cite). */
const ajouterTranscriptions = async (
  deps: DepsSources, app: Application, col: Collecteur, revues: readonly Instance[], touchent: readonly Initiative[], extensions: ReturnType<typeof extensionsActives>,
): Promise<void> => {
  if (deps.documents === undefined) return
  const idsTouchent = new Set(touchent.map((i) => i.id as string))
  for (const revue of revues.filter((r) => objetVisible(r, extensions)).toSorted((a, b) => b.date.localeCompare(a.date))) {
    if (col.plein()) break
    const t = await lireTranscription({ documents: deps.documents }, revue)
    if (!t.ok || t.valeur === null) continue
    const morceaux = t.valeur.transcription.segments.map((x) => ({ repere: x.debut ?? null, locuteur: x.locuteur === '' ? null : x.locuteur, texte: x.texte }))
    const texte = morceaux.map((x) => `[${x.repere ?? '?'}] ${x.locuteur ?? '?'} : ${x.texte}`).join('\n')
    const liee = revue.liens.some((l) => l.type === 'traite' && idsTouchent.has(l.cible))
    if (liee || citeApplication(texte, app)) {
      col.ajouter({ nom: `transcription_${revue.id}`, nature: 'transcription', objet: revue.id, titre: revue.titre, date: revue.date }, `Transcription de ${revue.titre} (${revue.date})\n${texte}`, morceaux)
    }
  }
}

/**
 * Blocs fournis au modèle pour une application, dans l'ordre (LLD N12-3) et bornés : 8 au plus, 30 000 caractères par bloc, 120 000 en
 * tout ; la lecture s'arrête dès que les 8 blocs sont pris (audit m5).
 */
export const sourcesApplication = async (deps: DepsSources, app: Application, aujourdhui: string): Promise<SourcesLues> => {
  const lire = async (id: Objet['id']) => {
    const r = await deps.depot.lire(id)
    return r.ok ? r.valeur : undefined
  }
  const extensions = extensionsActives(deps)
  const [technologies, evaluations, regles, ncs, initiatives, revues] = await Promise.all([
    technologiesDe(app, lire), deps.depot.lister('evaluation'), deps.depot.lister('regle'), extensions.includes('architecture') ? deps.depot.lister('nc') : Promise.resolve([]),
    deps.depot.lister('initiative'), deps.depot.lister('instance'),
  ])
  const ouvertes = (ncs as Nc[]).filter((n) => n.statut === 'ouverte' && n.liens.some((l) => l.type === 'concerne' && l.cible === app.id))
  const col = creerCollecteur([{ nom: 'fiche', contenu: faitsApplication(app, technologies, evaluationRetenueDe(app, evaluations), ouvertes, aujourdhui, extensions, regles as Regle[]) }], [{ nom: 'fiche', nature: 'fiche', objet: app.id, titre: app.titre, date: null }])
  await ajouterDocuments(deps, app, col)
  // Transcriptions des revues qui citent l'application ou traitent une initiative qui la touche (revues d'architecture : avec l'extension).
  const touchent = (initiatives as Initiative[]).filter((i) => i.statut !== 'abandonnee' && [...i.liens, ...i.lots.flatMap((l) => l.liens)].some((l) => l.type === 'touche' && l.cible === app.id))
  await ajouterTranscriptions(deps, app, col, revues as Instance[], touchent, extensions)
  for (const i of touchent.toSorted((a, b) => b.modifieLe.localeCompare(a.modifieLe))) {
    if (col.plein()) break
    col.ajouter({ nom: `initiative_${i.id}`, nature: 'initiative', objet: i.id, titre: i.titre, date: null }, `Initiative ${i.id} : ${i.titre} (${i.statut})\n${i.corps}`)
  }
  const { blocs, sources, passages } = col
  return { donnees: blocs, textes: new Map(blocs.map((b) => [b.nom, b.contenu])), sources, passages }
}
