import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BarresEmpilees, { type ColonneBarres } from '~/components/socle/BarresEmpilees.vue'
import { creerI18n } from '~/i18n/options'
import { traceEscalier } from '~/utils/barres-empilees'

const global = { plugins: [creerI18n()] }
const formater = (v: number): string => `${String(Math.round(v))} u`
const colonnes: ColonneBarres[] = [
  { cle: '2027-T1', libelle: 'T1', segments: [{ cle: 'a', libelle: 'A', valeur: 40, genre: 'teinte', teinte: 1 }, { cle: 'r', libelle: 'Reliquats', valeur: 10, genre: 'reliquat' }] },
  { cle: '2027-T2', libelle: 'T2', alerte: true, separateurApres: true, segments: [{ cle: 'a', libelle: 'A', valeur: 100, genre: 'teinte', teinte: 1 }, { cle: 'run', libelle: 'Run', valeur: -20, genre: 'run' }] },
  { cle: '2028-T1', libelle: 'T3', estompee: true, segments: [{ cle: 'a', libelle: 'A', valeur: 0, genre: 'teinte', teinte: 1 }] },
]
const monter = (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) =>
  mount(BarresEmpilees, { props: { colonnes, titre: 'Budget', formater, reperes: [{ cle: 'repere', libelle: 'Repère', valeur: 80, genre: 'repere' }], libelleSeparateur: 'Exercice suivant', ...props }, slots, global })

