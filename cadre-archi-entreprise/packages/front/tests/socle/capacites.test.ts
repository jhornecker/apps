import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import AlertesCapacites from '~/components/capacites/AlertesCapacites.vue'
import CarteCapacites from '~/components/capacites/CarteCapacites.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { messages } from '~/i18n/messages'
import Page from '~/pages/capacites.vue'
import { couleurCellule, LEGENDES, MODES, niveauGaps, type CarteApi } from '~/utils/capacites'

const CARTE: CarteApi = {
  total: 3,
  domaines: [
    {
      id: 'CAP-01', titre: 'Relation client',
      capacites: [
        { id: 'CAP-04', titre: 'Connaissance client', criticite: 'haute', nbApplications: 3, nbSousCapacites: 0, couverture: 'redondante', time: 'migrate', gapsOuverts: 0 },
        { id: 'CAP-06', titre: 'Espace libre-service', criticite: null, nbApplications: 0, nbSousCapacites: 0, couverture: 'sans_application', time: null, gapsOuverts: 2 },
      ],
    },
    {
      id: 'CAP-03', titre: 'Pilotage',
      capacites: [{ id: 'CAP-07', titre: 'Gestion Rentes', criticite: 'haute', nbApplications: 1, nbSousCapacites: 0, couverture: 'partielle', time: 'eliminate', gapsOuverts: 1 }],
    },
    { id: 'CAP-02', titre: 'Domaine vide', capacites: [] },
  ],
  alertes: {
    sansApplication: [{ id: 'CAP-06', titre: 'Espace libre-service', gapsSansInitiative: ['G-04'] }],
    redondances: [{ id: 'CAP-04', titre: 'Connaissance client', nbApplications: 3 }],
    criticiteARisque: [{ id: 'CAP-07', titre: 'Gestion Rentes', applications: [{ id: 'APP-007', titre: 'Contrats', time: 'eliminate' }] }],
  },
}
const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = () => ({ plugins: [creerI18n()], components: { Carte, Pill, IdLink, EtatVide }, stubs })

describe('couleurs de la carte', () => {
  it('par couverture : une couleur de statut par état', () => {
    const base = { time: null, gapsOuverts: 0 } as const
    expect(couleurCellule('couverture', { ...base, couverture: 'couverte' })).toBe('conforme')
    expect(couleurCellule('couverture', { ...base, couverture: 'partielle' })).toBe('attente')
    expect(couleurCellule('couverture', { ...base, couverture: 'sans_application' })).toBe('ecart')
    expect(couleurCellule('couverture', { ...base, couverture: 'redondante' })).toBe('derogation')
  })
  it('par classement TIME : le classement le plus sévère donne la couleur, l’absence de classement est neutre', () => {
    const base = { couverture: 'couverte', gapsOuverts: 0 } as const
    expect(couleurCellule('time', { ...base, time: 'eliminate' })).toBe('ecart')
    expect(couleurCellule('time', { ...base, time: 'migrate' })).toBe('attente')
    expect(couleurCellule('time', { ...base, time: 'invest' })).toBe('conforme')
    expect(couleurCellule('time', { ...base, time: null })).toBe('brouillon')
  })
  it('par gaps ouverts : 0, 1, 2 et plus', () => {
    expect([0, 1, 2, 5].map(niveauGaps)).toEqual(['aucun', 'un', 'plusieurs', 'plusieurs'])
    const base = { couverture: 'couverte', time: null } as const
    expect([0, 1, 2].map((n) => couleurCellule('gaps', { ...base, gapsOuverts: n }))).toEqual(['conforme', 'attente', 'ecart'])
  })
  it('chaque entrée de légende a son libellé', () => {
    const legende = (messages['fr'] as Record<string, Record<string, Record<string, Record<string, string>>>>)['capacites']?.['legende'] ?? {}
    const manquants: string[] = []
    for (const m of MODES) for (const l of LEGENDES[m]) if (!legende[m]?.[l.cle]) manquants.push(`${m}.${l.cle}`)
    expect(manquants).toEqual([])
  })
})

