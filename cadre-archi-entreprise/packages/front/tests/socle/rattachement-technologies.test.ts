import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BlocRattachement from '~/components/technologies/BlocRattachement.vue'
import DialogueTechnologie from '~/components/technologies/DialogueTechnologie.vue'
import RechercheProduit from '~/components/technologies/RechercheProduit.vue'
import PageTechnologies from '~/pages/technologies.vue'
import { corpsRattacher, ligneApres, requeteProduits, type RechercheProduitsApi } from '~/utils/technologies'
import * as F from './l5-fixtures'
import * as L from './l7-fixtures'
import { api, ecrire, global, navigateTo, preparer, refus } from './l5-commun'

// UX-E10-F15 : recherche de produit, dialogue de création, carte de rattachement (maquette « rattachement endoflife.date »).
beforeEach(() => {
  preparer()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
/** Laisse passer l'anti-rebond (250 ms) puis les réponses. */
const attendre = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(250)
  await flushPromises()
}
const permis = { permis: true, raison: null }
const lire = (nom: string, q: string): string => requeteProduits(nom, q)
const reponses = (m: Record<string, RechercheProduitsApi>) => api(async (c) => m[c] ?? L.rechercheSansProposition)
const emisChoix = (w: { emitted: (e: string) => unknown[][] | undefined }) => w.emitted('choisi')?.at(-1)?.[0]

describe('RechercheProduit', () => {
  it('propose le produit deviné d’après le nom, vérifié, et « Retenir » en fait le choix', async () => {
    const lu = reponses({ [lire('Node.js', '')]: L.rechercheProposition, [lire('Node.js', 'nodejs')]: { ...L.rechercheProposition, connu: true, retenu: 'nodejs', vouliezVousDire: [] } })
    const w = mount(RechercheProduit, { props: { nom: 'Node.js' }, global: global() })
    await flushPromises()
    expect(lu).toHaveBeenCalledWith('technologies/produits?nom=Node.js&q=')
    expect(w.find('.proposition').text()).toContain('nodejs')
    expect(w.find('.proposition').text()).toContain('dans la liste')
    expect(emisChoix(w)).toBeNull()
    await w.find('.proposition button').trigger('click')
    await attendre()
    expect(emisChoix(w)).toEqual({ produit: 'nodejs', manuel: false })
    expect(w.text()).toContain('les dates arriveront à la prochaine synchronisation')
  })
  it('un produit inconnu n’est pas un choix : « Vouliez-vous dire », cliquable sans être choisi d’office', async () => {
    reponses({ [lire('Node.js', '')]: L.rechercheProposition, [lire('Node.js', 'nodejsx')]: L.rechercheInconnue, [lire('Node.js', 'nodejs')]: { ...L.rechercheProposition, connu: true, retenu: 'nodejs', vouliezVousDire: [] } })
    const w = mount(RechercheProduit, { props: { nom: 'Node.js' }, global: global() })
    await flushPromises()
    await w.find('input:not([type="checkbox"])').setValue('nodejsx')
    await attendre()
    expect(w.text()).toContain('n\'est pas un produit d\'endoflife.date')
    expect(w.text()).toContain('Vouliez-vous dire')
    expect(emisChoix(w)).toBeNull()
    await w.find('.vouliez button').trigger('click')
    await attendre()
    expect(emisChoix(w)).toEqual({ produit: 'nodejs', manuel: false })
  })
  it('une réponse n’est retenue que si sa recherche égale encore la saisie (correction d’audit n° 1)', async () => {
    const attente: Record<string, (r: RechercheProduitsApi) => void> = {}
    api((c) => new Promise<RechercheProduitsApi>((ok) => { attente[c] = ok }))
    const w = mount(RechercheProduit, { props: { nom: 'X' }, global: global() })
    const champ = w.find('input:not([type="checkbox"])')
    await champ.setValue('nodejsx')
    await attendre()
    await champ.setValue('nodejs')
    await attendre()
    // La réponse à « nodejs » arrive d'abord, celle de « nodejsx » (inconnue) après : elle est périmée.
    attente[lire('X', 'nodejs')]?.({ ...L.rechercheProposition, connu: true, retenu: 'nodejs', vouliezVousDire: [] })
    await flushPromises()
    expect(emisChoix(w)).toEqual({ produit: 'nodejs', manuel: false })
    attente[lire('X', 'nodejsx')]?.(L.rechercheInconnue)
    await flushPromises()
    expect(emisChoix(w)).toEqual({ produit: 'nodejs', manuel: false })
    expect(w.text()).not.toContain('Vouliez-vous dire')
    // Réponse tardive à l'ancienne saisie : ignorée, le choix s'efface avec la saisie.
    await champ.setValue('nodejsy')
    attente[lire('X', 'nodejs')]?.({ ...L.rechercheProposition, connu: true, retenu: 'nodejs' })
    await attendre()
    expect(emisChoix(w)).toBeNull()
  })
  it('borne la saisie et le nom à 80 caractères', async () => {
    const lu = reponses({})
    const w = mount(RechercheProduit, { props: { nom: 'n'.repeat(120) }, global: global() })
    await flushPromises()
    const champ = w.find('input:not([type="checkbox"])')
    expect(champ.attributes('maxlength')).toBe('80')
    await champ.setValue('q'.repeat(100))
    await attendre()
    expect(lu).toHaveBeenLastCalledWith(`technologies/produits?nom=${'n'.repeat(80)}&q=${'q'.repeat(80)}`)
    expect(requeteProduits('a'.repeat(200), 'b'.repeat(200)).length).toBe('technologies/produits?nom=&q='.length + 160)
  })
  it('envoie le produit normalisé rendu par le serveur, sans le recalculer (saisie « Rédis »)', async () => {
    reponses({ [lire('Redis', '')]: L.rechercheVide, [lire('Redis', 'Rédis')]: L.rechercheAccentuee })
    const w = mount(RechercheProduit, { props: { nom: 'Redis' }, global: global() })
    await flushPromises()
    await w.find('input:not([type="checkbox"])').setValue('Rédis')
    await attendre()
    expect(emisChoix(w)).toEqual({ produit: 'redis', manuel: false })
  })
  it('anti-rebond : une seule recherche 250 ms après la dernière frappe', async () => {
    const lu = reponses({})
    const w = mount(RechercheProduit, { props: { nom: 'X' }, global: global() })
    await flushPromises()
    expect(lu).toHaveBeenCalledTimes(1)
    const champ = w.find('input:not([type="checkbox"])')
    await champ.setValue('n')
    await champ.setValue('no')
    await champ.setValue('nod')
    await vi.advanceTimersByTimeAsync(249)
    expect(lu).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(lu).toHaveBeenCalledTimes(2)
    expect(lu).toHaveBeenLastCalledWith(lire('X', 'nod'))
  })
  it('« Pas suivi » est un choix qui exclut le produit', async () => {
    reponses({})
    const w = mount(RechercheProduit, { props: { nom: 'Taurus' }, global: global() })
    await flushPromises()
    await w.find('input[type="checkbox"]').setValue(true)
    expect(emisChoix(w)).toEqual({ produit: null, manuel: true })
    expect(w.find('input:not([type="checkbox"])').attributes('disabled')).toBeDefined()
  })
  it('mode libre : bandeau gris, proposition « non vérifiée », saisie acceptée au format seulement', async () => {
    reponses({ [lire('Node.js', '')]: L.rechercheLibre, [lire('Node.js', 'nodejs')]: L.rechercheLibre })
    const w = mount(RechercheProduit, { props: { nom: 'Node.js' }, global: global() })
    await flushPromises()
    expect(w.find('.bandeau').text()).toContain('ne répond pas')
    expect(w.find('.proposition').text()).toContain('non vérifié')
    await w.find('.proposition button').trigger('click')
    await attendre()
    expect(emisChoix(w)).toEqual({ produit: 'nodejs', manuel: false })
    expect(w.text()).toContain('format accepté, non vérifié')
  })
  it('une recherche en échec laisse « Pas suivi » possible et affiche un message', async () => {
    api(async () => { throw refus('generique') })
    const w = mount(RechercheProduit, { props: { nom: 'X' }, global: global() })
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    await w.find('input[type="checkbox"]').setValue(true)
    expect(emisChoix(w)).toEqual({ produit: null, manuel: true })
  })
})

describe('DialogueTechnologie : choix exigé', () => {
  it('« Créer » reste désactivé tant qu’aucun choix, puis envoie le produit ou « manuel »', async () => {
    reponses({ [lire('Node.js', '')]: L.rechercheProposition, [lire('Node.js', 'nodejs')]: { ...L.rechercheProposition, connu: true, retenu: 'nodejs', vouliezVousDire: [] } })
    ecrire.mockImplementation(async () => ({ id: 'TEC-020' }))
    const w = mount(DialogueTechnologie, { global: global() })
    await w.find('input').setValue('Node.js')
    await attendre()
    expect(w.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    await w.find('form').trigger('submit')
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('.proposition button').trigger('click')
    await attendre()
    expect(w.find('button[type="submit"]').attributes('disabled')).toBeUndefined()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerTechnologie', 'POST', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs', suiviEndoflife: null })
    expect(w.emitted('cree')).toEqual([['TEC-020']])
    expect(w.text()).not.toContain('facultatif')
  })
  it('« Pas suivi » crée avec suiviEndoflife manuel ; le refus du serveur reste affiché', async () => {
    reponses({})
    const w = mount(DialogueTechnologie, { global: global() })
    await w.find('input').setValue('Taurus')
    await attendre()
    await w.find('input[type="checkbox"]').setValue(true)
    ecrire.mockImplementation(async () => { throw refus('validation', 'suivi_incoherent') })
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerTechnologie', 'POST', { titre: 'Taurus', categorie: 'socle_execution', produitEndoflife: null, suiviEndoflife: 'manuel' })
    expect(w.text()).toContain('s\'excluent')
    expect(w.emitted('cree')).toBeUndefined()
  })
})

