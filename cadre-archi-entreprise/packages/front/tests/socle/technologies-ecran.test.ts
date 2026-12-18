import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DetailTechnologie from '~/components/technologies/DetailTechnologie.vue'
import DialogueTechnologie from '~/components/technologies/DialogueTechnologie.vue'
import DialogueVersion from '~/components/technologies/DialogueVersion.vue'
import PageTechnologies from '~/pages/technologies.vue'
import { lignesCatalogue, requeteEcran } from '~/utils/technologies'
import * as F from './l5-fixtures'
import * as L from './l7-fixtures'
import { api, ecrire, global, navigateTo, preparer, refus } from './l5-commun'

// UX-E10-F10 : écran du référentiel des technologies (maquette 07), sur les sorties du serveur.
beforeEach(() => preparer({ tec: 'TEC-001', position: 'invest' }))
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const permis = { permis: true, raison: null }
const [versionNode] = F.technologieNode.technologie.versions
if (versionNode === undefined) throw new Error('données fictives sans version')

describe('page Technologies', () => {
  it('lit l’écran avec les critères de l’URL, affiche compteurs, groupes et détail ; une ligne ouvre sa technologie', async () => {
    const lire = api(async (c) => (c.startsWith('technologies/ecran') ? F.ecranTechnologies : F.technologieNode))
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('technologies/ecran?position=invest')
    expect(w.text()).toContain('Stratégique')
    expect(w.text()).toContain('Socles d\'exécution')
    expect(w.find('tr.choisie').exists()).toBe(true)
    expect(w.text()).toContain('Applications impactées')
    // Applications « à revoir » d'un changement : lien d'ID avec leur titre, rendus par le serveur.
    const app = F.ecranTechnologies.changements.flatMap((c) => c.aRevoir)[0]
    expect(w.find(`.a-revoir [title="${app?.id ?? ''} · ${app?.titre ?? ''}"]`).exists()).toBe(true)
    // Sous-titre pluralisé (vue-i18n).
    const [[{ sousTitre }]] = vi.mocked(definirEcran).mock.calls.slice(-1) as [[{ sousTitre: string }]]
    expect(sousTitre).toMatch(/^\d+ technologies? · .+ · /)
    await w.findAll('tr.ligne').find((r) => r.text().includes('PostgreSQL'))?.trigger('click')
    expect(navigateTo).toHaveBeenCalledWith({ query: expect.objectContaining({ tec: 'TEC-002', position: 'invest' }) }, { replace: true })
  })
  it('synchronise par la commande puis relit ; un lecteur voit les gestes désactivés avec leur raison', async () => {
    const lire = api(async (c) => (c.startsWith('technologies/ecran') ? F.ecranTechnologies : F.technologieNode))
    ecrire.mockImplementation(async () => ({ produits: [1, 2, 3] }))
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    await w.findAll('button').find((b) => b.text().includes('Synchroniser'))?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/synchroniserTechnologies', 'POST', {})
    expect(w.text()).toContain('3 produits lus')
    expect(lire.mock.calls.filter(([c]) => c.startsWith('technologies/ecran'))).toHaveLength(2)

    api(async (c) => (c.startsWith('technologies/ecran') ? F.ecranTechnologiesLecteur : F.technologieNode))
    const l = mount(PageTechnologies, { global: global() })
    await flushPromises()
    expect(l.find('[data-raison="role"]').exists()).toBe(true)
    expect(l.find('.pastille-editable button, [aria-haspopup]').exists()).toBe(false)
  })
  it('refus du serveur à la synchronisation : message affiché, rien relu', async () => {
    const lire = api(async (c) => (c.startsWith('technologies/ecran') ? F.ecranTechnologies : F.technologieNode))
    ecrire.mockImplementation(async () => { throw refus('non_autorise') })
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    await w.findAll('button').find((b) => b.text().includes('Synchroniser'))?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Votre rôle ne permet pas cette action.')
    expect(lire.mock.calls.filter(([c]) => c.startsWith('technologies/ecran'))).toHaveLength(1)
  })
  it('le tableau suit l’ordre et les groupes du serveur ; la requête ne porte que les critères posés', () => {
    const l = lignesCatalogue(F.ecranTechnologies.groupes)
    expect(l[0]).toMatchObject({ groupe: 'socle_execution', ligne: null })
    expect(l.filter((x) => x.ligne !== null)).toHaveLength(F.ecranTechnologies.lignesFiltrees)
    expect(requeteEcran({ q: '', tri: 'fin', sens: 'desc' })).toBe('tri=fin&sens=desc')
  })
})

