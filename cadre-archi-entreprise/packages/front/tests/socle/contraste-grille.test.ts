// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/** Contraste des en-têtes de portefeuille de la grille (UX-E04-L6, RG-CON-01 et 02) : lu dans les quatre feuilles de thème, calcul WCAG 2.1. */
const racine = fileURLToPath(new URL('../..', import.meta.url))
const THEMES = ['clair', 'ardoise', 'sombre', 'chaud'] as const
const lire = (theme: string): Map<string, string> => {
  const css = readFileSync(join(racine, 'assets/themes', `${theme}.css`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const bloc = /:root(?:\[data-theme='[a-z]+'\])?\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
  return new Map([...bloc.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1] ?? '', (m[2] ?? '').trim()]))
}
const luminance = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0)
}
const rapport = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

describe.each(THEMES)('en-tête de portefeuille, thème %s', (theme) => {
  const v = lire(theme)
  const val = (nom: string): string => v.get(nom) ?? ''
  it('les six variables sont des couleurs hexadécimales', () => {
    for (const n of ['fond', 'texte', 'discret', 'ko', 'ok', 'bordure']) expect(val(`--grille-entete-${n}`)).toMatch(/^#[0-9a-f]{6}$/i)
  })
  it('RG-CON-01 : le fond se distingue de la surface et du reliquat (au moins 1,2:1)', () => {
    expect(rapport(val('--grille-entete-fond'), val('--surface'))).toBeGreaterThanOrEqual(1.2)
    expect(rapport(val('--grille-entete-fond'), val('--grille-reliquat'))).toBeGreaterThanOrEqual(1.2)
  })
  it.each(['texte', 'discret', 'ko', 'ok'])('RG-CON-02 : %s lisible sur le fond (au moins 4,5:1)', (n) => {
    expect(rapport(val(`--grille-entete-${n}`), val('--grille-entete-fond'))).toBeGreaterThanOrEqual(4.5)
  })
})

/** En-tête sur deux lignes de l'étape Arbitrer (UX-E04-F17, RV4) : une teinte par groupe, texte foncé sur fond clair (ou l'inverse), lisible partout. */
describe.each(THEMES)('en-tête à deux lignes de l\'étape Arbitrer, thème %s', (theme) => {
  const v = lire(theme)
  const val = (nom: string): string => v.get(nom) ?? ''
  it.each(['id', 'id-fort', 'plan', 'plan-fort', 'budget', 'budget-fort'])('RV4 : le texte est lisible sur la teinte %s (au moins 4,5:1)', (n) => {
    expect(val(`--grille-groupe-${n}`)).toMatch(/^#[0-9a-f]{6}$/i)
    expect(rapport(val('--grille-groupe-texte'), val(`--grille-groupe-${n}`))).toBeGreaterThanOrEqual(4.5)
  })
})

/** Texte « écart » de l'infobulle de trimestre (UX-E04-L6, RG-ACC-02) : teinte rouge, lisible sur le fond de l'infobulle (`--surface`) dans chaque thème. */
describe.each(THEMES)('texte écart de l\'infobulle, thème %s', (theme) => {
  const v = lire(theme)
  const ecart = v.get('--texte-ecart') ?? ''
  it('est une couleur hexadécimale à dominante rouge', () => {
    expect(ecart).toMatch(/^#[0-9a-f]{6}$/i)
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(ecart.slice(i, i + 2), 16))
    expect(r).toBeGreaterThan((g ?? 0) + 40)
    expect(r).toBeGreaterThan((b ?? 0) + 40)
  })
  it('RG-ACC-02 : au moins 4,5:1 sur la surface', () => {
    expect(rapport(ecart, v.get('--surface') ?? '')).toBeGreaterThanOrEqual(4.5)
  })
})