describe('BarresEmpilees (socle, F09)', () => {
  it('dessine un rectangle par segment non nul, sans aucun attribut style dans le SVG', () => {
    const w = monter()
    expect(w.findAll('svg rect.segment')).toHaveLength(4)
    expect(w.get('svg').html()).not.toMatch(/\sstyle=/)
    expect(w.findAll('svg rect.segment.teinte-1')).toHaveLength(2)
    expect(w.findAll('svg rect.segment.run')).toHaveLength(1)
  })

  it('reliquat hachuré par un motif SVG, valeur négative sous la ligne zéro', () => {
    const w = monter()
    const reliquat = w.get('rect.segment.reliquat')
    expect(reliquat.attributes('fill')).toMatch(/^url\(#/)
    const zero = Number(w.get('line.zero').attributes('y1'))
    const negatif = w.get('rect.segment.run')
    expect(Number(negatif.attributes('y'))).toBeCloseTo(zero, 5)
  })

  it('échelle = maximum des valeurs reçues : la colonne la plus haute, ou le repère s\'il la dépasse', () => {
    const haut = Number(monter().findAll('svg rect.segment.teinte-1')[1]?.attributes('height'))
    const avecRepere = monter({ reperes: [{ cle: 'repere', libelle: 'Repère', valeur: 400, genre: 'repere' }] })
    const reduit = Number(avecRepere.findAll('svg rect.segment.teinte-1')[1]?.attributes('height'))
    expect(reduit).toBeLessThan(haut)
  })

  it('repère, séparateur d\'exercice et colonne en alerte', () => {
    const w = monter()
    expect(w.find('line[data-repere="repere"]').exists()).toBe(true)
    expect(w.find('line.separateur').exists()).toBe(true)
    expect(w.text()).toContain('Exercice suivant')
    expect(w.get('[data-colonne="2027-T2"]').classes()).toContain('alerte')
    expect(w.get('[data-colonne="2028-T1"]').classes()).toContain('estompee')
  })

  it('chaque colonne se focalise et ouvre l\'infobulle au survol et au focus ; Échap la ferme', async () => {
    const w = monter({}, { infobulle: '<template #infobulle="{ colonne }">Détail {{ colonne.libelle }}</template>' })
    const c = w.get('[data-colonne="2027-T1"]')
    expect(c.attributes('tabindex')).toBe('0')
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    await c.trigger('mouseenter')
    expect(w.get('[role="tooltip"]').text()).toContain('Détail T1')
    await c.trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    await w.get('[data-colonne="2027-T2"]').trigger('focus')
    expect(w.get('[role="tooltip"]').text()).toContain('Détail T2')
  })

  it('la position de la bulle passe par une variable CSS posée par le CSSOM (CSP), jamais par un style du gabarit', async () => {
    const w = monter({}, { infobulle: '<template #infobulle="{ colonne }">Détail {{ colonne.libelle }}</template>' })
    await w.get('[data-colonne="2027-T2"]').trigger('mouseenter')
    const bulle = w.get('[role="tooltip"]').element as HTMLElement
    expect(bulle.style.getPropertyValue('--gauche')).toMatch(/^\d+(\.\d+)?%$/)
    expect(bulle.style.left).toBe('')
  })

  describe('détail en panneau (L6, R4)', () => {
    const panneau = { detail: 'panneau', libelleDetail: 'Détail du trimestre', texteVide: 'Rien à afficher' }
    const slot = { infobulle: '<template #infobulle="{ colonne }">Détail {{ colonne.libelle }}</template>' }
    it('région nommée aria-live, affichée sans interaction, sur le dernier trimestre de l\'exercice (les trimestres estompés sont ignorés)', () => {
      const w = monter(panneau, slot)
      const p = w.get('[data-testid="panneau-trimestre"]')
      expect(p.element.tagName).toBe('SECTION') // section nommée = région, sans rôle ARIA (Sonar Web:S6819)
      expect(p.attributes('aria-label')).toBe('Détail du trimestre')
      expect(p.attributes('aria-live')).toBe('polite')
      expect(p.text()).toBe('Détail T2')
      expect(w.get('[data-colonne="2027-T2"]').classes()).toContain('actif')
      expect(w.find('[role="tooltip"]').exists()).toBe(false)
    })
    it('suit le survol et le focus clavier, garde le dernier trimestre visé après la sortie ; Échap revient au défaut', async () => {
      const w = monter(panneau, slot)
      const p = (): string => w.get('[data-testid="panneau-trimestre"]').text()
      await w.get('[data-colonne="2027-T1"]').trigger('mouseenter')
      expect(p()).toBe('Détail T1')
      await w.get('[data-colonne="2027-T1"]').trigger('mouseleave')
      expect(p()).toBe('Détail T1')
      await w.get('[data-colonne="2028-T1"]').trigger('focus')
      expect(p()).toBe('Détail T3')
      await w.get('[data-colonne="2028-T1"]').trigger('keydown', { key: 'Escape' })
      expect(p()).toBe('Détail T2')
    })
    it('état vide sans colonne ; la bulle par défaut reste inchangée sans panneau', () => {
      const w = monter({ ...panneau, colonnes: [] }, slot)
      expect(w.get('[data-testid="panneau-trimestre"]').text()).toBe('Rien à afficher')
      expect(monter({}, slot).find('[data-testid="panneau-trimestre"]').exists()).toBe(false)
    })
  })

  it('tableau équivalent pour les lecteurs d\'écran : une ligne par colonne, totaux compris', () => {
    const w = monter()
    const lignes = w.findAll('.equivalent tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(lignes[0]).toEqual(['T1', '40 u', '10 u', '0 u', '50 u'])
    expect(lignes[1]?.at(-1)).toBe('80 u')
    expect(w.get('.equivalent caption').text()).toBe('Budget')
  })

  it('segment hachuré : rectangle teinté recouvert d\'un voile hachuré ; légende ; tableau équivalent regroupé par groupe', () => {
    const cols: ColonneBarres[] = [{ cle: 'q', libelle: 'T1', segments: [
      { cle: 'p-a', libelle: 'Socle', valeur: 40, genre: 'teinte', teinte: 1, groupe: 'a' },
      { cle: 'r-a', libelle: 'Socle reliquats', valeur: 10, genre: 'teinte', teinte: 1, hachure: true, groupe: 'a' },
      { cle: 'run', libelle: 'Run induit', valeur: 5, genre: 'run' },
    ] }]
    const w = monter({ colonnes: cols, reperes: [], legende: [{ cle: 'a', libelle: 'Socle', genre: 'teinte', teinte: 1 }, { cle: 'h', libelle: 'Reliquats (hachuré)', genre: 'hachure' }, { cle: 'run', libelle: 'Run induit', genre: 'run' }] })
    expect(w.findAll('svg rect.segment.teinte-1')).toHaveLength(2)
    expect(w.findAll('svg rect.voile')).toHaveLength(1)
    expect(w.get('[data-legende="a"] .pastille').classes()).toContain('teinte-1')
    expect(w.findAll('.legende li')).toHaveLength(3)
    const entetes = w.findAll('.equivalent thead th').map((t) => t.text())
    expect(entetes).toEqual(['Période', 'Socle', 'Run induit', 'Total'])
    expect(w.findAll('.equivalent tbody td').map((t) => t.text())).toEqual(['50 u', '5 u', '55 u'])
  })

  it('projetées (segment clair) : leur propre colonne dans le tableau équivalent, distincte des retenues du portefeuille', () => {
    const cols: ColonneBarres[] = [{ cle: 'q', libelle: 'T1', segments: [
      { cle: 'p-a', libelle: 'Socle', valeur: 40, genre: 'teinte', teinte: 1, groupe: 'a' },
      { cle: 'j-a', libelle: 'Socle (projetées)', valeur: 15, genre: 'teinte', teinte: 1, clair: true, groupe: 'a' },
    ] }]
    const w = monter({ colonnes: cols, reperes: [], legende: [] })
    expect(w.findAll('.equivalent thead th').map((t) => t.text())).toEqual(['Période', 'Socle', 'Socle (projetées)', 'Total'])
    expect(w.findAll('.equivalent tbody td').map((t) => t.text())).toEqual(['40 u', '15 u', '55 u'])
  })
})

describe('repère en escalier', () => {
  it('un palier par colonne connue, une marche entre deux paliers, rien sur une colonne sans valeur', () => {
    const y = (v: number): number => 100 - v * 10
    expect(traceEscalier([3, 8, null, 8], 0, 10, y)).toBe('M0 70L10 70L10 20L20 20M30 20L40 20')
    expect(traceEscalier([null, null], 0, 10, y)).toBe('')
  })
})
