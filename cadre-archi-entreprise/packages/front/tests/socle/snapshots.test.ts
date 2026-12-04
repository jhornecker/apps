import { mount } from '@vue/test-utils'
import { computed } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EcartsBudget from '~/components/budget/EcartsBudget.vue'
import DifferentielArbitrage from '~/components/fiches/DifferentielArbitrage.vue'
import ClichesRoadmap from '~/components/scenarios/ClichesRoadmap.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { ACTIONS, CREATIONS, creationVisible } from '~/utils/actions'
import { anneeDeExercice, ecartK, flechePriorite, sensEcart, type Formateur } from '~/utils/budget'
import { LISTES } from '~/utils/listes'
import { messages } from '~/i18n/messages'
import { LIBELLES_PORTEFEUILLES } from './budget-fixtures'
import { ARBITRAGE, COMPARAISON } from './snapshots-fixtures'

const i18n = creerI18n()
const f: Formateur = { n: (v, fmt) => i18n.global.n(v, fmt), t: (c, p) => i18n.global.t(c, p ?? {}) }
const sansEspace = (s: string): string => s.replace(new RegExp('[\\u00a0\\u202f]', 'g'), ' ')
const texte = (w: { html: () => string }): string => sansEspace(w.html().replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;|&#8239;/g, ' ')).replace(/\s+/g, ' ').trim()
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c

describe('utils : écarts d\'une comparaison (présentation des valeurs du serveur)', () => {
  it('écart en K€ avec son signe, sans unité (elle est dans l\'en-tête)', () => {
    expect(ecartK(900_000, 950_000, f)).toBe('+50')
    expect(ecartK(600_000, 550_000, f)).toBe('−50')
    expect(sansEspace(ecartK(2_410_000, 2_064_000, f))).toBe('−346')
    expect(ecartK(1_000, 1_200, f)).toBe('0')
    expect(ecartK('p2', 'p1', f)).toBe('')
    expect(ecartK(null, 1_000, f)).toBe('')
  })
  it('sens et flèche de priorité', () => {
    expect(sensEcart(1, 2)).toBe('plus')
    expect(sensEcart(2, 1)).toBe('moins')
    expect(sensEcart(1, 1)).toBeUndefined()
    expect(sensEcart('p2', 'p1')).toBeUndefined()
    expect(flechePriorite('p2', 'p1', f)).toBe('↑')
    expect(flechePriorite('p1', 'p3', f)).toBe('↓')
    expect(flechePriorite('p1', 'p1', f)).toBe('')
    expect(flechePriorite(1, 2, f)).toBe('')
  })
  it('année d\'un exercice lue de son ID', () => {
    expect(anneeDeExercice('EXE-2027')).toBe(2027)
    expect(anneeDeExercice('INI-001')).toBeUndefined()
  })
})

describe('EcartsBudget (maquette 32) : enveloppes, initiatives, après la photo, total, en K€', () => {
  const monter = () => mount(EcartsBudget, { props: { comparaison: COMPARAISON, annee: 2027, avant: 'Snapshot', apres: 'Courant', libelle }, global: { plugins: [i18n] } })
  it('les lignes de la maquette, montants en K€ sans unité', () => {
    const lignes = monter().findAll('tbody tr').map((r) => texte(r))
    expect(lignes).toEqual([
      'Enveloppes',
      'Digital enveloppe 900 950 +50',
      'Data enveloppe 600 550 −50',
      'Initiatives',
      'INI-009 Facturation électronique build 2027 730 584 −146',
      'INI-021 Data platform coût total alloué 1 000 800 −200',
      'INI-014 Refonte CRM priorité P2 P1 ↑',
      'INI-031 Chatbot RH créée après la photo laissée en l\'état par une restauration',
      'Total build 2027 de la campagne 2 410 2 064 −346',
    ])
  })
  it('cellules étendues : sections sur les 5 colonnes, total libellé sur 2, « créée après la photo » sur 4 ; l\'ID et son libellé sur une ligne', () => {
    const w = monter()
    const lignes = w.findAll('tbody tr')
    expect(lignes[0]?.findAll('td')).toHaveLength(1)
    expect(lignes[0]?.get('td').attributes('colspan')).toBe('5')
    expect(lignes[7]?.findAll('td').map((c) => c.attributes('colspan'))).toEqual([undefined, '4'])
    const total = lignes[8]?.findAll('td')
    expect(total?.map((c) => c.attributes('colspan'))).toEqual(['2', undefined, undefined, undefined])
    expect(w.findAll('.ref.en-ligne')).toHaveLength(4)
  })
  it('aucune unité dans une cellule : jamais « k€k€ » ni « K€ » dans le corps', () => {
    const t = monter().find('tbody').text()
    expect(t).not.toMatch(/k€/i)
  })
  it('un écart à la hausse est vert, à la baisse rouge (classes, pas de couleur en dur)', () => {
    const e = monter().findAll('[data-testid="ecart"]')
    expect(e[0]?.classes()).toContain('ecart--plus')
    expect(e[1]?.classes()).toContain('ecart--moins')
  })
  it('les en-têtes des deux valeurs sont ceux de l\'appelant', () => {
    expect(monter().findAll('th').map((x) => x.text())).toEqual(['Objet', 'Champ', 'Snapshot', 'Courant', 'Écart'])
  })
  it('sans écart : le total seul', () => {
    const w = mount(EcartsBudget, {
      props: { comparaison: { ecarts: [], apresLaPhoto: [], sortiesDeLaCampagne: [], synthese: { enveloppesModifiees: 0, initiativesModifiees: 0, buildExerciceAvant: 1_000_000, buildExerciceApres: 1_000_000 } }, annee: 2027, avant: 'A', apres: 'B', libelle },
      global: { plugins: [i18n] },
    })
    expect(w.findAll('tbody tr')).toHaveLength(1)
    expect(texte(w.get('tbody tr'))).toBe('Total build 2027 de la campagne 1 000 1 000 0')
  })
})

describe('DifferentielArbitrage : fiche d\'une décision d\'arbitrage budgétaire', () => {
  beforeEach(() => {
    vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle }))
  })
  const monter = (arbitrage = ARBITRAGE) => mount(DifferentielArbitrage, { props: { arbitrage }, global: { plugins: [i18n], components: { Carte } } })
  it('snapshot acté, référence, synthèse et écarts', () => {
    const w = monter()
    expect(w.text()).toContain('CLI-2027-03')
    expect(w.text()).toContain('Différentiel depuis « CLI-2026-02 »')
    expect(w.get('[data-testid="enveloppes-modifiees"]').text()).toBe('2')
    expect(w.get('[data-testid="initiatives-modifiees"]').text()).toBe('7')
    expect(texte(w.get('[data-testid="build-arbitrage"]'))).toBe('2 454 k€ → 2 064 k€ −390 k€')
    expect(w.findAll('tbody tr').length).toBeGreaterThan(5)
  })
  it('« k€ » une seule fois par montant (pas de « k€k€ »)', () => {
    expect(monter().text()).not.toContain('k€k€')
  })
  it('premier arbitrage : aucune référence, aucun tableau', () => {
    const w = monter({ ...ARBITRAGE, depuis: null })
    expect(w.find('[data-testid="premier-arbitrage"]').exists()).toBe(true)
    expect(w.find('table').exists()).toBe(false)
  })
})