describe('CarteCapacites', () => {
  it('un cadre par domaine, une cellule-lien par capacité vers sa fiche, un message pour un domaine vide', () => {
    const w = mount(CarteCapacites, { props: { carte: CARTE, mode: 'couverture' }, global: global() })
    expect(w.findAll('section.domaine')).toHaveLength(3)
    const liens = w.findAll('a.cellule')
    expect(liens.map((l) => l.attributes('href'))).toEqual(['/fiches/CAP-04', '/fiches/CAP-06', '/fiches/CAP-07'])
    expect(w.text()).toContain('Aucune capacité dans ce domaine.')
  })
  it('colore par couverture, sans couleur en dur, et dit la mention (applis, nombre, classement du risque)', () => {
    const w = mount(CarteCapacites, { props: { carte: CARTE, mode: 'couverture' }, global: global() })
    const cellules = w.findAll('a.cellule')
    expect(cellules.map((c) => c.classes().find((x) => x.startsWith('cellule--')))).toEqual(['cellule--derogation', 'cellule--ecart', 'cellule--attente'])
    expect(cellules[0]?.text()).toContain('3 applis')
    expect(cellules[1]?.text()).toContain('0')
    expect(cellules[2]?.text()).toContain('1 · Éliminer')
    expect(w.html()).not.toMatch(/style=|#[0-9a-f]{3,6}\b/i)
  })
  it('change de couleur et de mention selon le mode', () => {
    const t = mount(CarteCapacites, { props: { carte: CARTE, mode: 'time' }, global: global() })
    expect(t.findAll('a.cellule').map((c) => c.classes().find((x) => x.startsWith('cellule--')))).toEqual(['cellule--attente', 'cellule--brouillon', 'cellule--ecart'])
    expect(t.findAll('a.cellule')[1]?.text()).toContain('sans classement')
    const g = mount(CarteCapacites, { props: { carte: CARTE, mode: 'gaps' }, global: global() })
    expect(g.findAll('a.cellule').map((c) => c.classes().find((x) => x.startsWith('cellule--')))).toEqual(['cellule--conforme', 'cellule--ecart', 'cellule--attente'])
    expect(g.findAll('a.cellule')[1]?.text()).toContain('2 gaps ouverts')
    expect(g.findAll('a.cellule')[2]?.text()).toContain('1 gap ouvert')
  })
  it('chaque cellule a un nom accessible qui dit son état (la couleur n’est pas seule)', () => {
    const w = mount(CarteCapacites, { props: { carte: CARTE, mode: 'couverture' }, global: global() })
    expect(w.findAll('a.cellule')[1]?.attributes('aria-label')).toBe('Espace libre-service : sans application')
  })
})

describe('AlertesCapacites', () => {
  it('affiche les trois alertes avec leurs compteurs et des liens d’ID', () => {
    const w = mount(AlertesCapacites, { props: { alertes: CARTE.alertes }, global: global() })
    const texte = w.text()
    expect(texte).toContain('Sans application')
    expect(texte).toContain('Redondances')
    expect(texte).toContain('Criticité à risque')
    expect(texte).toMatch(/Connaissance client\s*: 3 applications/)
    expect(texte).toContain('Gestion Rentes, critique, servie uniquement par')
    expect(texte).toContain('classée')
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(
      expect.arrayContaining(['/fiches/CAP-06', '/fiches/G-04', '/fiches/CAP-04', '/fiches/CAP-07', '/fiches/APP-007']),
    )
  })
  it('sans alerte, chaque carte le dit', () => {
    const w = mount(AlertesCapacites, { props: { alertes: { sansApplication: [], redondances: [], criticiteARisque: [] } }, global: global() })
    expect(w.text().match(/Aucune alerte\./g)).toHaveLength(3)
  })
})

describe('page Capacités métier', () => {
  beforeEach(() => {
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['lecteur'] }), aRole: () => false }))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = (lire: () => Promise<unknown>) => {
    vi.stubGlobal('useApi', () => ({ lire }))
    return mount(Page, {
      global: {
        ...global(),
        stubs: { ...stubs, Chargement: { template: '<div class="chargement" />' }, Erreur: { emits: ['reessayer'], template: '<button class="erreur" @click="$emit(\'reessayer\')" />' }, BoutonPlus: true, FormulaireCommande: true },
      },
    })
  }
  it('charge la carte, bascule le mode de coloration et met à jour la légende', async () => {
    const lire = vi.fn(async () => CARTE)
    const w = monter(lire)
    expect(w.find('.chargement').exists()).toBe(true)
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('carte-capacites')
    expect(w.text()).toContain('3 capacités')
    expect(w.text()).toContain('sans application')
    await w.findAll('button.mode')[1]?.trigger('click')
    expect(w.findAll('button.mode')[1]?.attributes('aria-pressed')).toBe('true')
    expect(w.find('ul.legende').text()).toContain('Éliminer')
    expect(w.find('a.cellule').classes()).toContain('cellule--attente')
  })
  it('état vide explicite quand aucune capacité n’existe', async () => {
    const w = monter(async () => ({ ...CARTE, total: 0, domaines: [], alertes: { sansApplication: [], redondances: [], criticiteARisque: [] } }))
    await flushPromises()
    expect(w.text()).toContain('Aucune capacité métier')
  })
  it('erreur de l’API : écran d’erreur, puis nouvel essai', async () => {
    const lire = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(CARTE)
    const w = monter(lire)
    await flushPromises()
    expect(w.find('.erreur').exists()).toBe(true)
    await w.find('.erreur').trigger('click')
    await flushPromises()
    expect(w.find('section.domaine').exists()).toBe(true)
  })
})
