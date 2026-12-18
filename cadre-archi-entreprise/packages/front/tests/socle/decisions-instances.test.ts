import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, onMounted, ref, watch } from 'vue'
import AgendaInstances from '~/components/fiches/AgendaInstances.vue'
import AlertesDecision from '~/components/fiches/AlertesDecision.vue'
import BlocArbitrage from '~/components/fiches/BlocArbitrage.vue'
import BoutonProposerArbitrage from '~/components/fiches/BoutonProposerArbitrage.vue'
import AppMenu from '~/components/socle/AppMenu.vue'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { ACTIONS, actionsVisibles, creationVisible, CREATIONS } from '~/utils/actions'
import { libelleAgenda, type AgendaApi } from '~/utils/agenda'
import { LISTES } from '~/utils/listes'
import { messages } from '~/i18n/messages'
import { useExtensions as useExtensionsReel } from '~/composables/useExtensions'

const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink }, components: { Carte, Chargement, Erreur, EtatVide, IdLink, Pill } }
const fr = messages['fr'] as Record<string, Record<string, unknown>>

const AGENDA: AgendaApi[] = [
  {
    typeInstance: 'comite_portefeuille', portefeuille: 'digital', prochaine: 'INS-02',
    seances: [
      { id: 'INS-01', titre: 'Comité de novembre', date: '2026-11-10', statut: 'close', dureeMin: 60, decisions: 0, pleine: false },
      { id: 'INS-02', titre: 'Comité de décembre', date: '2026-12-10', statut: 'planifiee', dureeMin: 60, decisions: 2, pleine: false },
    ],
  },
  { typeInstance: 'comite_dsi', portefeuille: null, prochaine: null, seances: [{ id: 'INS-03', titre: 'Comité DSI', date: '2026-10-01', statut: 'close', dureeMin: 90, decisions: 1, pleine: false }] },
]

const stubsGlobaux = (lire: (chemin: string) => Promise<unknown>, parametrage: unknown = { portefeuilles: [{ code: 'digital', libelle: 'Digital', instanceLien: { id: 'INS-01', titre: 'Comité de référence' } }], origines: [], erreur: null, source: 'fichier' }) => {
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('onMounted', onMounted)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('useApi', () => ({ lire }))
  vi.stubGlobal('useFormat', () => ({ date: (d: string) => `le ${d}` }))
  vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => parametrage), charger: async () => undefined, libelle: (c: string) => (c === 'digital' ? 'Digital' : c) }))
}