describe('bandeau de compteurs : deux cases qui filtrent', () => {
  const cases = (w: ReturnType<typeof mount>) => w.findAll('.kpis button.kpi')
  it('deux cases seulement : technologies et classées, comptées par le serveur ; « technologies » est active sans filtre', async () => {
    preparer({})
    api(async (c) => (c.startsWith('technologies/ecran') ? F.ecranTechnologies : F.technologieNode))
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    const c = F.ecranTechnologies.compteurs
    expect(cases(w).map((b) => b.text())).toEqual([`${c.technologies} technologies`, `${c.classees} classées`])
    expect(cases(w).map((b) => b.attributes('aria-pressed'))).toEqual(['true', 'false'])
  })
  it('un clic sur « classées » pose position=classee dans l\'URL ; la case est active et un second clic retire le filtre', async () => {
    preparer({})
    const lire = api(async (c) => (c.startsWith('technologies/ecran') ? F.ecranTechnologies : F.technologieNode))
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    await cases(w)[1]?.trigger('click')
    expect(navigateTo).toHaveBeenCalledWith({ query: expect.objectContaining({ position: 'classee' }) }, { replace: true })
    expect(lire).toHaveBeenCalledWith('technologies/ecran')

    preparer({ position: 'classee' })
    const lu = api(async (c) => (c.startsWith('technologies/ecran') ? F.ecranTechnologies : F.technologieNode))
    const w2 = mount(PageTechnologies, { global: global() })
    await flushPromises()
    expect(lu).toHaveBeenCalledWith('technologies/ecran?position=classee')
    expect(cases(w2).map((b) => b.attributes('aria-pressed'))).toEqual(['false', 'true'])
    navigateTo.mockClear()
    await cases(w2)[1]?.trigger('click')
    expect(navigateTo).toHaveBeenCalledWith({ query: expect.objectContaining({ position: undefined }) }, { replace: true })
    navigateTo.mockClear()
    await cases(w2)[0]?.trigger('click')
    expect(navigateTo).toHaveBeenCalledWith({ query: expect.objectContaining({ position: undefined }) }, { replace: true })
  })
})

describe('source des dates : accordéon', () => {
  it('fermé par défaut, état de la source sur la ligne du titre, détail inerte puis lisible à l\'ouverture', async () => {
    preparer({})
    api(async (c) => (c.startsWith('technologies/ecran') ? F.ecranTechnologies : F.technologieNode))
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    const acc = w.findAll('section.accordeon').find((a) => a.text().includes('Source des dates de fin'))
    if (acc === undefined) throw new Error('accordéon absent')
    const entete = acc.find('button.entete')
    expect(entete.attributes('aria-expanded')).toBe('false')
    expect(entete.find('svg.info').exists()).toBe(true)
    expect(entete.find('.resume').text()).not.toBe('')
    expect(acc.find('.volet').attributes('inert')).toBeDefined()
    await entete.trigger('click')
    expect(entete.attributes('aria-expanded')).toBe('true')
    expect(acc.find('.volet').attributes('inert')).toBeUndefined()
  })
})

describe('source des dates : erreur de synchronisation', () => {
  it('reste visible au-dessus de l\'accordéon fermé (hors du volet inerte)', async () => {
    preparer({})
    const ecran = { ...F.ecranTechnologies, synchronisation: { ...F.ecranTechnologies.synchronisation, erreur: 'indisponible' as const } }
    api(async (c) => (c.startsWith('technologies/ecran') ? ecran : F.technologieNode))
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    const alerte = w.get('.source-dates > [role="alert"]')
    expect(alerte.text()).toBe('Source indisponible')
    expect(w.get('.source-dates button.entete').attributes('aria-expanded')).toBe('false')
    expect(w.find('.source-dates .volet [role="alert"]').exists()).toBe(false)
  })
})

