import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { creerI18n } from '~/i18n/options'
import { useEditeurSchema } from '~/composables/useEditeurSchema'
import { cleDe, contenuDe, sans, ecartDe, erreurNouveauFlux, erreursDe, memesObjets, miseEnPage, teinteDe, type EtatSchema } from '~/utils/editeur-schema'
import type { VueSchemaApi } from '~/utils/schemas'

const at = <T,>(l: readonly T[], i = 0): T => {
  const v = l[i]
  if (v === undefined) throw new Error(`absent : ${String(i)}`)
  return v
}
const el = (cle: string, type: string, x = 0, y = 0) => ({ cle, nom: cle.toUpperCase(), type, description: '', application: null, x, y })
const etat = (): EtatSchema => ({
  elements: [el('p', 'personne'), el('web', 'application'), el('api', 'composant'), el('erp', 'externe')],
  relations: [{ de: 'p', vers: 'web', libelle: 'Commande', technologie: 'HTTPS', mode: 'synchrone' }, { de: 'web', vers: 'api', libelle: 'Appelle', technologie: '', mode: 'synchrone' }],
})
const vue = (niveau: 'c1' | 'c2' = 'c2'): VueSchemaApi => ({
  source: { niveau, titre: 'C2 · Portail', origine: 'manuel', genereLe: '2026-12-12', elements: etat().elements.map((e) => sans(e, ['x', 'y'])), relations: etat().relations.map((r) => sans(r, ['mode'])) },
  disposition: { largeur: 900, hauteur: 600, noeuds: [], perimetre: null, liens: [] }, pptx: null, fichierSource: { nom: 's.md', chemin: 's.md', ajoutePar: 'x', date: '2026-12-12' },
})

describe('contrôles de cohérence de l\'éditeur (mêmes codes que le domaine)', () => {
  it('un schéma C2 cohérent n\'a aucune erreur', () => expect(erreursDe('c2', etat())).toEqual([]))
  it('refuse un flux vers soi, un doublon, une boîte absente, un nom vide', () => {
    const e = etat()
    expect(erreurNouveauFlux(e, { de: 'web', vers: 'web', libelle: 'x', technologie: '' })).toBe('relation_vers_soi')
    expect(erreurNouveauFlux(e, { de: 'p', vers: 'web', libelle: 'Commande', technologie: '' })).toBe('relation_dupliquee')
    expect(erreurNouveauFlux(e, { de: 'p', vers: 'erp', libelle: ' ', technologie: '' })).toBe('libelle_vide')
    e.relations.push({ de: 'p', vers: 'absente', libelle: 'x', technologie: '', mode: 'synchrone' })
    at(e.elements).nom = ''
    expect(erreursDe('c2', e)).toEqual(expect.arrayContaining(['relation_inconnue', 'nom_vide']))
  })
  it('C1 : un seul système étudié ; pas d\'application', () => {
    expect(erreursDe('c1', etat())).toEqual(expect.arrayContaining(['systeme_unique', 'type_interdit']))
  })
  it('clé d\'une boîte : normalisée et unique', () => {
    expect(cleDe('Portail Évolué', new Set())).toBe('portail_evolue')
    expect(cleDe('Portail', new Set(['portail']))).toBe('portail_2')
    expect(cleDe('1 API', new Set())).toMatch(/^[a-z]/)
  })
  it('le contenu enregistré ne porte ni position ni mode d\'échange', () => {
    const c = contenuDe(etat())
    expect(Object.keys(at(c.elements))).not.toContain('x')
    expect(Object.keys(at(c.relations))).not.toContain('mode')
  })
})

