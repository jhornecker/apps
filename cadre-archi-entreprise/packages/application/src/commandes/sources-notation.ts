import { finDeSupportApplication, noteArchitecture, versionsUtilisees, type Application, type Evaluation, type Initiative, type Instance, type Nc, type Objet, type Technologie } from '@cadre/domaine'
import type { DonneeAssistant } from '../ports/assistant.ts'
import type { LecteurDocuments } from '../ports/documents.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { evaluationRetenueDe, technologiesDe } from '../requetes/notation.ts'
import { lireTranscription } from '../requetes/transcription.ts'
import type { DepsEcriture } from './commun.ts'

// Sources lues par l'assistant pour une application (UX-E10-F12, LLD N12-3, N12-4) : la fiche (faits injectés par le code), ses pièces
// jointes lisibles, les transcriptions qui la citent et les initiatives qui la touchent. Tout est donnée délimitée, bornée en taille.

export const MAX_SOURCES = 8
export const MAX_CARACTERES_SOURCES = 120_000
export const MAX_CARACTERES_SOURCE = 30_000
const FORMATS = /\.(pptx|docx|pdf|md)$/i

export type DepsSources = DepsEcriture & { documents?: StockageDocuments | undefined; lecteurDocuments?: LecteurDocuments | undefined }

/** Nom d'un bloc tel que le modèle le voit (le délimiteur remplace tout caractère non alphanumérique). */
export const nomBloc = (nom: string): string => nom.replaceAll(/\W/g, '_').slice(0, 80)

const borne = (texte: string, max: number): string => (texte.length <= max ? texte : `${texte.slice(0, max)}\n[… tronqué]`)

/** Bloc `fiche` : faits du référentiel, écrits par le code (aucun texte libre d'un document). */
export const faitsApplication = (app: Application, technologies: readonly Technologie[], evaluation: Evaluation | null, ncs: readonly Nc[], aujourdhui: string): string => {
  const fin = finDeSupportApplication(app, technologies)
  const archi = noteArchitecture(app.architecture, evaluation)
  const criteres = Object.entries(app.criteres).map(([c, v]) => `  ${c} : ${v === null ? 'non renseigné' : `${v.valeur} (${v.provenance})`}`)
  return [
    `Application ${app.id} : ${app.titre}`,
    `Nature : ${app.nature} ; hébergement : ${app.hebergement} ; criticité : ${app.criticite} ; statut : ${app.statut}`,
    `Stack : ${app.stack.length === 0 ? 'non renseignée' : app.stack.join(', ')}`,
    'Technologies utilisées :',
    ...versionsUtilisees(app, technologies).map(({ technologie, version }) => `  ${technologie.titre} ${version.cycle}`),
    `Fin de support retenue : ${fin === null ? 'inconnue' : (fin.le ?? 'atteinte')} (au ${aujourdhui})`,
    'Critères actuels :',
    ...criteres,
    `Note d'architecture : ${archi.note === null ? 'aucune' : `${String(archi.note)} (niveau ${archi.niveau ?? '?'})`}`,
    ...app.architecture.avisFamilles.map((a) => `  avis ${a.cible} : ${a.avis}`),
    `Évaluation validée : ${evaluation === null ? 'aucune' : `${evaluation.id}, ${String(evaluation.verdicts.length)} verdicts`}`,
    'Non-conformités ouvertes :',
    ...(ncs.length === 0 ? ['  aucune'] : ncs.map((n) => `  ${n.id} : ${n.titre} (gravité ${n.gravite})`)),
  ].join('\n')
}

const citeApplication = (texte: string, app: Application): boolean => texte.includes(app.id) || texte.toLowerCase().includes(app.titre.toLowerCase())

/**
 * Blocs fournis au modèle pour une application, dans l'ordre (LLD N12-3) et bornés : 8 au plus, 30 000 caractères par bloc, 120 000 en
 * tout. `noms` : les noms des blocs, tels que les citations doivent les reprendre ; `textes` : leur contenu, pour vérifier les extraits.
 */
export const sourcesApplication = async (deps: DepsSources, app: Application, aujourdhui: string): Promise<{ donnees: DonneeAssistant[]; textes: ReadonlyMap<string, string> }> => {
  const lire = async (id: Objet['id']) => {
    const r = await deps.depot.lire(id)
    return r.ok ? r.valeur : undefined
  }
  const [technologies, evaluations, ncs, initiatives, revues] = await Promise.all([
    technologiesDe(app, lire), deps.depot.lister('evaluation'), deps.depot.lister('nc'), deps.depot.lister('initiative'), deps.depot.lister('instance'),
  ])
  const ouvertes = (ncs as Nc[]).filter((n) => n.statut === 'ouverte' && n.liens.some((l) => l.type === 'concerne' && l.cible === app.id))
  const blocs: DonneeAssistant[] = [{ nom: 'fiche', contenu: faitsApplication(app, technologies, evaluationRetenueDe(app, evaluations), ouvertes, aujourdhui) }]
  const ajouter = (nom: string, contenu: string): void => {
    const reste = MAX_CARACTERES_SOURCES - blocs.reduce((n, b) => n + b.contenu.length, 0)
    if (blocs.length >= MAX_SOURCES || reste <= 200 || contenu.trim() === '') return
    blocs.push({ nom: nomBloc(nom), contenu: borne(contenu, Math.min(MAX_CARACTERES_SOURCE, reste)) })
  }
  // Pièces jointes de l'application, les plus récentes d'abord.
  if (deps.documents !== undefined && deps.lecteurDocuments !== undefined) {
    const pieces = app.piecesJointes.filter((p) => FORMATS.test(p.nom)).toSorted((a, b) => b.date.localeCompare(a.date))
    for (const [i, p] of pieces.entries()) {
      const octets = await deps.documents.lire(p.chemin)
      if (octets === undefined) continue
      const lu = deps.lecteurDocuments.lire({ nom: p.nom, octets })
      if (lu.ok) ajouter(`document_${String(i + 1)}`, `Document « ${p.nom} »\n${lu.valeur.passages.map((x) => `[${x.repere}] ${x.texte}`).join('\n')}`)
    }
  }
  // Transcriptions des revues qui citent l'application ou traitent une initiative qui la touche.
  const touchent = (initiatives as Initiative[]).filter((i) => i.statut !== 'abandonnee' && [...i.liens, ...i.lots.flatMap((l) => l.liens)].some((l) => l.type === 'touche' && l.cible === app.id))
  const idsTouchent = new Set(touchent.map((i) => i.id as string))
  if (deps.documents !== undefined) {
    for (const revue of (revues as Instance[]).toSorted((a, b) => b.date.localeCompare(a.date))) {
      const t = await lireTranscription({ documents: deps.documents }, revue)
      if (!t.ok || t.valeur === null) continue
      const texte = t.valeur.transcription.segments.map((s) => `[${s.debut ?? '?'}] ${s.locuteur === '' ? '?' : s.locuteur} : ${s.texte}`).join('\n')
      const liee = revue.liens.some((l) => l.type === 'traite' && idsTouchent.has(l.cible))
      if (liee || citeApplication(texte, app)) ajouter(`transcription_${revue.id}`, `Transcription de ${revue.titre} (${revue.date})\n${texte}`)
    }
  }
  for (const i of touchent.toSorted((a, b) => b.modifieLe.localeCompare(a.modifieLe))) ajouter(`initiative_${i.id}`, `Initiative ${i.id} : ${i.titre} (${i.statut})\n${i.corps}`)
  return { donnees: blocs, textes: new Map(blocs.map((b) => [b.nom, b.contenu])) }
}