describe('extension Architecture : actions, créations, filtres', () => {
  it('active : le type de décision ADR et la revue d\'architecture sont proposés à la création', () => {
    const decision = creationVisible('decision', ['architecte'], ['architecture'])
    expect(decision?.champs.find((c) => c.cle === 'typeDecision')?.options).toContain('adr')
    expect(creationVisible('instance', ['architecte'], ['architecture'])?.champs.find((c) => c.cle === 'typeInstance')?.options).toContain('revue_architecture')
  })
  it('inactive : ni ADR ni revue d\'architecture à la création ; les autres types restent', () => {
    const decision = creationVisible('decision', ['architecte'], [])
    expect(decision?.champs.find((c) => c.cle === 'typeDecision')?.options).toEqual(['arbitrage', 'porte', 'avis_architecture'])
    expect(creationVisible('instance', ['architecte'], [])?.champs.find((c) => c.cle === 'typeInstance')?.options).toEqual(['comite_dsi', 'comite_mep', 'comite_investissement'])
    // L'organe (Design Authority) n'a de sens que pour la Design Authority : sinon le champ n'est pas affiché.
    expect(creationVisible('instance', ['architecte'], [])?.champs.find((c) => c.cle === 'organe')?.visibleSi).toEqual({ cle: 'typeInstance', valeurs: ['revue_architecture'] })
    // La configuration d'origine n'est pas modifiée.
    expect(CREATIONS['decision']?.champs.find((c) => c.cle === 'typeDecision')?.options).toContain('adr')
  })
  it('une initiative ne propose plus de rédiger un ADR (UX-E20) : seule « Ouvrir une non-conformité » reste', () => {
    const ini = { id: 'INI-001', type: 'initiative' as const, titre: 't', statut: 'brouillon' }
    expect(actionsVisibles('initiative', ini, ['architecte'], ['architecture']).map((a) => a.cle)).toEqual(['ouvrir_nc'])
    expect(ACTIONS.initiative.filter((a) => a.extension === 'architecture')).toEqual([])
  })
  it('listes : filtres par type de décision et d\'instance, options traduites, réservées déclarées', () => {
    const f = LISTES['decisions']?.filtres.find((x) => x.cle === 'typeDecision')
    expect(f).toMatchObject({ kind: 'code', espace: 'type_decision', reservees: ['adr'] })
    const choix = fr['choix'] as Record<string, Record<string, string>>
    for (const o of f?.kind === 'code' ? f.options : []) expect(choix['type_decision']?.[o], o).toBeTruthy()
    const g = LISTES['instances']?.filtres.find((x) => x.cle === 'typeInstance')
    expect(g).toMatchObject({ kind: 'code', espace: 'type_instance', reservees: ['revue_architecture'] })
    for (const o of g?.kind === 'code' ? g.options : []) expect(choix['type_instance']?.[o], o).toBeTruthy()
  })
  it('les codes de type de décision et d\'instance ont un libellé de code (colonnes) et de choix (formulaires)', () => {
    const code = fr['code'] as Record<string, Record<string, string>>
    const choix = fr['choix'] as Record<string, Record<string, string>>
    for (const o of ['arbitrage', 'porte', 'avis_architecture', 'adr']) {
      expect(code['type_decision']?.[o], o).toBeTruthy()
      expect(choix['type_decision']?.[o], o).toBeTruthy()
    }
    for (const o of ['comite_portefeuille', 'comite_dsi', 'revue_architecture']) {
      expect(code['type_instance']?.[o], o).toBeTruthy()
      expect(choix['type_instance']?.[o], o).toBeTruthy()
    }
  })
})

describe('libellé d\'un agenda', () => {
  it('le type d\'instance, suivi du portefeuille quand il y en a un', () => {
    const type = (c: string) => ({ comite_portefeuille: 'Comité de portefeuille', comite_dsi: 'Comité DSI' })[c] ?? c
    expect(libelleAgenda(AGENDA[0] as AgendaApi, type, (c) => c.toUpperCase())).toBe('Comité de portefeuille · DIGITAL')
    expect(libelleAgenda(AGENDA[1] as AgendaApi, type, (c) => c.toUpperCase())).toBe('Comité DSI')
  })
})

describe('AgendaInstances', () => {
  beforeEach(() => stubsGlobaux(async () => AGENDA))
  afterEach(() => vi.unstubAllGlobals())
  it('une carte par instance : titre, prochaine séance (lien), séances avec leur statut et leurs décisions inscrites', async () => {
    const w = mount(AgendaInstances, { global })
    await flushPromises()
    const cartes = w.findAll('section.agenda')
    expect(cartes).toHaveLength(2)
    expect(cartes[0]?.find('h3').text()).toBe('Comité de portefeuille · Digital')
    expect(cartes[0]?.find('.prochaine').text()).toContain('INS-02')
    expect(cartes[0]?.find('.prochaine').text()).toContain('Séance le 10/12/2026')
    expect(cartes[0]?.find('.prochaine a').attributes('href')).toBe('/fiches/INS-02')
    expect(cartes[0]?.findAll('.seances li')).toHaveLength(2)
    expect(cartes[0]?.text()).toContain('2 décisions')
    expect(cartes[0]?.text()).toContain('Planifiée')
    expect(cartes[0]?.text()).toContain('Clôturée')
    expect(cartes[1]?.text()).toContain('1 décision')
  })
  it('sans séance à venir : le dit, sans erreur ; l\'instance du portefeuille est un lien vers l\'objet', async () => {
    const w = mount(AgendaInstances, { global })
    await flushPromises()
    const dsi = w.findAll('section.agenda')[1]
    expect(dsi?.find('.aucune').text()).toContain('Aucune séance à venir')
    expect(dsi?.find('.prochaine').exists()).toBe(false)
    const digital = w.findAll('section.agenda')[0]
    expect(digital?.find('.reference a').attributes('href')).toBe('/fiches/INS-01')
    expect(digital?.find('.reference').text()).toContain('Comité de référence')
    expect(dsi?.find('.reference').exists()).toBe(false)
  })
  it('aucun agenda : état vide explicite', async () => {
    vi.unstubAllGlobals()
    stubsGlobaux(async () => [])
    const w = mount(AgendaInstances, { global })
    await flushPromises()
    expect(w.text()).toContain('Aucune séance planifiée')
    expect(w.find('section.agenda').exists()).toBe(false)
  })
  it('lecture en échec : message d\'erreur, jamais de page cassée', async () => {
    vi.unstubAllGlobals()
    stubsGlobaux(async () => { throw new Error('x') })
    const w = mount(AgendaInstances, { global })
    await flushPromises()
    expect(w.find('section.agenda').exists()).toBe(false)
    expect(w.findComponent(Erreur).exists()).toBe(true)
  })
})

