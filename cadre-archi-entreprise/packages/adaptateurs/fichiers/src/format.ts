import { err, ok, Objet, origineDepuisRoadmaps, sansBudgetVide, sansCapaciteVide, validationDepuisStatut, type Result } from '@cadre/domaine'
import { parse, stringify } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'

const DELIMITEUR = '---\n'

/** Texte du fichier : en-tête YAML (clés snake_case, ordre du schéma) puis corps markdown. */
export const serialiser = (objet: Objet): string => {
  const { corps, ...entete } = Objet.parse(objet)
  // UX-E04-F10 : `reprise` n'existe que pour un exercice ouvert par passage ; nulle, elle n'est pas écrite.
  const sansRepriseNulle = entete.type === 'exercice' && entete.reprise === null ? Object.fromEntries(Object.entries(entete).filter(([k]) => k !== 'reprise')) : entete
  const yaml = stringify(versSnakeCase(sansBudgetVide(sansCapaciteVide(sansRepriseNulle))), { schema: 'core', lineWidth: 0 })
  return `${DELIMITEUR}${yaml}${DELIMITEUR}${corps}`
}

/**
 * Lecture tolérante des fichiers d'avant le lot 4 : l'ancien champ `roadmaps` d'une initiative est retiré et, si `origine` est absent,
 * sa première valeur valide devient l'origine. Le fichier n'est pas réécrit ici : la commande de migration le fait, journalisée.
 */
/** Statuts d'ADR du MVP → statuts de décision (ADR projet « ID, statuts et séances »). */
const STATUT_DECISION_DU_MVP: Readonly<Record<string, string>> = { propose: 'soumise', accepte: 'acceptee', refuse: 'rejetee', remplace: 'remplacee', deprecie: 'depreciee' }
const statutDecision = (v: unknown): unknown => (typeof v === 'string' ? (STATUT_DECISION_DU_MVP[v] ?? v) : v)

/**
 * Lecture tolérante des fichiers d'avant L4-E07 : un `type: adr` est une décision de type `adr` (statuts et trace migrés), un
 * `type: revue` est une instance de type `revue_architecture` (l'ancien champ `instance` devient `organe`). Les ID sont conservés.
 */
export const decisionOuInstanceDuMvp = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] === 'adr') {
    const trace = Array.isArray(entete['trace'])
      ? entete['trace'].map((e: unknown) => (e !== null && typeof e === 'object' ? { ...(e as Record<string, unknown>), de: statutDecision((e as Record<string, unknown>)['de']), vers: statutDecision((e as Record<string, unknown>)['vers']) } : e))
      : entete['trace']
    return { ...entete, type: 'decision', typeDecision: entete['typeDecision'] ?? 'adr', statut: statutDecision(entete['statut']), ...(trace === undefined ? {} : { trace }) }
  }
  if (entete['type'] === 'revue') {
    const { instance, ...reste } = entete
    return { ...reste, type: 'instance', typeInstance: reste['typeInstance'] ?? 'revue_architecture', organe: reste['organe'] ?? instance ?? null }
  }
  return entete
}

const tolerer = (entete: Record<string, unknown>): Record<string, unknown> => {
  const courant = decisionOuInstanceDuMvp(entete)
  if (courant !== entete) return courant
  if (entete['type'] !== 'initiative') return entete
  // L4-E10 : une initiative d'avant le cycle de validation en reçoit un d'après son étape d'instruction (la migration le journalise).
  const avecValidation = entete['validation'] === undefined && typeof entete['statut'] === 'string' ? { ...entete, validation: validationDepuisStatut(entete['statut']) } : entete
  if (!('roadmaps' in avecValidation)) return avecValidation
  const { roadmaps, ...reste } = avecValidation
  const origine = origineDepuisRoadmaps(roadmaps)
  return reste['origine'] === undefined && origine !== null ? { ...reste, origine } : reste
}

/** Lit un fichier : sépare l'en-tête et le corps, convertit la casse, valide par le schéma du domaine. */
export const analyser = (texte: string): Result<Objet, string> => {
  const normalise = texte.replaceAll('\r\n', '\n')
  if (!normalise.startsWith(DELIMITEUR)) return err('en-tête manquant')
  const fin = normalise.indexOf(`\n${DELIMITEUR}`, DELIMITEUR.length - 1)
  const finVide = normalise.startsWith(`${DELIMITEUR}${DELIMITEUR}`)
  if (fin === -1 && !finVide) return err('en-tête non fermé')
  const yaml = finVide ? '' : normalise.slice(DELIMITEUR.length, fin + 1)
  const corps = finVide ? normalise.slice(DELIMITEUR.length * 2) : normalise.slice(fin + 1 + DELIMITEUR.length)
  let entete: unknown
  try {
    entete = parse(yaml, { schema: 'core' })
  } catch (e) {
    return err(`YAML invalide : ${e instanceof Error ? e.message : String(e)}`)
  }
  if (entete === null || typeof entete !== 'object' || Array.isArray(entete)) return err('en-tête vide ou invalide')
  const r = Objet.safeParse({ ...tolerer(versCamelCase(entete) as Record<string, unknown>), corps })
  if (!r.success) {
    const p = r.error.issues[0]
    return err(`${p?.path.join('.') ?? ''} : ${p?.message ?? 'invalide'}`)
  }
  return ok(r.data)
}
