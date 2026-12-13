// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// RG-MEN-02 (UX-E12-L3, L4) : Priorisation, Planification, Scénarios et Capacité n'ont plus de page ; leurs anciennes adresses sont
// supprimées sans redirection. Aucun lien interne ne doit y mener, et aucun identifiant du classement ne doit subsister.
const racine = fileURLToPath(new URL('../../app/', import.meta.url))
const fichiers = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const c = join(d, n)
  return statSync(c).isDirectory() ? fichiers(c) : /\.(vue|ts|json)$/.test(n) ? [c] : []
})
const sources = ['pages', 'components', 'composables', 'utils', 'locales'].flatMap((d) => fichiers(join(racine, d)))

describe('anciennes adresses supprimées', () => {
  it('aucune page ni redirection pour /priorisation, /planification, /scenarios, /capacite', () => {
    for (const p of ['priorisation', 'planification', 'scenarios', 'capacite']) {
      expect(existsSync(join(racine, 'pages', `${p}.vue`)), p).toBe(false)
      expect(existsSync(join(racine, 'pages', p)), p).toBe(false)
    }
  })
  it('aucun lien interne vers une ancienne adresse', () => {
    const lien = /['"`]\/(priorisation|planification|scenarios|capacite)(?![a-z-])/
    expect(sources.filter((f) => lien.test(readFileSync(f, 'utf8'))).map((f) => f.slice(racine.length))).toEqual([])
  })
  it('plus de trace du classement (identifiants listés au LLD UX-E12-L4)', () => {
    const traces = /\b(rangAvant|classementEnVigueur|proposer_classement|rediger_priorisation|priorisation_sans_effet|TableauClassement)\b/
    expect(sources.filter((f) => traces.test(readFileSync(f, 'utf8'))).map((f) => f.slice(racine.length))).toEqual([])
  })
})