describe('ClichesRoadmap : pastilles officiel, auto, acté (extension Budget seulement)', () => {
  const CLICHES = [
    { id: 'CLI-2027-02', date: '2027-01-06', auteur: 'c.lemaire', motif: 'Auto', etat: 'tenable', horodatage: '2027-01-06T10:15:00.000Z', nature: 'avant_restauration', officiel: false, exercice: 'EXE-2027', acte: null },
    { id: 'CLI-2026-02', date: '2026-12-18', auteur: 'j.hornecker', motif: 'Comité', etat: 'tenable', horodatage: null, nature: 'manuel', officiel: false, exercice: 'EXE-2027', acte: { decision: 'DEC-214', titre: 'x' } },
    { id: 'CLI-2026-01', date: '2026-12-04', auteur: 'system', motif: 'Ouverture', etat: 'tenable', horodatage: null, nature: 'ouverture_exercice', officiel: true, exercice: 'EXE-2027', acte: null },
    { id: 'CLI-2025-01', date: '2025-06-01', auteur: 'a.durand', motif: 'Roadmap', etat: 'tenable', horodatage: null, nature: 'manuel', officiel: false, exercice: null, acte: null },
  ]
  const installer = (budget: boolean) => {
    vi.stubGlobal('useApi', () => ({ lire: async () => CLICHES, ecrire: async () => ({}) }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('useParametrage', () => ({ libelle }))
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => (budget ? ['architecture', 'budget'] : ['architecture'])), charger: async () => undefined, active: (e: string) => e === 'architecture' || (budget && e === 'budget') }))
  }
  const monter = async (budget: boolean) => {
    installer(budget)
    const w = mount(ClichesRoadmap, { props: { choix: {}, composition: '' }, global: { plugins: [i18n], components: { Carte } } })
    await new Promise((r) => setTimeout(r))
    return w
  }
  it('extension Budget active : officiel, auto, acté · DEC-214', async () => {
    const w = await monter(true)
    const ligne = (id: string) => w.findAll('tbody tr').find((r) => r.text().includes(id))
    expect(ligne('CLI-2026-01')?.text()).toContain('officiel')
    expect(ligne('CLI-2026-01')?.text()).toContain('auto')
    expect(ligne('CLI-2027-02')?.text()).toContain('auto')
    expect(ligne('CLI-2027-02')?.text()).not.toContain('officiel')
    expect(texte(ligne('CLI-2026-02') as never)).toContain('acté · DEC-214')
    expect(ligne('CLI-2025-01')?.find('[data-testid^="pastille"]').exists()).toBe(false)
  })
  it('extension Budget inactive : aucune pastille budget, aucune trace', async () => {
    const w = await monter(false)
    expect(w.findAll('[data-testid^="pastille"]')).toHaveLength(0)
    expect(w.text()).not.toContain('officiel')
    expect(w.text()).not.toContain('acté')
  })
})