describe('mise en page et écart', () => {
  it('ne change que les positions : personnes à gauche, système au centre, externes à droite', () => {
    const e = etat()
    const m = miseEnPage('c2', e)
    expect(memesObjets(e, m)).toBe(true)
    const au = (cle: string): { x: number; y: number } => m.elements.find((v) => v.cle === cle) ?? { x: -1, y: -1 }
    expect(au('p').x).toBeLessThan(au('web').x)
    expect(au('web').x).toBe(au('api').x)
    expect(au('web').y).toBeLessThan(au('api').y)
    expect(au('api').x).toBeLessThan(au('erp').x)
  })
  it('l\'écart compte boîtes ajoutées, retirées et flux changés', () => {
    const a = etat()
    const c = etat()
    c.elements.push(el('nouv', 'base'))
    c.elements = c.elements.filter((x) => x.cle !== 'erp')
    c.relations.pop()
    expect(ecartDe(a, c)).toMatchObject({ ajoutes: ['nouv'], retires: ['erp'], flux: 1 })
    expect(ecartDe(a, c).fluxRetires).toHaveLength(1)
  })
  it('calque : ton selon la valeur, rien pour une boîte non liée', () => {
    expect(teinteDe('time', { time: 'invest', criticite: null, fin: null })?.ton).toBe('ok')
    expect(teinteDe('fin_support', { time: null, criticite: null, fin: 'hors_support' })?.ton).toBe('ecart')
    expect(teinteDe('time', undefined)?.ton).toBe('libre')
    expect(teinteDe('time', { time: null, criticite: null, fin: null })?.ton).toBe('libre')
    expect(teinteDe('aucun', { time: 'invest', criticite: null, fin: null })).toBeNull()
  })
})

describe('état de l\'éditeur (composable)', () => {
  const nouveau = () => useEditeurSchema(vue(), 'c2')
  it('ajoute une boîte, annule, rétablit', () => {
    const e = nouveau()
    e.ajouterBoite('base', { nom: 'Base portail' })
    expect(e.actuel.value.elements.map((x) => x.cle)).toContain('base_portail')
    e.annuler()
    expect(e.actuel.value.elements).toHaveLength(4)
    e.retablir()
    expect(e.actuel.value.elements).toHaveLength(5)
  })
  it('supprimer une boîte retire ses flux', () => {
    const e = nouveau()
    e.selection.value = { genre: 'boite', cle: 'web' }
    e.supprimerSelection()
    expect(e.actuel.value.relations).toEqual([])
  })
  it('un flux refusé n\'est pas ajouté', () => {
    const e = nouveau()
    expect(e.ajouterFlux({ de: 'api', vers: 'api', libelle: 'x', technologie: '' }, 'synchrone')).toBe('relation_vers_soi')
    expect(e.actuel.value.relations).toHaveLength(2)
    expect(e.ajouterFlux({ de: 'api', vers: 'erp', libelle: 'Transmet', technologie: 'Kafka' }, 'evenement')).toBeNull()
    expect(e.actuel.value.relations).toHaveLength(3)
  })
  it('le schéma cible est une copie : l\'actuel ne bouge pas', () => {
    const e = nouveau()
    e.basculer('cible')
    e.ajouterBoite('base', { nom: 'Nouvelle' })
    expect(e.actuel.value.elements).toHaveLength(4)
    expect(e.cible.value?.elements).toHaveLength(5)
    expect(e.ecart.value?.ajoutes).toEqual(['nouvelle'])
  })
  it('un flux déjà tracé dans ce sens est refusé dès le relâcher, sans ouvrir le formulaire', () => {
    const e = nouveau()
    e.proposerFlux('p', 'web')
    expect(e.refusDepose.value?.code).toBe('flux_existe')
    expect(e.selection.value).toBeNull()
    e.proposerFlux('p', 'erp')
    expect(e.refusDepose.value).toBeNull()
    expect(e.selection.value).toEqual({ genre: 'nouveau_flux', de: 'p', vers: 'erp' })
  })
  it('l\'écart nomme les flux modifiés quand libellé ou technologie change', () => {
    const a = etat()
    const c = etat()
    at(c.relations).technologie = 'AMQP'
    expect(ecartDe(a, c).fluxModifies).toHaveLength(1)
    expect(ecartDe(a, c).fluxAjoutes).toHaveLength(0)
  })
  it('la proposition de l\'assistant déplace les boîtes par rapport à la mise en page automatique', () => {
    const e = nouveau()
    e.miseEnPageClassique()
    const classique = JSON.stringify(e.actuel.value.elements.map((x) => [x.x, x.y]))
    e.proposerMiseEnPage(0)
    expect(JSON.stringify(e.actuel.value.elements.map((x) => [x.x, x.y]))).not.toBe(classique)
    expect(memesObjets(e.proposition.value?.avant ?? etat(), e.actuel.value)).toBe(true)
  })
  it('mise en page par l\'assistant : aperçu, autre proposition, refus rend l\'état d\'avant', () => {
    const e = nouveau()
    const avant = JSON.stringify(e.actuel.value)
    e.proposerMiseEnPage(0)
    expect(e.proposition.value?.refusee).toBeNull()
    e.proposerMiseEnPage(1)
    e.refuserProposition()
    expect(JSON.stringify(e.actuel.value)).toBe(avant)
    expect(e.proposition.value).toBeNull()
  })
})

