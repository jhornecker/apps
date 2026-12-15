// Génère packages/application/src/chat/modele/libelles-codes.ts depuis les libellés de l'application (front/app/locales/fr/code.json et statut.json).
// Une seule source : l'assistant dit les mêmes mots que l'écran. Option --verifier : échoue si le fichier n'est pas à jour.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const racine = fileURLToPath(new URL('..', import.meta.url))
const lire = (f) => JSON.parse(readFileSync(`${racine}packages/front/app/locales/fr/${f}`, 'utf8'))
const code = lire('code.json')
const statut = lire('statut.json')

// Champs de sortie de l'assistant → famille de libellés de code.json.
const CHAMPS = {
  typeInstance: 'type_instance', typeDecision: 'type_decision', priorite: 'priorite', criticite: 'criticite', gravite: 'gravite', categorie: 'categorie',
  origine: 'origine', nature: 'nature', hebergement: 'hebergement', time: 'time', niveau: 'niveau', force: 'force', verification: 'verification', source: 'source',
  famille: 'famille', classement: 'classement',
}
const sortie = { champs: {}, statuts: statut }
for (const [champ, famille] of Object.entries(CHAMPS)) sortie.champs[champ] = code[famille]

const corps = `// GÉNÉRÉ par scripts/generer-libelles-codes.mjs : ne pas modifier à la main (pnpm exec node scripts/generer-libelles-codes.mjs).
// Source : packages/front/app/locales/fr/code.json et statut.json.

/** Libellés des codes, par champ de sortie (typeInstance, priorite…). */
export const LIBELLES_CHAMPS: Readonly<Record<string, Readonly<Record<string, string>>>> = ${JSON.stringify(sortie.champs, null, 2)}

/** Libellés des statuts, par type d'objet puis par code. */
export const LIBELLES_STATUTS: Readonly<Record<string, Readonly<Record<string, string>>>> = ${JSON.stringify(sortie.statuts, null, 2)}
`
const cible = `${racine}packages/application/src/chat/modele/libelles-codes.ts`
if (process.argv.includes('--verifier')) {
  if (readFileSync(cible, 'utf8') !== corps) { console.error('libelles-codes.ts n\'est pas à jour : relancer scripts/generer-libelles-codes.mjs'); process.exit(1) }
} else writeFileSync(cible, corps)