const monter = (ecran = L.ecranRattachement) => mount(BlocRattachement, { props: { bloc: ecran.rattachement, rattacher: ecran.gestes.rattacher }, global: global() })
const bouton = (w: ReturnType<typeof monter>, texte: string, ligne = 0) => w.findAll('tr.ligne')[ligne]?.findAll('button').find((b) => b.text().includes(texte))
const ligneDe = (w: ReturnType<typeof monter>, titre: string) => w.findAll('tr.ligne').find((r) => r.text().includes(titre))

describe('BlocRattachement', () => {
  it('rattache en un clic à la proposition, sans appel à endoflife ; la ligne reste avec « Annuler »', async () => {
    const w = monter()
    await flushPromises()
    expect(w.text()).toContain('Rattachement à endoflife.date')
    expect(w.text()).toContain('5 non rattachées')
    await ligneDe(w, 'Apache Tomcat')?.findAll('button').find((b) => b.text() === 'Rattacher à apache-tomcat')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rattacherTechnologie', 'POST', { id: 'TEC-014', produitEndoflife: 'apache-tomcat', suiviEndoflife: null })
    expect(w.emitted('change')).toHaveLength(1)
    // Le serveur ne rend plus la ligne (rattachée) : le navigateur la garde, à sa place, avec Annuler.
    const sans = { ...L.ecranRattachement.rattachement, lignes: L.ecranRattachement.rattachement.lignes.filter((l) => l.technologie !== 'TEC-014') }
    await w.setProps({ bloc: sans })
    const [premiere] = w.findAll('tr.ligne')
    expect(premiere?.text()).toContain('Apache Tomcat')
    expect(premiere?.text()).toContain('rattachée à apache-tomcat')
    expect(premiere?.text()).toContain('à la prochaine synchro')
    expect(w.find('[role="status"]').text()).toContain('rattachée à apache-tomcat')
    await bouton(w, 'Annuler')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/rattacherTechnologie', 'POST', { id: 'TEC-014', produitEndoflife: null, suiviEndoflife: null })
    await w.setProps({ bloc: L.ecranRattachement.rattachement })
    expect(ligneDe(w, 'Apache Tomcat')?.text()).toContain('non rattachée')
    expect(w.text()).not.toContain('rattachée à apache-tomcat')
  })
  it('« Pas suivi » pose manuel ; une technologie sans proposition ne montre que « Choisir… » et « Pas suivi »', async () => {
    const w = monter()
    const ged = ligneDe(w, 'GED documentaire')
    expect(ged?.findAll('button').map((b) => b.text()).filter((x) => x.startsWith('Rattacher'))).toEqual([])
    expect(ged?.text()).toContain('aucune proposition')
    await ged?.findAll('button').find((b) => b.text() === 'Pas suivi')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rattacherTechnologie', 'POST', { id: 'TEC-006', produitEndoflife: null, suiviEndoflife: 'manuel' })
    expect(ligneDe(w, 'GED documentaire')?.text()).toContain('suivie à la main')
  })
  it('endoflife injoignable : rattachement en un clic à la proposition « non vérifié » (décision du porteur), état en gris, bandeau explicatif', async () => {
    const w = monter(L.ecranRattachementIndisponible)
    expect(w.find('.bandeau').text()).toContain('ne répond pas')
    await ligneDe(w, 'Apache Tomcat')?.findAll('button').find((b) => b.text() === 'Rattacher à apache-tomcat (non vérifié)')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rattacherTechnologie', 'POST', { id: 'TEC-014', produitEndoflife: 'apache-tomcat', suiviEndoflife: null })
    expect(w.find('.pill--attente').exists()).toBe(false)
  })
  it('« Choisir… » ouvre la recherche ; « Rattacher » reste désactivé sans choix, puis rattache', async () => {
    reponses({ [lire('Taurus', '')]: L.rechercheSansProposition })
    const w = monter()
    await ligneDe(w, 'Kafka')?.findAll('button').find((b) => b.text() === 'Choisir…')?.trigger('click')
    await attendre()
    expect(w.find('.dialogue').attributes('data-titre')).toContain('Kafka')
    const valider = w.find('.dialogue button[type="submit"]')
    expect(valider.attributes('disabled')).toBeDefined()
    await w.find('.dialogue input[type="checkbox"]').setValue(true)
    await w.find('.dialogue form, form.dialogue').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rattacherTechnologie', 'POST', { id: 'TEC-010', produitEndoflife: null, suiviEndoflife: 'manuel' })
    expect(w.find('.dialogue').exists()).toBe(false)
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('un lecteur voit les gestes désactivés avec leur raison ; aucune écriture', async () => {
    const w = monter(L.ecranRattachementLecteur)
    expect(w.find('[data-raison="role"]').exists()).toBe(true)
    await w.find('[data-raison="role"]').trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
  })
  it('refus du serveur : message affiché, aucune ligne gardée ni relecture', async () => {
    ecrire.mockImplementation(async () => { throw refus('validation', 'produit_inconnu_endoflife') })
    const w = monter()
    await ligneDe(w, 'Apache Tomcat')?.findAll('button').find((b) => b.text().startsWith('Rattacher à'))?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('n\'existe pas sur endoflife.date')
    expect(w.emitted('change')).toBeUndefined()
    expect(w.text()).not.toContain('rattachée à apache-tomcat')
  })
  it('affiche « liste lue le … · N produits » (pluriel) ; rien en mode libre ni quand la liste n\'est pas lue', () => {
    const verifiee = monter()
    expect(verifiee.find('.liste').text()).toMatch(/^liste officielle lue le \d{2}\/\d{2}\/\d{4} · \d+ produits$/)
    const un = monter({ ...L.ecranRattachement, rattachement: { ...L.ecranRattachement.rattachement, liste: { ...L.ecranRattachement.rattachement.liste, nombre: 1 } } })
    expect(un.find('.liste').text()).toMatch(/ · 1 produit$/)
    expect(monter(L.ecranRattachementIndisponible).find('.liste').exists()).toBe(false)
    const nonLue = { ...L.ecranRattachement.rattachement, liste: { etat: 'non_lue' as const, raison: null, ancienne: false, lueLe: null, nombre: null } }
    const w = monter({ ...L.ecranRattachement, rattachement: nonLue })
    expect(w.find('.liste').exists()).toBe(false)
    expect(w.find('.bandeau').exists()).toBe(false)
  })
  it('sans ligne : état vide ; une technologie s’ouvre par son titre', async () => {
    const vide = { ...L.ecranRattachement.rattachement, lignes: [] }
    expect(monter({ ...L.ecranRattachement, rattachement: vide }).text()).toContain('Aucune technologie à rattacher')
    const w = monter()
    await w.find('tr.ligne button.lien').trigger('click')
    expect(w.emitted('ouvrir')?.[0]).toEqual(['TEC-014'])
  })
  it('aucun séparateur en dur dans les composants du rattachement (correction d’audit n° 2)', () => {
    const sources = import.meta.glob<string>(['../../components/technologies/{RechercheProduit,BlocRattachement,DialogueRattachement}.vue', '../../pages/technologies.vue'], { query: '?raw', import: 'default', eager: true })
    for (const [fichier, texte] of Object.entries(sources)) {
      const gabarit = texte.slice(texte.indexOf('<template>'), texte.indexOf('<style'))
      // Une ligne de texte brut (ni balise, ni attribut, ni expression) ne porte aucun séparateur.
      const brutes = gabarit.split('\n').map((l) => l.trim()).filter((l) => l !== '' && !/^(<|\{\{|[:@#]|v-|\/?>|[a-z-]+=)/.test(l))
      expect(brutes.filter((l) => /[:·(]/.test(l)), fichier).toEqual([])
      // Un texte d'attribut (aria-label, title…) composé à la main par un gabarit de chaîne ne porte pas de séparateur non plus.
      const composes = gabarit.split('\n').filter((l) => /(aria-label|title|placeholder|alt)=/.test(l) && /`[^`]*[:·(][^`]*`/.test(l))
      expect(composes, fichier).toEqual([])
    }
  })
})

describe('page Technologies : compteur « non rattachées »', () => {
  it('le compteur est un bouton bascule de filtre : il pose puis retire `rattachement=non_rattachee` ; le sous-titre le dit', async () => {
    const lu = api(async (c) => (c.startsWith('technologies/ecran') ? L.ecranRattachement : F.technologieNode))
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    const compteur = w.find('.kpi-lien')
    expect(compteur.text()).toContain('5 non rattachées')
    expect(compteur.attributes('aria-pressed')).toBe('false')
    expect(compteur.attributes('aria-label')).toBe('Filtrer le catalogue sur les 5 technologies non rattachées')
    await compteur.trigger('click')
    expect(navigateTo).toHaveBeenCalledWith({ query: expect.objectContaining({ rattachement: 'non_rattachee' }) }, { replace: true })
    const [[{ sousTitre }]] = vi.mocked(definirEcran).mock.calls.slice(-1) as [[{ sousTitre: string }]]
    expect(sousTitre).toMatch(/ · 5 non rattachées$/)
    expect(lu).toHaveBeenCalledWith('technologies/ecran')
  })
  it('filtre posé dans l\'URL : lu avec l\'écran, bouton pressé, un second clic le retire', async () => {
    preparer({ rattachement: 'non_rattachee' })
    const lu = api(async (c) => (c.startsWith('technologies/ecran') ? L.ecranNonRattachees : F.technologieNode))
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    expect(lu).toHaveBeenCalledWith('technologies/ecran?rattachement=non_rattachee')
    expect(w.find('.kpi-lien').attributes('aria-pressed')).toBe('true')
    await w.find('.kpi-lien').trigger('click')
    expect(navigateTo).toHaveBeenCalledWith({ query: expect.not.objectContaining({ rattachement: expect.anything() }) }, { replace: true })
  })
  it('un rattachement relit l’écran', async () => {
    const lu = api(async (c) => (c.startsWith('technologies/ecran') ? L.ecranRattachement : F.technologieNode))
    const w = mount(PageTechnologies, { global: global() })
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Rattacher à apache-tomcat')?.trigger('click')
    await flushPromises()
    expect(lu.mock.calls.filter(([c]) => c.startsWith('technologies/ecran'))).toHaveLength(2)
  })
})

describe('utilitaires du rattachement', () => {
  it('le corps de la commande et l’écho local suivent le choix', () => {
    expect(corpsRattacher('TEC-1', { produit: 'redis', manuel: false })).toEqual({ id: 'TEC-1', produitEndoflife: 'redis', suiviEndoflife: null })
    expect(corpsRattacher('TEC-1', null)).toEqual({ id: 'TEC-1', produitEndoflife: null, suiviEndoflife: null })
    const [l] = L.ecranRattachement.rattachement.lignes
    if (l === undefined) throw new Error('données fictives vides')
    expect(ligneApres(l, { produit: null, manuel: true })).toMatchObject({ etat: 'manuel', suiviEndoflife: 'manuel', produitEndoflife: null })
    expect(ligneApres(l, { produit: 'redis', manuel: false }).fin.enAttente).toBe(true)
    expect(permis.permis).toBe(true)
  })
})
