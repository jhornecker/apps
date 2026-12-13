// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { messages } from '~/i18n/messages'

const racine = fileURLToPath(new URL('../app/', import.meta.url))
const DOSSIERS = ['pages', 'components', 'composables', 'layouts', 'app.vue']

const fichiers = (chemin: string): string[] => {
  try {
    const stat = statSync(chemin)
    if (stat.isFile()) return /\.(vue|ts)$/.test(chemin) ? [chemin] : []
    return readdirSync(chemin).flatMap((nom) => fichiers(join(chemin, nom)))
  } catch {
    return []
  }
}

const existe = (cle: string): boolean => {
  let noeud: unknown = messages['fr']
  for (const morceau of cle.split('.')) {
    if (typeof noeud !== 'object' || noeud === null) return false
    noeud = (noeud as Record<string, unknown>)[morceau]
  }
  return typeof noeud === 'string'
}

describe('clés de traduction', () => {
  it('toute clé littérale t(…) du code existe dans locales/fr', () => {
    const manquantes: string[] = []
    for (const fichier of DOSSIERS.flatMap((d) => fichiers(join(racine, d)))) {
      const source = readFileSync(fichier, 'utf8')
      for (const [, cle] of source.matchAll(/\bt\(\s*'([a-z_][a-z0-9_.]*)'/g)) {
        if (cle !== undefined && !existe(cle)) manquantes.push(`${relative(racine, fichier)} : ${cle}`)
      }
    }
    expect(manquantes).toEqual([])
  })
})
