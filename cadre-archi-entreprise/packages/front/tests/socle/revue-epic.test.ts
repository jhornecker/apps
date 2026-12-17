import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import FicheBandeau from '~/components/fiches/FicheBandeau.vue'
import OngletDecisions from '~/components/fiches/OngletDecisions.vue'
import Carte from '~/components/socle/Carte.vue'
import CelluleChamp from '~/components/socle/CelluleChamp.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import ListeObjets from '~/components/socle/ListeObjets.vue'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'
import { construireFiche } from '~/utils/fiches/construire'

/** Corrections issues de la relecture indépendante de l'epic (front). */
const stubsGlobaux = () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
  vi.stubGlobal('useFormat', () => ({ date: String, echeance: String, nombre: String }))
  vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
  vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['architecte'] }), aRole: () => true }))
  vi.stubGlobal('useRoute', () => ({ query: {}, path: '/' }))
  vi.stubGlobal('useFormatChamp', () => (c: { valeur: unknown }) => String(c.valeur ?? ''))
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: ['metier', 'technique'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }], erreur: null, source: 'fichier' })), charger: async () => undefined, libelle: (c: string) => c }))
  vi.stubGlobal('ref', ref)
}

describe('liste : une modification sur place ne démonte pas le tableau', () => {
  let ecrire: ReturnType<typeof vi.fn>
  let lire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    stubsGlobaux()
    ecrire = vi.fn(async () => ({}))
    lire = vi.fn(async () => [{ id: 'NC-001', type: 'nc', titre: 'Pas de clause', statut: 'ouverte', statutsAtteignables: [], modifiable: ['responsable'], extrait: { regle: 'REG-SAAS-02', concerne: 'INI-001', source: 'instruction', gravite: 'mineure', responsable: 'm.martin', echeance: null } }])
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('navigateTo', vi.fn())
  })
  afterEach(() => { vi.unstubAllGlobals() })
  it('après l\'enregistrement d\'une cellule, la liste est relue sans repasser par « chargement » (tri et filtre gardés)', async () => {
    const w = mount(ListeObjets, { props: { rubrique: 'nc' }, global: { plugins: [creerI18n()], components: { Carte, Tableau, Pill }, stubs: { Chargement: { template: '<div class="chargement" />' }, Erreur: true, EtatVide: true, FormulaireCommande: true } }, attachTo: document.body })
    await flushPromises()
    const tableau = w.find('table')
    expect(tableau.exists()).toBe(true)
    await w.find('button.crayon').trigger('click')
    await w.find('td input').setValue('k.leroy')
    await w.find('td input').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(ecrire).toHaveBeenCalled()
    // Deux lectures de la liste (chargement, puis relecture) et deux lectures de titre pour les identifiants cités (règle, initiative).
    expect(lire).toHaveBeenCalledTimes(4)
    expect(w.find('.chargement').exists()).toBe(false)
    expect(w.find('table').exists()).toBe(true)
    w.unmount()
  })
})

describe('CelluleChamp : un seul envoi', () => {
  beforeEach(stubsGlobaux)
  afterEach(() => { vi.unstubAllGlobals() })
  it('Entrée suivie d\'une perte de focus n\'envoie qu\'une fois', async () => {
    let fin: () => void = () => undefined
    const ecrire = vi.fn(() => new Promise<void>((r) => { fin = r }))
    vi.stubGlobal('useApi', () => ({ ecrire }))
    const nc = { id: 'NC-001', type: 'nc', titre: 'x', statut: 'ouverte', responsable: 'm.martin' } as never
    const w = mount(CelluleChamp, { props: { type: 'nc', objet: nc, modifiable: ['responsable'], cle: 'responsable', libelle: 'm.martin', valeur: 'm.martin' }, global: { plugins: [creerI18n()] }, attachTo: document.body })
    await w.find('button.crayon').trigger('click')
    await w.find('input').setValue('k.leroy')
    await w.find('input').trigger('keydown', { key: 'Enter' })
    await w.find('input').trigger('blur')
    fin()
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    w.unmount()
  })
})

describe('bandeau figé pendant la modification de la fiche', () => {
  beforeEach(() => {
    stubsGlobaux()
    vi.stubGlobal('useApi', () => ({ ecrire: vi.fn() }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const fiche = construireFiche({
    objet: { id: 'INI-007', type: 'initiative', titre: 'x', statut: 'en_instruction', categorie: 'nouveau_produit', classement: 'cible' },
    sortants: [], entrants: [], modifiable: ['categorie'], statutsAtteignables: ['en_arbitrage'], empreinte: 'e1',
  })
  const global = { plugins: [creerI18n()], components: { Pill, MenuStatut }, stubs: { IdLink: true } }
  it('lecture : les pastilles se changent d\'un clic ; en édition : de simples pastilles', () => {
    const lecture = mount(FicheBandeau, { props: { fiche }, global })
    expect(lecture.findAll('button.declencheur').length).toBeGreaterThan(0)
    const edition = mount(FicheBandeau, { props: { fiche, figee: true }, global })
    expect(edition.find('button.declencheur').exists()).toBe(false)
  })
})

describe('menu de statut : le dialogue de motif n\'atteint pas la ligne du tableau', () => {
  beforeEach(stubsGlobaux)
  afterEach(() => { vi.unstubAllGlobals() })
  it('un clic dans le dialogue de motif ne remonte pas (la fiche ne s\'ouvre pas)', async () => {
    vi.stubGlobal('useApi', () => ({ ecrire: vi.fn() }))
    const ligne = vi.fn()
    const w = mount({ components: { MenuStatut }, template: '<table><tbody><tr @click="ligne"><td><MenuStatut id="ADR-001" type="decision" statut="soumise" :atteignables="[\'brouillon\']" /></td></tr></tbody></table>', methods: { ligne } }, { global: { plugins: [creerI18n()], components: { Pill }, stubs: { FormulaireCommande: { template: '<dialog class="dlg"><p class="corps">motif</p></dialog>' } } }, attachTo: document.body })
    await w.find('button.declencheur').trigger('click')
    expect(ligne).toHaveBeenCalledTimes(1) // l'ouverture du menu remonte (le tableau l'ignore : c'est un bouton)
    await w.find('[role="menuitem"]').trigger('click')
    ligne.mockClear()
    await w.find('.corps').trigger('click')
    expect(ligne).not.toHaveBeenCalled()
    w.unmount()
  })
})

describe('select de statut de tâche : la valeur affichée reste celle qui est enregistrée', () => {
  beforeEach(stubsGlobaux)
  afterEach(() => { vi.unstubAllGlobals() })
  it('« abandonnée » (motif demandé) ne laisse pas le select sur une valeur non enregistrée', async () => {
    vi.stubGlobal('useApi', () => ({ ecrire: vi.fn() }))
    const fiche = { id: 'ADR-002', type: 'decision', statut: 'soumise', titre: 'x', sections: [], onglets: [], brut: { trace: [], taches: [{ id: 'T-01', libelle: 'Chiffrer', responsable: 'k', echeance: '2026-12-01', statut: 'todo', revue: null, issue: null, creeLe: '2026-10-20', creePar: 'c', clotureLe: null, cloturePar: null, motif: '' }] } } as never
    const w = mount(OngletDecisions, { props: { fiche }, global: { plugins: [creerI18n()], components: { Carte, EtatVide, Tableau }, stubs: { FormulaireCommande: true } }, attachTo: document.body })
    const select = w.find('select[aria-label="Statut de la tâche T-01"]')
    await select.setValue('abandonnee')
    expect((select.element as HTMLSelectElement).value).toBe('todo')
    w.unmount()
  })
})