describe('AlertesDecision', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('une pastille par alerte, traduite, jamais bloquante', async () => {
    const lire = vi.fn(async () => ({ alertes: ['aucune_seance_prevue', 'portefeuille_inconnu'] }))
    stubsGlobaux(lire)
    const w = mount(AlertesDecision, { props: { id: 'DEC-012' }, global })
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('decisions/DEC-012/alertes')
    expect(w.findAll('li')).toHaveLength(2)
    expect(w.text()).toContain('Aucune séance à venir pour l\'instance de cette décision')
    expect(w.text()).toContain('n\'existe pas dans le paramétrage')
  })
  it('aucune alerte ou lecture en échec : rien à l\'écran', async () => {
    stubsGlobaux(async () => ({ alertes: [] }))
    const vide = mount(AlertesDecision, { props: { id: 'DEC-012' }, global })
    await flushPromises()
    expect(vide.find('ul').exists()).toBe(false)
    vi.unstubAllGlobals()
    stubsGlobaux(async () => { throw new Error('x') })
    const echec = mount(AlertesDecision, { props: { id: 'DEC-012' }, global })
    await flushPromises()
    expect(echec.find('ul').exists()).toBe(false)
  })
  it('les clés d\'alerte ont un libellé', () => {
    const alerte = (fr['instances']?.['alerte'] ?? {}) as Record<string, string>
    for (const a of ['aucune_seance_prevue', 'portefeuille_inconnu']) expect(alerte[a], a).toBeTruthy()
  })
})

describe('AppMenu : l\'extension Architecture', () => {
  const monter = (actives: string[]) => {
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('useRoute', () => ({ path: '/flash' }))
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => actives), chargees: computed(() => true), charger: async () => undefined }))
    return mount(AppMenu, { global })
  }
  afterEach(() => vi.unstubAllGlobals())
  it('active : Pilotage, Décisions & enjeux, Architecture puis Administration', () => {
    const w = monter(['architecture'])
    const titres = w.findAll('.titre-groupe').map((t) => t.text())
    expect(titres).toEqual(['Pilotage', 'Décisions & enjeux', 'Architecture', 'Administration'])
    const entrees = w.findAll('a.entree').map((a) => a.text())
    expect(entrees).toEqual(['Flash', 'Initiatives', 'Roadmap', 'Applications', 'Décisions', 'Instances', 'Enjeux', 'Écarts aux enjeux', 'Dépendances', 'Idées', 'Capacités métier', 'Données maîtres', 'Non-conformités', 'Règles', 'Technologies', 'Portefeuilles', 'Import et revue', 'Paramétrage'])
    w.unmount()
  })
  it('inactive : aucune entrée de l\'extension, le reste demeure', () => {
    const w = monter([])
    expect(w.findAll('.titre-groupe').map((t) => t.text())).toEqual(['Pilotage', 'Décisions & enjeux', 'Architecture', 'Administration'])
    const entrees = w.findAll('a.entree').map((a) => a.text())
    expect(entrees).toEqual(['Flash', 'Initiatives', 'Roadmap', 'Applications', 'Décisions', 'Instances', 'Dépendances', 'Idées', 'Technologies', 'Portefeuilles', 'Import et revue', 'Paramétrage'])
    expect(entrees).not.toContain('Écarts aux enjeux')
    w.unmount()
  })
})

