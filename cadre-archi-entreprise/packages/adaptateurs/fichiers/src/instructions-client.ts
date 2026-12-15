import { readFile, stat } from 'node:fs/promises'
import { sousRacine } from './chemins.ts'

const NOM = 'assistant.md'
const TAILLE_MAX = 16 * 1024

/**
 * `parametrage/assistant.md` : instructions de l'assistant propres au client (vocabulaire, synonymes). Texte libre, lu une fois au démarrage
 * de l'API. Le chemin dérive de la racine, jamais d'une saisie. Absent, trop gros ou illisible : `undefined` (l'assistant fonctionne sans).
 * Le texte est une donnée de configuration : le prompt le place en dernier et lui interdit de contredire les règles de sécurité.
 */
export const lireInstructionsClient = async (racine: string): Promise<string | undefined> => {
  const chemin = sousRacine(racine, 'parametrage', NOM)
  if (chemin === null) return undefined
  try {
    if ((await stat(chemin)).size > TAILLE_MAX) return undefined
    return await readFile(chemin, 'utf8')
  } catch {
    return undefined
  }
}
