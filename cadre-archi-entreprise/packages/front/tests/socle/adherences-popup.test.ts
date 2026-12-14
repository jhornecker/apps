import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import PanneauAdherence from '~/components/adherences/PanneauAdherence.vue'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import { adh, i18n, matrice, stubs } from './adherences-donnees'
import type { AdherenceApi } from '~/utils/adherences'

enableAutoUnmount(afterEach)

describe('PanneauAdherence : popup ancrée (16)', () => {
  const ecrire = vi.fn()
  let roles: string[] = ['architecte']
  let ancre: HTMLButtonElement
  beforeEach(() => {
    ecrire.mockReset()
    roles = ['architecte']
    vi.stubGlobal('useApi', () => ({ ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (r: string) => roles.includes(r) }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
    // Pas de mise en page dans happy-dom : la popup mesure 368 x 400 px.
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 368 })
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 400 })
    ancre = document.createElement('button')
    document.body.appendChild(ancre)
    ancre.getBoundingClientRect = () => ({ left: 900, top: 300, right: 970, bottom: 340, width: 70, height: 40, x: 900, y: 300, toJSON: () => ({}) })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })
  const panneau = (a: AdherenceApi | null = adh(), plus: object = {}) =>
    mount(PanneauAdherence, { props: { matrice: matrice(), a: 'INI-001', b: 'INI-002', adherence: a ?? undefined, ancre, ...plus }, attachTo: document.body, global: { plugins: [i18n], components: { Carte, Pill }, stubs } })
  const bouton = (w: ReturnType<typeof panneau>, texte: string) => w.findAll('button').find((x) => x.text().startsWith(texte))

  it('étape 1 : titre en pastilles, une ligne par initiative, score et état, note bleue, signaux, pied à trois actions', () => {
    const w = panneau()
    expect(w.find('h2').text()).toBe('INI-001 et INI-002')
    expect(w.find('h2').findAll('a.id')).toHaveLength(2)
    expect(w.findAll('ul.initiatives li').map((x) => x.text())).toEqual(['INI-001 Portail', 'INI-002 ERP'])
    expect(w.text()).toContain('Score 4 (seuil 4)')
    expect(w.text()).toContain('À traiter')
    expect(w.find('details.info summary').text()).toBe('ⓘ À quoi correspond ce score ?')
    expect(w.find('.note').text()).toContain('Une dépendance est une suggestion de l\'appli.')
    expect(w.find('.note').text()).toContain('au-dessus du seuil (4)')
    expect(w.text()).toContain('Signaux détectés')
    expect(w.text()).toContain('Même application')
    expect(w.findAll('.actions button').map((x) => x.text())).toEqual(['✦ Demander à l\'assistant', 'Ignorer la dépendance', 'Abandonner INI-001…'])
    expect(w.find('.actions button.danger').text()).toBe('Abandonner INI-001…')
    for (const retire of ['Marquer doublon', 'Proposer un arbitrage', 'Générer la note']) expect(w.text()).not.toContain(retire)
    expect(w.find('.voile').exists()).toBe(false)
  })

  it('ancrage : à gauche de la case avec une flèche, sans voile ; rabattue à droite quand la place manque', async () => {
    const w = panneau()
    await flushPromises()
    expect(w.find('[role="dialog"]').classes()).toContain('cote-gauche')
    expect(w.find('.fleche').exists()).toBe(true)
    expect(w.find('[role="dialog"]').attributes('style')).toContain('left:')
    ancre.getBoundingClientRect = () => ({ left: 100, top: 300, right: 170, bottom: 340, width: 70, height: 40, x: 100, y: 300, toJSON: () => ({}) })
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(w.find('[role="dialog"]').classes()).toContain('cote-droite')
    w.unmount()
  })

  it('focus à l\'ouverture sur la popup, retour du focus sur la case à la fermeture', () => {
    const w = panneau()
    expect(document.activeElement).toBe(w.find('[role="dialog"]').element)
    w.unmount()
    expect(document.activeElement).toBe(ancre)
  })

  it('se ferme par ×, par Échap et par un clic hors de la popup, mais pas par un clic dedans ni sur la case ancre', async () => {
    const w = panneau()
    await w.find('button.lien').trigger('click')
    expect(w.emitted('ferme')).toHaveLength(1)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('ferme')).toHaveLength(2)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(w.emitted('ferme')).toHaveLength(2)
    w.find('h2').element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    ancre.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(w.emitted('ferme')).toHaveLength(2)
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(w.emitted('ferme')).toHaveLength(3)
    const emis = w.emitted('ferme')
    w.unmount()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(emis).toHaveLength(3)
  })

  it('« Ignorer la dépendance » qualifie en voisinage et relit la matrice', async () => {
    ecrire.mockResolvedValue({})
    const w = panneau()
    await bouton(w, 'Ignorer')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/qualifierAdherence', 'POST', { a: 'INI-001', b: 'INI-002', qualification: 'voisinage' })
    expect(w.text()).toContain('Dépendance ignorée')
    expect(w.emitted('change')).toHaveLength(1)
  })

  const propositionDependance = (surcharge: object = {}) => ({
    qualification: 'dependance', justification: 'Même application.',
    dependance: { sens: 'b_depend_de_a', source: 'INI-002', cible: 'INI-001', nature: 'debut_debut', criticite: 'souhaitable' }, ...surcharge,
  })
  it('l\'assistant propose sans rien créer : suggestion puis sens ; la dépendance est créée à confirmer avec le sens, la nature et la criticité de la proposition', async () => {
    ecrire.mockResolvedValueOnce({ proposition: propositionDependance(), raison: null })
    const w = panneau()
    await bouton(w, '✦ Demander à l\'assistant')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerQualificationAdherence', 'POST', { a: 'INI-001', b: 'INI-002' })
    const bloc = w.find('section.proposition')
    expect(bloc.find('h3').text()).toBe('Assistant')
    expect(bloc.find('strong').text()).toBe('Suggestion : dépendance.')
    expect(bloc.text()).toContain('Même application.')
    expect(bloc.find('.sens').text()).toBe('Sens : INI-002 dépend de INI-001 · Début → début · Souhaitable')
    ecrire.mockResolvedValueOnce({})
    await bouton(w, 'Créer la dépendance (à confirmer)')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/qualifierAdherence', 'POST', { a: 'INI-001', b: 'INI-002', qualification: 'dependance', sens: 'b_depend_de_a', nature: 'debut_debut', criticite: 'souhaitable', aConfirmer: true, justification: 'Même application.' })
    expect(w.text()).toContain('INI-002 dépend de INI-001')
    expect(w.emitted('change')).toHaveLength(1)
  })

  it('une proposition qui n\'est pas une dépendance : pas de sens ni de bouton de création, mais « Autre suggestion »', async () => {
    ecrire.mockResolvedValueOnce({ proposition: { qualification: 'doublon', justification: 'Même périmètre.', dependance: null }, raison: null })
    const w = panneau()
    await bouton(w, '✦ Demander')?.trigger('click')
    await flushPromises()
    expect(w.find('section.proposition strong').text()).toBe('Suggestion : doublon.')
    expect(w.find('.sens').exists()).toBe(false)
    expect(bouton(w, 'Créer la dépendance')).toBeUndefined()
    expect(bouton(w, 'Autre suggestion')).toBeDefined()
  })

  it('« Autre suggestion » renvoie toutes les propositions déjà vues ; plus rien à proposer : le message, la dernière proposition reste', async () => {
    ecrire.mockResolvedValueOnce({ proposition: propositionDependance(), raison: null })
    const w = panneau()
    await bouton(w, '✦ Demander')?.trigger('click')
    await flushPromises()
    ecrire.mockResolvedValueOnce({ proposition: { qualification: 'voisinage', justification: 'Simple proximité.', dependance: null }, raison: null })
    await bouton(w, 'Autre suggestion')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/proposerQualificationAdherence', 'POST', { a: 'INI-001', b: 'INI-002', exclure: [{ qualification: 'dependance', sens: 'b_depend_de_a' }] })
    expect(w.find('section.proposition strong').text()).toBe('Suggestion : voisinage.')
    ecrire.mockResolvedValueOnce({ proposition: null, raison: 'aucune_autre' })
    await bouton(w, 'Autre suggestion')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/proposerQualificationAdherence', 'POST', { a: 'INI-001', b: 'INI-002', exclure: [{ qualification: 'dependance', sens: 'b_depend_de_a' }, { qualification: 'voisinage' }] })
    expect(w.text()).toContain('Plus d\'autre suggestion')
    expect(w.find('section.proposition strong').text()).toBe('Suggestion : voisinage.')
  })

  it('assistant inactif côté serveur : ni bloc « Assistant » ni bouton de demande ; les autres actions restent', () => {
    const w = panneau(adh(), { matrice: matrice({ assistantActif: false }) })
    expect(w.find('section.proposition').exists()).toBe(false)
    expect(bouton(w, '✦ Demander')).toBeUndefined()
    expect(w.findAll('.actions button').map((x) => x.text())).toEqual(['Ignorer la dépendance', 'Abandonner INI-001…'])
  })

  it('assistant actif mais indisponible : le dit, les autres actions restent', async () => {
    ecrire.mockResolvedValue({ proposition: null, raison: 'assistant_inactif' })
    const w = panneau()
    await bouton(w, '✦ Demander')?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('L\'assistant n\'est pas disponible')
    expect(bouton(w, 'Ignorer')).toBeDefined()
  })

  it('étape 2 : l\'abandon remplace le détail, avec motif, cadre « En confirmant » à 3 puces, Annuler puis le bouton rouge', async () => {
    const w = panneau()
    await bouton(w, 'Abandonner INI-001…')?.trigger('click')
    await flushPromises()
    expect(w.find('details.info').exists()).toBe(false)
    expect(w.text()).not.toContain('Signaux détectés')
    expect(w.find('.abandon h3').text()).toBe('Abandonner INI-001 · Portail')
    expect(w.text()).toContain('Motif de l\'abandon (obligatoire)')
    expect(w.find('.consequences p').text()).toBe('En confirmant :')
    expect(w.findAll('.consequences li').map((x) => x.text())).toEqual([
      'INI-001 passe à « Abandonnée » (motif et date conservés) ;',
      'une décision « arbitrage » est inscrite au registre, rattachée à INI-001 et INI-002 ;',
      'vous pourrez la réactiver à tout moment, dans son état d\'avant.',
    ])
    expect(w.findAll('.abandon .actions button').map((x) => x.text())).toEqual(['Annuler', 'Abandonner INI-001'])
    expect(w.find('.abandon .actions button.danger').attributes('type')).toBe('submit')
    expect(document.activeElement).toBe(w.find('textarea').element)
  })

  it('Échap à l\'étape 2 revient à l\'étape 1 sans perdre le motif ; un second Échap ferme', async () => {
    const w = panneau()
    await bouton(w, 'Abandonner INI-001…')?.trigger('click')
    await w.find('textarea').setValue('Mon motif')
    const e = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    document.dispatchEvent(e)
    await flushPromises()
    expect(e.defaultPrevented).toBe(true)
    expect(w.emitted('ferme')).toBeUndefined()
    expect(w.find('form.abandon').exists()).toBe(false)
    expect(w.find('details.info').exists()).toBe(true)
    await bouton(w, 'Abandonner INI-001…')?.trigger('click')
    expect((w.find('textarea').element as HTMLTextAreaElement).value).toBe('Mon motif')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    await flushPromises()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    expect(w.emitted('ferme')).toHaveLength(1)
  })

  it('une touche Échap déjà prise par un autre contrôle ne ferme pas la popup', () => {
    const w = panneau()
    const e = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    e.preventDefault()
    document.dispatchEvent(e)
    expect(w.emitted('ferme')).toBeUndefined()
  })

  it('un pointerdown sur un contrôle de navigation (data-garde-popup) ne ferme pas la popup', () => {
    const w = panneau()
    const nav = document.createElement('button')
    nav.setAttribute('data-garde-popup', '')
    document.body.appendChild(nav)
    nav.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(w.emitted('ferme')).toBeUndefined()
  })

  it('note bleue : première phrase en gras ; titres sans troncature ; largeur de 26 rem au plus ; filet au-dessus du pied', () => {
    const w = panneau()
    expect(w.find('.note p b').text()).toBe('Une dépendance est une suggestion de l\'appli.')
    const src = readFileSync(resolve(__dirname, '../../app/components/adherences/PanneauAdherence.vue'), 'utf8')
    expect(src).toContain('width: min(26rem,')
    expect(src).not.toContain('text-overflow')
    expect(src).toMatch(/\.actions \{[^}]*flex-wrap: wrap[^}]*border-top: 1px solid var\(--bordure\)/)
  })

  it('étape 2 : Annuler revient au détail', async () => {
    const w = panneau()
    await bouton(w, 'Abandonner INI-001…')?.trigger('click')
    await bouton(w, 'Annuler')?.trigger('click')
    expect(w.find('form.abandon').exists()).toBe(false)
    expect(w.find('details.info').exists()).toBe(true)
    expect(ecrire).not.toHaveBeenCalled()
  })

  it('abandon : motif obligatoire, puis commande avec l\'autre initiative', async () => {
    ecrire.mockResolvedValue({})
    const w = panneau()
    await bouton(w, 'Abandonner INI-001…')?.trigger('click')
    await w.find('form').trigger('submit')
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.text()).toContain('Le motif est obligatoire')
    expect(w.find('textarea').attributes('aria-invalid')).toBe('true')
    await w.find('textarea').setValue('   ')
    await w.find('form').trigger('submit')
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('textarea').setValue('Doublon avec INI-002')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/abandonnerInitiative', 'POST', { initiative: 'INI-001', autre: 'INI-002', motif: 'Doublon avec INI-002' })
    expect(w.text()).toContain('INI-001 est abandonnée')
    expect(w.emitted('change')).toHaveLength(1)
  })

  it('un refus du serveur s\'affiche', async () => {
    ecrire.mockRejectedValue({ data: { erreur: { code: 'non_autorise' } } })
    const w = panneau()
    await bouton(w, 'Ignorer')?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
  })

  it('lecteur : aucune action ; porteur : traite mais n\'abandonne pas', () => {
    roles = ['lecteur']
    const w = panneau()
    expect(w.findAll('.actions button')).toHaveLength(0)
    expect(w.text()).toContain('réservé à l\'architecte et aux porteurs')
    roles = ['porteur']
    const p = panneau()
    expect(p.text()).toContain('Ignorer la dépendance')
    expect(p.text()).not.toContain('Abandonner INI-001…')
  })

  it('paire sans signal : le dit', () => {
    expect(panneau(null).text()).toContain('Aucun signal détecté')
  })
})
