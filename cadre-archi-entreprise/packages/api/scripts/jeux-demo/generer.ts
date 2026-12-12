/**
 * Génère un jeu de démonstration fictif au format « seeds » (arborescence d'un référentiel Cadre).
 * Usage : `tsx scripts/jeux-demo/generer.ts <assurance|hopital> <dossier-de-sortie>`
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DOSSIER_PAR_TYPE, serialiser } from '@cadre/adaptateur-fichiers'
import { construire, type Spec } from './construire.ts'

const [, , nom, sortieArg] = process.argv
if (nom === undefined || sortieArg === undefined) throw new Error('usage : generer.ts <assurance|hopital> <sortie>')
const spec: Spec = (await import(`./jeu-${nom}.ts`)).default
const sortie = resolve(sortieArg)
const r = construire(spec)
rmSync(sortie, { recursive: true, force: true })
for (const o of r.objets) {
  const dossier = join(sortie, DOSSIER_PAR_TYPE[o.type])
  mkdirSync(dossier, { recursive: true })
  writeFileSync(join(dossier, `${o.id}.md`), serialiser(o), 'utf8')
}
mkdirSync(join(sortie, 'parametrage'), { recursive: true })
writeFileSync(join(sortie, 'parametrage', 'portefeuilles.yaml'), r.parametragePortefeuilles, 'utf8')
writeFileSync(join(sortie, 'parametrage', 'enjeux.yaml'), r.parametrageEnjeux, 'utf8')
const parType = Object.entries(Object.groupBy(r.objets, (o) => o.type)).map(([t, l]) => `${t} ${String(l?.length)}`)
console.info(`${String(r.objets.length)} objets écrits dans ${sortie} (${parType.join(', ')})`)
