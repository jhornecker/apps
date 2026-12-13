import { mkdir, writeFile } from 'node:fs/promises'
import { catalogueDuCode } from '../src/catalogue-serveur.ts'
import { genererChemins, genererCheminsFront, genererDroits, genererOpenApi } from '../src/openapi.ts'

// Régénère `docs/api/openapi.json` et `docs/api/droits.md` du catalogue d'API (UX-E18-F03). Le test de non-dérive échoue tant que ces copies ne sont pas à jour.
const dossier = new URL('../../../docs/api/', import.meta.url)
const catalogue = await catalogueDuCode()
await mkdir(dossier, { recursive: true })
await writeFile(new URL('openapi.json', dossier), `${JSON.stringify(genererOpenApi(catalogue), null, 2)}\n`)
await writeFile(new URL('droits.md', dossier), genererDroits(catalogue))
const front = new URL('../../packages/front/app/api/genere/', dossier)
await mkdir(front, { recursive: true })
await writeFile(new URL('chemins-commandes.ts', front), genererCheminsFront(catalogue))
await writeFile(new URL('chemins.md', dossier), genererChemins(catalogue))
console.log(`catalogue : ${String(catalogue.length)} routes`)