describe('registre des décisions : arbitrage_budgetaire filtrable, absent de la création', () => {
  const filtre = () => LISTES['decisions']?.filtres.find((x) => x.cle === 'typeDecision')
  it('le filtre le propose, réservé à l\'extension Budget', () => {
    expect(filtre()).toMatchObject({ kind: 'code', espace: 'type_decision', reservees: ['adr'], reserveesBudget: ['arbitrage_budgetaire'] })
    const f = filtre()
    expect(f?.kind === 'code' ? f.options : []).toContain('arbitrage_budgetaire')
  })
  it('le libellé existe pour les colonnes, les choix et les formulaires', () => {
    const fr = messages['fr'] as Record<string, Record<string, Record<string, string>>>
    expect(fr['code']?.['type_decision']?.['arbitrage_budgetaire']).toBe('Arbitrage budgétaire')
    expect(fr['choix']?.['type_decision']?.['arbitrage_budgetaire']).toBe('Arbitrage budgétaire')
  })
  it('le formulaire de création ne le propose jamais : il naît de l\'acte d\'un snapshot', () => {
    const options = CREATIONS['decision']?.champs.find((c) => c.cle === 'typeDecision')?.options ?? []
    expect(options).not.toContain('arbitrage_budgetaire')
    const visible = creationVisible('decision', ['architecte'], ['architecture', 'budget'])
    expect(visible?.champs.find((c) => c.cle === 'typeDecision')?.options).not.toContain('arbitrage_budgetaire')
    for (const a of ACTIONS.decision) expect(JSON.stringify(a.constantes ?? {})).not.toContain('arbitrage_budgetaire')
  })
})