describe('EditeurSchema (composant)', () => {
  it('enregistre le contenu sans position, désactivé tant que rien ne change', async () => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire: vi.fn() }))
    const { default: EditeurSchema } = await import('~/components/schemas/EditeurSchema.vue')
    const w = mount(EditeurSchema, { props: { vue: vue(), niveau: 'c2', occupe: false, erreur: '', meta: '', initiative: 'INI-001', titreInitiative: 'Portail', niveauxDispo: { c1: true, c2: true } }, global: { plugins: [creerI18n()], stubs: { RechercheApplication: true } } })
    const bouton = (): ReturnType<typeof w.get> => w.findAll('button').filter((b) => b.text() === 'Enregistrer')[0] ?? w.get('nope')
    expect(bouton().attributes('disabled')).toBeDefined()
    // Une boîte sans nom bloque l'enregistrement et le dit.
    await at(w.findAll('button.entree')).trigger('click')
    await nextTick()
    expect(bouton().attributes('disabled')).toBeDefined()
    expect(w.get('ul.erreurs').text()).toContain('nom')
    // Le clavier déplace la boîte choisie ; on retire la boîte sans nom puis on enregistre.
    await w.findAll('button').filter((b) => b.text().includes('Annuler'))[0]?.trigger('click')
    await nextTick()
    await at(w.findAll('g.element')).trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    const b2 = bouton()
    expect(b2.attributes('disabled')).toBeUndefined()
    await b2.trigger('click')
    const [contenu] = w.emitted('enregistrer')?.[0] as [{ elements: Record<string, unknown>[] }]
    expect(contenu.elements).toHaveLength(4)
    expect(Object.keys(at(contenu.elements))).not.toContain('x')
  })
  it('demande confirmation avant de quitter un niveau avec des modifications non enregistrées', async () => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire: vi.fn() }))
    const { default: EditeurSchema } = await import('~/components/schemas/EditeurSchema.vue')
    const w = mount(EditeurSchema, { props: { vue: vue(), niveau: 'c2', occupe: false, erreur: '', meta: '', initiative: 'INI-001', titreInitiative: 'Portail', niveauxDispo: { c1: true, c2: true } }, global: { plugins: [creerI18n()], stubs: { RechercheApplication: true } } })
    const onglet = (): ReturnType<typeof w.get> => w.findAll('[role="tab"]')[0] ?? w.get('nope')
    // Sans modification : on change tout de suite.
    await onglet().trigger('click')
    expect(w.emitted('niveau')).toHaveLength(1)
    // Avec une modification : question, « Rester » ne change rien, « Abandonner » change.
    await at(w.findAll('g.element')).trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    await onglet().trigger('click')
    expect(w.get('.confirmation').text()).toContain('ne sont pas enregistrées')
    expect(w.emitted('niveau')).toHaveLength(1)
    await w.findAll('.confirmation button').filter((b) => b.text() === 'Rester')[0]?.trigger('click')
    expect(w.find('.confirmation').exists()).toBe(false)
    await onglet().trigger('click')
    await w.findAll('.confirmation button').filter((b) => b.text() === 'Abandonner')[0]?.trigger('click')
    expect(w.emitted('niveau')).toHaveLength(2)
  })
  it('en Cible, « Enregistrer » reste inactif et l\'en-tête dit quel schéma on modifie', async () => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire: vi.fn() }))
    const { default: EditeurSchema } = await import('~/components/schemas/EditeurSchema.vue')
    const w = mount(EditeurSchema, { props: { vue: vue(), niveau: 'c2', occupe: false, erreur: '', meta: '', initiative: 'INI-001', titreInitiative: 'Portail', niveauxDispo: { c1: true, c2: true } }, global: { plugins: [creerI18n()], stubs: { RechercheApplication: true } } })
    expect(w.get('header').text()).toContain('INI-001 · Portail')
    expect(w.findAll('[role=tab]').map((b) => b.text())).toEqual(['C1 · Contexte', 'C2 · Conteneurs'])
    await w.findAll('button').filter((b) => b.text() === 'Cible')[0]?.trigger('click')
    await at(w.findAll('g.element')).trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    expect(w.findAll('button').filter((b) => b.text() === 'Enregistrer')[0]?.attributes('disabled')).toBeDefined()
  })
})