describe('useExtensions', () => {
  afterEach(() => vi.unstubAllGlobals())
  const monter = (lire: () => Promise<unknown>) => {
    const etat = ref<readonly string[] | null>(null)
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('useState', () => etat)
    vi.stubGlobal('useApi', () => ({ lire }))
    return useExtensionsReel()
  }
  it('inconnues tant que la lecture n\'a pas abouti : aucune extension tenue pour active', async () => {
    const e = monter(async () => ({ actives: ['architecture'] }))
    expect(e.actives.value).toEqual([])
    expect(e.active('architecture')).toBe(false)
    await e.charger()
    expect(e.actives.value).toEqual(['architecture'])
    expect(e.active('architecture')).toBe(true)
  })
  it('lecture en échec : aucune extension active, jamais une page cassée ; lue une seule fois', async () => {
    const lire = vi.fn(async () => { throw new Error('x') })
    const e = monter(lire)
    await e.charger()
    await e.charger()
    expect(e.actives.value).toEqual([])
    expect(lire).toHaveBeenCalledTimes(1)
  })
})

describe('« Proposer un arbitrage » (F02)', () => {
  afterEach(() => vi.unstubAllGlobals())
  const monter = (roles: string[], ecrire: (...a: unknown[]) => Promise<unknown>) => {
    const navigateTo = vi.fn(async () => undefined)
    vi.stubGlobal('useApi', () => ({ ecrire }))
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles }) }))
    vi.stubGlobal('navigateTo', navigateTo)
    const w = mount(BoutonProposerArbitrage, { props: { nature: 'dependance_non_tenue', initiatives: ['INI-001', 'INI-002'], ecartJours: 30, portefeuille: 'digital' }, global })
    return { w, navigateTo }
  }
  it('un clic crée le brouillon avec l\'écart et les deux initiatives, puis ouvre sa fiche', async () => {
    const ecrire = vi.fn(async () => ({ decision: { id: 'DEC-012' }, corps: 'redige' }))
    const { w, navigateTo } = monter(['architecte'], ecrire)
    await w.find('button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerArbitrage', 'POST', { nature: 'dependance_non_tenue', initiatives: ['INI-001', 'INI-002'], ecartJours: 30, portefeuille: 'digital' })
    expect(navigateTo).toHaveBeenCalledWith('/fiches/DEC-012')
  })
  it('réservé à l\'architecte : absent pour un lecteur', () => {
    expect(monter(['lecteur'], vi.fn()).w.find('button').exists()).toBe(false)
  })
  it('refus du serveur : message traduit, pas de navigation', async () => {
    const { w, navigateTo } = monter(['architecte'], async () => { throw { statusCode: 404, data: { erreur: { code: 'objet_introuvable' } } } })
    await w.find('button').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('n\'existe pas')
    expect(navigateTo).not.toHaveBeenCalled()
  })
  it('le bloc de la fiche affiche l\'écart et les options calculées, avec un lien par initiative', () => {
    const w = mount(BlocArbitrage, {
      props: { arbitrage: { nature: 'dependance_non_tenue', ecartJours: 45, options: [{ code: 'decaler', initiative: 'INI-001', jours: 45 }, { code: 'assumer', initiative: null, jours: null }] } },
      global,
    })
    expect(w.text()).toContain('Dépendance non tenue')
    expect(w.text()).toContain('45 jours')
    expect(w.findAll('li')).toHaveLength(2)
    expect(w.findAll('li')[0]?.text()).toContain('Décaler · 45 jours')
    expect(w.findAll('li')[0]?.find('a').attributes('href')).toBe('/fiches/INI-001')
    expect(w.findAll('li')[1]?.find('a').exists()).toBe(false)
  })
})