describe('détail d’une technologie et écritures', () => {
  it('change une position sans décision (positionnerVersion), puis relit', async () => {
    const lire = api(async () => F.technologieNode)
    const w = mount(DetailTechnologie, { props: { id: 'TEC-001', modifier: permis }, global: global() })
    await flushPromises()
    await w.find('[aria-haspopup]').trigger('click')
    await w.findAll('[role="menuitem"], [role="menuitemradio"], li button').find((b) => b.text() === 'Tolérer')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/positionnerVersion', 'POST', { id: 'TEC-001', cycle: '22', position: 'tolerate' })
    expect(lire).toHaveBeenCalledTimes(2)
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('applications impactées en tête (serveur), suivi endoflife.date, historique ; plus de lien vers une fiche technologie', async () => {
    api(async () => F.technologieNode)
    const w = mount(DetailTechnologie, { props: { id: 'TEC-001', modifier: permis }, global: global() })
    await flushPromises()
    const titres = w.findAll('h3').map((h) => h.text())
    expect(titres[0]).toBe('Applications impactées (1)')
    expect(w.find('.impactees').text()).toContain('Portail clients')
    expect(w.find('.impactees').text()).toContain('haute')
    expect(w.text()).toContain('endoflife.date · nodejs')
    expect(w.text()).toContain('Historique')
    expect(w.find('a[href^="/fiches/TEC-"]').exists()).toBe(false)
  })
  it('aucune application impactée : message en clair', async () => {
    api(async () => ({ ...F.technologieNode, applicationsImpactees: [] }))
    const w = mount(DetailTechnologie, { props: { id: 'TEC-001', modifier: permis }, global: global() })
    await flushPromises()
    expect(w.text()).toContain('Aucune application impactée.')
  })
  it('un petit crayon à droite de chaque numéro de version ouvre la fenêtre de correction ; absent sans droit', async () => {
    api(async () => F.technologieNode)
    const w = mount(DetailTechnologie, { props: { id: 'TEC-001', modifier: permis }, global: global() })
    await flushPromises()
    const crayons = w.findAll('.versions li .cycle button.crayon')
    expect(crayons).toHaveLength(F.technologieNode.technologie.versions.length)
    const premier = crayons[0]
    expect(premier?.attributes('aria-label')).toBe(`Corriger la date de la version ${versionNode.cycle} à la main`)
    expect(premier?.element.previousElementSibling?.textContent).toBe(versionNode.cycle)
    expect(w.find('.def').exists()).toBe(false)
    expect(w.text()).not.toContain('Voir la source')
    expect(w.findComponent(DialogueVersion).exists()).toBe(false)
    await premier?.trigger('click')
    expect(w.findComponent(DialogueVersion).exists()).toBe(true)
    expect(w.findComponent(DialogueVersion).text()).toContain('Voir la source')
    expect(w.findComponent(DialogueVersion).text()).toContain('sécurité jusqu')

    const l = mount(DetailTechnologie, { props: { id: 'TEC-001', modifier: { permis: false, raison: 'role' } }, global: global() })
    await flushPromises()
    expect(l.find('button.crayon').exists()).toBe(false)
  })
  it('ajoute une version à une technologie (B4) : numéro saisi, sans date, puis relit', async () => {
    api(async () => F.technologieNode)
    const w = mount(DetailTechnologie, { props: { id: 'TEC-001', modifier: permis }, global: global() })
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === '+ Ajouter une version')?.trigger('click')
    const d = w.getComponent(DialogueVersion)
    await d.find('input[type="text"]').setValue('7.2')
    await d.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/enregistrerVersion', 'POST', expect.objectContaining({ id: 'TEC-001', cycle: '7.2' }))
  })
  it('sans numéro de version, rien n\'est envoyé', async () => {
    const w = mount(DialogueVersion, { props: { technologie: 'TEC-001', titre: 'Redis', version: { ...versionNode, cycle: '' }, nouvelle: true }, global: global() })
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.text()).toContain('Indiquez le numéro')
  })
  it('la fenêtre de correction : focus sur le premier champ de date (pas sur le lien externe), Annuler la ferme sans écrire', async () => {
    api(async () => F.technologieNode)
    const w = mount(DetailTechnologie, { props: { id: 'TEC-001', modifier: permis }, global: global() })
    await flushPromises()
    await w.get('button.crayon').trigger('click')
    const d = w.getComponent(DialogueVersion)
    const dates = d.findAll('input[type="date"]')
    expect(dates[0]?.attributes('autofocus')).toBeDefined()
    expect(dates.slice(1).every((i) => i.attributes('autofocus') === undefined)).toBe(true)
    expect(d.find('a[autofocus]').exists()).toBe(false)
    await d.findAll('button').find((b) => b.text() === 'Annuler')?.trigger('click')
    expect(w.findComponent(DialogueVersion).exists()).toBe(false)
    expect(ecrire).not.toHaveBeenCalled()
  })
  it('corrige les dates d’une version à la main avec un motif ; le refus du serveur reste affiché', async () => {
    const w = mount(DialogueVersion, { props: { technologie: 'TEC-001', titre: 'Node.js', version: versionNode }, global: global() })
    expect(w.text()).toContain('Valeur de la source')
    await w.find('input[type="date"]').setValue('2027-06-30')
    await w.find('textarea').setValue('Support éditeur prolongé')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/enregistrerVersion', 'POST', expect.objectContaining({ id: 'TEC-001', cycle: '22', motif: 'Support éditeur prolongé', dates: expect.objectContaining({ sortie: '2027-06-30' }) }))
    expect(w.emitted('enregistre')).toHaveLength(1)

    ecrire.mockImplementation(async () => { throw refus('validation', 'motif_requis') })
    const r = mount(DialogueVersion, { props: { technologie: 'TEC-001', titre: 'Node.js', version: versionNode }, global: global() })
    await r.find('form').trigger('submit')
    await flushPromises()
    expect(r.text()).toContain('Le motif est obligatoire')
    expect(r.emitted('enregistre')).toBeUndefined()
  })
  it('crée une technologie (creerTechnologie) avec son produit choisi et rend son ID', async () => {
    api(async (c) => (c.endsWith('q=') ? { ...L.rechercheProposition, connu: false } : { ...L.rechercheProposition, connu: true, retenu: 'nodejs', vouliezVousDire: [] }))
    ecrire.mockImplementation(async () => ({ id: 'TEC-013' }))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const w = mount(DialogueTechnologie, { global: global() })
    await w.find('input').setValue('Node.js')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()
    await w.find('.proposition button').trigger('click')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerTechnologie', 'POST', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs', suiviEndoflife: null })
    expect(w.emitted('cree')).toEqual([['TEC-013']])
  })
})
