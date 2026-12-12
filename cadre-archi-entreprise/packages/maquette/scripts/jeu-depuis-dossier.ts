// Écrit un jeu de maquette (`{ objets, portefeuilles }`) depuis une arborescence seeds : usage tsx scripts/jeu-depuis-dossier.ts <dossier> <fichier.json>
import { readFile, writeFile } from 'node:fs/promises'
import { ParametragePortefeuilles, TYPES_OBJET, type Objet } from '@cadre/domaine'
import { DepotFichiers, versCamelCase } from '../../adaptateurs/fichiers/src/index.ts'
import { parse } from 'yaml'

const [, , racine, sortie] = process.argv
if (racine === undefined || sortie === undefined) throw new Error('usage : jeu-depuis-dossier.ts <dossier> <fichier.json>')
const depot = new DepotFichiers(racine, { maintenant: () => '2026-12-10T10:00:00.000Z', aujourdhui: () => '2026-12-10' })
const objets: Objet[] = []
for (const type of TYPES_OBJET) objets.push(...(await depot.lister(type)))
const portefeuilles = ParametragePortefeuilles.parse(versCamelCase(parse(await readFile(`${racine}/parametrage/portefeuilles.yaml`, 'utf8'))))
await writeFile(sortie, `${JSON.stringify({ objets, portefeuilles })}\n`)
console.info(`${String(objets.length)} objets écrits`)
