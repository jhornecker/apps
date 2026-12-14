// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/** Contraste des en-têtes de portefeuille de la grille (UX-E04-L6, RG-CON-01 et 02) : lu dans les quatre feuilles de thème, calcul WCAG 2.1. */
const racine = fileURLToPath(new URL('../../app/', import.meta.url))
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

/** Couleurs de texte de l'étape Arbitrer (UX-E04-F17) : base, atterrissage, dedans et dépassement lisibles sur la carte et sur les tuiles fortes du bandeau. */
describe.each(THEMES)('textes de l\'étape Arbitrer, thème %s', (theme) => {
  const v = lire(theme)
  const val = (nom: string): string => v.get(nom) ?? ''
  it.each(['base', 'atterrissage', 'dedans', 'depasse'])('--grille-%s lisible sur la surface et la surface douce (au moins 4,5:1)', (n) => {
    expect(val(`--grille-${n}`)).toMatch(/^#[0-9a-f]{6}$/i)
    for (const fond of ['--surface', '--surface-douce']) expect(rapport(val(`--grille-${n}`), val(fond)), fond).toBeGreaterThanOrEqual(4.5)
  })
  it('le trait « au-delà » se voit sur le fond « au-delà » (au moins 3:1, élément graphique)', () => {
    expect(rapport(val('--grille-au-dela-trait'), val('--grille-au-dela'))).toBeGreaterThanOrEqual(3)
  })
  it('le texte de la phrase d\'atterrissage est lisible sur ses deux fonds (au moins 4,5:1)', () => {
    for (const fond of ['--bandeau-depasse-fond', '--bandeau-dedans-fond']) expect(rapport(val('--texte'), val(fond)), fond).toBeGreaterThanOrEqual(4.5)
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

/** Hausse du reste à faire (UX-E04-F19, `--texte-attente`) : lisible sur la surface et la surface douce dans chaque thème (audit L11). */
describe.each(THEMES)('texte « attente » de la clôture, thème %s', (theme) => {
  const v = lire(theme)
  const val = (nom: string): string => v.get(nom) ?? ''
  it('au moins 4,5:1 sur la surface et la surface douce', () => {
    expect(val('--texte-attente')).toMatch(/^#[0-9a-f]{6}$/i)
    for (const fond of ['--surface', '--surface-douce']) expect(rapport(val('--texte-attente'), val(fond)), fond).toBeGreaterThanOrEqual(4.5)
  })
})

/** Bloc retenu de la frise (UX-E04-F18) : teinte du portefeuille en plein sous le voile du thème (`#rrggbbaa`), texte lisible dessus (au moins 4,5:1). */
describe.each(THEMES)('bloc retenu de la frise, thème %s', (theme) => {
  const v = lire(theme)
  const val = (nom: string): string => v.get(nom) ?? ''
  /** Composition du voile (alpha) sur la teinte, comme le navigateur la peint. */
  const sous = (voile: string, teinte: string): string => {
    const a = parseInt(voile.slice(7, 9), 16) / 255
    return `#${[1, 3, 5].map((i) => Math.round(parseInt(voile.slice(i, i + 2), 16) * a + parseInt(teinte.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, '0')).join('')}`
  }
  it.each([0, 1, 2, 3, 4, 5, 6])('portefeuille %i', (n) => {
    expect(val('--bloc-retenu-voile')).toMatch(/^#[0-9a-f]{8}$/i)
    expect(rapport(val('--bloc-retenu-texte'), sous(val('--bloc-retenu-voile'), val(`--portefeuille-${n}`)))).toBeGreaterThanOrEqual(4.5)
  })
})

/** Vue Coût × valeur (charte des visualisations) : les points aux couleurs de portefeuille se voient sur la surface et sur les deux bouts du dégradé de la matrice (au moins 3:1, élément graphique). */
describe.each(THEMES)('vue Coût × valeur, thème %s', (theme) => {
  const v = lire(theme)
  const val = (nom: string): string => v.get(nom) ?? ''
  it.each(['1', '2', '3', '4', '5', '6'])('--portefeuille-%s se voit sur la surface et sur le dégradé', (n) => {
    for (const fond of ['--surface', '--matrice-coin-debut', '--matrice-coin-vise']) expect(rapport(val(`--portefeuille-${n}`), val(fond)), fond).toBeGreaterThanOrEqual(3)
  })
  it('le dégradé se distingue de la surface et le filet est celui de la surface', () => {
    expect(val('--matrice-filet')).toBe(val('--surface'))
    expect(val('--matrice-coin-vise')).not.toBe(val('--matrice-coin-debut'))
  })
  it('niveau : trois bleus d’intensité croissante (du clair au foncé ; l’inverse sur fond sombre), distincts entre eux', () => {
    const l = ['1', '2', '3'].map((n) => luminance(val(`--niveau-${n}`)))
    const sens = theme === 'sombre' ? 1 : -1
    expect(Math.sign((l[1] ?? 0) - (l[0] ?? 0))).toBe(sens)
    expect(Math.sign((l[2] ?? 0) - (l[1] ?? 0))).toBe(sens)
  })
})

/** Ligne qui remplace une valeur déjà saisie (UX-E13-L3) : le texte et le texte discret restent lisibles sur le fond ; le trait se voit sur la surface (élément graphique). */
describe.each(THEMES)('ligne qui remplace une valeur, thème %s', (theme) => {
  const v = lire(theme)
  const val = (nom: string): string => v.get(nom) ?? ''
  it('le fond et le trait sont des couleurs hexadécimales', () => {
    for (const n of ['fond', 'trait']) expect(val(`--appui-remplace-${n}`)).toMatch(/^#[0-9a-f]{6}$/i)
  })
  it.each(['--texte', '--texte-secondaire'])('%s lisible sur le fond (au moins 4,5:1)', (n) => {
    expect(rapport(val(n), val('--appui-remplace-fond'))).toBeGreaterThanOrEqual(4.5)
  })
  it('le trait se voit sur le fond et sur la surface (au moins 3:1)', () => {
    expect(rapport(val('--appui-remplace-trait'), val('--appui-remplace-fond'))).toBeGreaterThanOrEqual(3)
    expect(rapport(val('--appui-remplace-trait'), val('--surface'))).toBeGreaterThanOrEqual(3)
  })
})

/** Texte rouge (écarts, dépassements, erreurs) : `--texte-ecart`, jamais `--statut-ecart` qui n'atteint pas 4,5:1 sur la surface douce ni en thème sombre (TECH-E02-F07). */
describe.each(THEMES)('texte rouge, thème %s', (theme) => {
  const v = lire(theme)
  const val = (nom: string): string => v.get(nom) ?? ''
  it('--texte-ecart lisible sur le fond, la surface et la surface douce (au moins 4,5:1)', () => {
    for (const fond of ['--fond', '--surface', '--surface-douce']) expect(rapport(val('--texte-ecart'), val(fond)), fond).toBeGreaterThanOrEqual(4.5)
  })
  it('le texte posé sur un aplat --statut-ecart est lisible (au moins 4,5:1)', () => {
    expect(rapport(val('--couleur-sur-statut') || '#ffffff', val('--statut-ecart') || lire('clair').get('--statut-ecart') || '')).toBeGreaterThanOrEqual(4.5)
  })
})

describe('aucun composant n\'écrit du texte en --statut-ecart', () => {
  it('la propriété color n\'utilise jamais --statut-ecart directement', async () => {
    const { globSync } = await import('node:fs')
    const fautifs = globSync(['components/**/*.vue', 'pages/**/*.vue', 'layouts/**/*.vue'], { cwd: racine })
      .filter((f) => /(^|[\s;{])color:\s*var\(--statut-ecart\)/m.test(readFileSync(join(racine, f), 'utf8')))
    expect(fautifs).toEqual([])
  })
})

/** Rouge du bandeau budget (UX-E04-F21, RG-VEN-06) : `--graphe-alerte` lisible sur la carte du bandeau, dans les quatre thèmes (au moins 4,5:1). */
describe.each(THEMES)('rouge du bandeau budget, thème %s', (theme) => {
  const v = lire(theme)
  it('le rouge de dépassement est lisible sur la surface', () => {
    expect(v.get('--graphe-alerte') ?? '').toMatch(/^#[0-9a-f]{6}$/i)
    expect(rapport(v.get('--graphe-alerte') ?? '', v.get('--surface') ?? '')).toBeGreaterThanOrEqual(4.5)
  })
})
