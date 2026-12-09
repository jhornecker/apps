import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import AlertesCapacites from '~/components/capacites/AlertesCapacites.vue'
import BlocOrphelines from '~/components/capacites/BlocOrphelines.vue'
import BoutonRattacher from '~/components/capacites/BoutonRattacher.vue'
import BoutonSupprimerCapacite from '~/components/capacites/BoutonSupprimerCapacite.vue'
import CarteCapacites from '~/components/capacites/CarteCapacites.vue'
import DialogueSuppression from '~/components/capacites/DialogueSuppression.vue'
import FilCapacite from '~/components/fiches/FilCapacite.vue'
import EnfantsCapacite from '~/components/fiches/EnfantsCapacite.vue'
import FicheBandeau from '~/components/fiches/FicheBandeau.vue'
import GestesCapacite from '~/components/fiches/GestesCapacite.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'
import { lireErreurApi } from '~/utils/actions'
import { afficheEnArbre } from '~/utils/environnement'
import { estOrphelineBrute, niveauParentAttendu, peutGererCapacites, type CarteApi, type NoeudOrphelinApi } from '~/utils/capacites'
import type { FicheVue } from '~/utils/fiches/types'

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = (extra: Record<string, unknown> = {}) => ({ plugins: [creerI18n()], components: { Carte, Pill, IdLink, EtatVide, ListeGeree, Tableau }, stubs: { ...stubs, ...extra } })
const noeud = (id: string, titre: string, niveau: NoeudOrphelinApi['niveau'], enfants: NoeudOrphelinApi[] = []): NoeudOrphelinApi =>
  ({ id, titre, criticite: null, nbApplications: 0, couverture: 'sans_application', time: null, gapsOuverts: 0, niveau, statut: 'active', enfants })
const ORPHELINES: NoeudOrphelinApi[] = [
  noeud('CAP-40', 'Quartier orphelin', 'quartier', [noeud('CAP-41', 'Îlot du quartier', 'ilot', [noeud('CAP-42', 'Métier du quartier', 'capacite_metier')])]),
  noeud('CAP-43', 'Îlot orphelin', 'ilot'),
]

const sessionAvec = (roles: string[]) => vi.stubGlobal('useSession', () => ({ etat: ref({ roles }), aRole: () => false }))
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: ['metier', 'technique'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }], erreur: null, source: 'fichier' })), charger: async () => undefined, libelle: (c: string) => c }))
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
})
afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

const erreurApi = (statusCode: number, erreur: Record<string, unknown>) => Object.assign(new Error('api'), { statusCode, data: { erreur } })

describe('utilitaires des orphelines', () => {
  it('une orpheline est hors zone et sans parent ; une zone ne l’est jamais', () => {
    expect(estOrphelineBrute({ niveau: 'quartier', parent: null })).toBe(true)
    expect(estOrphelineBrute({ niveau: 'capacite_metier' })).toBe(true)
    expect(estOrphelineBrute({ niveau: 'ilot', parent: 'CAP-02' })).toBe(false)
    expect(estOrphelineBrute({ niveau: 'zone', parent: null })).toBe(false)
    expect(estOrphelineBrute({ niveau: 'initiative' })).toBe(false)
  })
  it('le parent attendu est le niveau immédiatement supérieur', () => {
    expect(niveauParentAttendu('quartier')).toBe('zone')
    expect(niveauParentAttendu('ilot')).toBe('quartier')
    expect(niveauParentAttendu('capacite_metier')).toBe('ilot')
    expect(niveauParentAttendu('zone')).toBeNull()
  })
  it('seul l’architecte gère', () => {
    expect(peutGererCapacites(['architecte'])).toBe(true)
    for (const r of ['decideur', 'porteur', 'lecteur']) expect(peutGererCapacites([r])).toBe(false)
  })
  it('lit les objets bloquants du refus de suppression', () => {
    const e = lireErreurApi(erreurApi(409, { code: 'capacite_referencee', id: 'CAP-02', references: [{ id: 'ENJ-01', type: 'enjeu', lien: 'vise' }, { nimporte: 1 }] }))
    expect(e).toMatchObject({ statut: 409, code: 'capacite_referencee', references: [{ id: 'ENJ-01', type: 'enjeu', lien: 'vise' }] })
  })
})

describe('BlocOrphelines', () => {
  const monter = (peutGerer: boolean) => mount(BlocOrphelines, { props: { orphelines: ORPHELINES, peutGerer }, global: global(), attachTo: document.body })
  it('explique ce qu’est une orpheline et liste racines et sous-arbres, avec un lien d’ID par capacité', () => {
    sessionAvec(['architecte'])
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: async () => ({}) }))
    const w = monter(true)
    expect(w.text()).toContain('Capacités orphelines')
    expect(w.text()).toContain('n\'a plus de parent')
    expect(w.findAll('li.racine')).toHaveLength(2)
    expect(w.text()).toContain('Quartier orphelin')
    expect(w.text()).toContain('Métier du quartier')
    expect(w.text()).toContain('1 enfant direct')
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(expect.arrayContaining(['/fiches/CAP-40', '/fiches/CAP-41', '/fiches/CAP-42', '/fiches/CAP-43']))
    w.unmount()
  })
  it('architecte : « Rattacher à… » et « Supprimer » par orpheline ; lecteur : aucun geste', () => {
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: async () => ({}) }))
    const a = monter(true)
    expect(a.findAll('button.rattacher')).toHaveLength(2)
    expect(a.findAll('button.supprimer')).toHaveLength(2)
    expect(a.find('button.supprimer').attributes('aria-label')).toBe('Supprimer Quartier orphelin')
    a.unmount()
    const l = monter(false)
    expect(l.findAll('button')).toHaveLength(0)
    l.unmount()
  })
})

describe('DialogueSuppression', () => {
  const monter = (cible: { id: string; titre: string; niveau: 'quartier' | 'ilot'; nbEnfants?: number }, api: Record<string, unknown>) => {
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: async () => ({}), ...api }))
    return mount(DialogueSuppression, { props: { cible }, global: global(), attachTo: document.body })
  }
  it('annonce la conséquence : N enfants directs deviendront orphelins (accord singulier et pluriel)', async () => {
    const trois = monter({ id: 'CAP-02', titre: 'Quartier', niveau: 'quartier', nbEnfants: 3 }, {})
    expect(trois.find('[data-test="consequence"]').text()).toContain('3 enfants directs deviendront orphelins')
    trois.unmount()
    const un = monter({ id: 'CAP-02', titre: 'Quartier', niveau: 'quartier', nbEnfants: 1 }, {})
    expect(un.find('[data-test="consequence"]').text()).toContain('1 enfant direct deviendra orphelin')
    un.unmount()
    const zero = monter({ id: 'CAP-02', titre: 'Quartier', niveau: 'quartier', nbEnfants: 0 }, {})
    expect(zero.find('[data-test="consequence"]').text()).toContain('aucun enfant direct')
    zero.unmount()
  })
  it('sans nombre fourni, le lit sur la fiche', async () => {
    const lire = vi.fn(async () => ({ hierarchie: { ancetres: [], enfants: [{ id: 'CAP-30' }, { id: 'CAP-31' }] } }))
    const w = monter({ id: 'CAP-02', titre: 'Quartier', niveau: 'quartier' }, { lire })
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('objets/CAP-02')
    expect(w.find('[data-test="consequence"]').text()).toContain('2 enfants directs deviendront orphelins')
    w.unmount()
  })
  it('confirmer appelle supprimerCapacite puis annonce la suppression', async () => {
    const ecrire = vi.fn(async () => ({ id: 'CAP-02', enfantsDetaches: [] }))
    const w = monter({ id: 'CAP-02', titre: 'Quartier', niveau: 'quartier', nbEnfants: 0 }, { ecrire })
    await w.find('button.danger').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/supprimerCapacite', 'POST', { id: 'CAP-02' })
    expect(w.emitted('supprimee')).toHaveLength(1)
    w.unmount()
  })
  it('refus : liste cliquable des objets qui référencent, sans bouton de confirmation', async () => {
    const ecrire = vi.fn(async () => { throw erreurApi(409, { code: 'capacite_referencee', id: 'CAP-02', references: [{ id: 'ENJ-01', type: 'enjeu', lien: 'vise' }, { id: 'G-03', type: 'gap', lien: 'porte_sur' }] }) })
    const w = monter({ id: 'CAP-02', titre: 'Quartier', niveau: 'quartier', nbEnfants: 2 }, { ecrire })
    await w.find('button.danger').trigger('click')
    await flushPromises()
    const bloc = w.find('[data-test="bloquants"]')
    expect(bloc.text()).toContain('2 objets référencent encore cette capacité')
    expect(bloc.findAll('a').map((a) => a.attributes('href'))).toEqual(['/fiches/ENJ-01', '/fiches/G-03'])
    expect(bloc.text()).toContain('vise cette capacité')
    expect(w.find('button.danger').exists()).toBe(false)
    expect(w.emitted('supprimee')).toBeUndefined()
    w.unmount()
  })
  it('autre erreur : message du code, la confirmation reste possible', async () => {
    const ecrire = vi.fn(async () => { throw erreurApi(403, { code: 'non_autorise', usecase: 'supprimerCapacite' }) })
    const w = monter({ id: 'CAP-02', titre: 'Quartier', niveau: 'quartier', nbEnfants: 0 }, { ecrire })
    await w.find('button.danger').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('rôle')
    expect(w.find('button.danger').exists()).toBe(true)
    w.unmount()
  })
})

describe('BoutonSupprimerCapacite', () => {
  it('ouvre le dialogue de confirmation au clic ; la suppression est annoncée', async () => {
    const ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire }))
    const w = mount(BoutonSupprimerCapacite, { props: { cible: { id: 'CAP-02', titre: 'Quartier', niveau: 'quartier', nbEnfants: 1 } }, global: global(), attachTo: document.body })
    expect(w.findComponent(DialogueSuppression).exists()).toBe(false)
    await w.find('button.supprimer').trigger('click')
    expect(w.findComponent(DialogueSuppression).exists()).toBe(true)
    await w.find('button.danger').trigger('click')
    await flushPromises()
    expect(w.emitted('supprimee')).toHaveLength(1)
    expect(w.findComponent(DialogueSuppression).exists()).toBe(false)
    w.unmount()
  })
})

describe('BoutonRattacher', () => {
  const ReferenceRecherche = { props: ['modelValue', 'types', 'statuts', 'niveaux', 'id'], emits: ['update:modelValue'], template: '<input :id="id" class="parent" @input="$emit(\'update:modelValue\', $event.target.value)">' }
  const monter = (ecrire: unknown, niveau: 'quartier' | 'ilot' | 'capacite_metier' = 'ilot') => {
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire }))
    return mount(BoutonRattacher, { props: { cible: { id: 'CAP-43', titre: 'Îlot orphelin', niveau } }, global: global({ ReferenceRecherche }), attachTo: document.body })
  }
  it('cherche des capacités actives du niveau parent attendu (via niveaux)', async () => {
    const w = monter(vi.fn())
    await w.find('button.rattacher').trigger('click')
    await flushPromises()
    const champ = w.findComponent(ReferenceRecherche)
    expect(champ.props()).toMatchObject({ types: ['capacite'], statuts: ['active'], niveaux: ['quartier'] })
    w.unmount()
    for (const [niveau, attendu] of [['quartier', 'zone'], ['capacite_metier', 'ilot']] as const) {
      const x = monter(vi.fn(), niveau)
      await x.find('button.rattacher').trigger('click')
      await flushPromises()
      expect(x.findComponent(ReferenceRecherche).props('niveaux')).toEqual([attendu])
      x.unmount()
    }
  })
  it('rattache au parent choisi puis annonce `rattachee`', async () => {
    const ecrire = vi.fn(async () => ({}))
    const w = monter(ecrire)
    await w.find('button.rattacher').trigger('click')
    await flushPromises()
    await w.find('input.parent').setValue('CAP-05')
    await w.find('dialog .boutons button:not(.secondaire)').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rattacherCapacite', 'POST', { id: 'CAP-43', parent: 'CAP-05' })
    expect(w.emitted('rattachee')).toHaveLength(1)
    w.unmount()
  })
  it('sans parent choisi : rien n’est envoyé ; refus du serveur : son message s’affiche', async () => {
    const ecrire = vi.fn(async () => { throw erreurApi(400, { code: 'validation', chemin: 'parent', detail: 'parent_niveau' }) })
    const w = monter(ecrire)
    await w.find('button.rattacher').trigger('click')
    await flushPromises()
    await w.find('dialog .boutons button:not(.secondaire)').trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.find('dialog [role="alert"]').text()).toContain('Choisissez un parent')
    await w.find('input.parent').setValue('CAP-01')
    await w.find('dialog .boutons button:not(.secondaire)').trigger('click')
    await flushPromises()
    expect(w.find('dialog [role="alert"]').text()).toContain('niveau attendu')
    expect(w.emitted('rattachee')).toBeUndefined()
    w.unmount()
  })
})

describe('gestes dans la carte, la liste des enfants et la fiche', () => {
  const CARTE_MIN: CarteApi = {
    totaux: { zones: 1, quartiers: 1, ilots: 1, capacitesMetier: 0 }, orphelines: [],
    zones: [{
      id: 'CAP-01', titre: 'Zone', criticite: null, nbApplications: 0, couverture: 'sans_application', time: null, gapsOuverts: 0,
      quartiers: [{
        id: 'CAP-02', titre: 'Quartier', criticite: null, nbApplications: 0, couverture: 'sans_application', time: null, gapsOuverts: 0,
        ilots: [{ id: 'CAP-03', titre: 'Îlot', criticite: null, nbApplications: 0, couverture: 'sans_application', time: null, gapsOuverts: 0, capacitesMetier: [{ id: 'CAP-04', titre: 'Métier', criticite: null, nbApplications: 0, couverture: 'sans_application', time: null, gapsOuverts: 0 }] }],
      }],
    }],
    alertes: { orphelines: [], sansApplication: [], redondances: [], criticiteARisque: [] },
  }
  it('carte : une petite croix « Supprimer » dans le coin de chaque case (zone, quartier, îlot, capacité métier) pour qui peut supprimer ; aucun sinon ; l’annonce remonte', async () => {
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: async () => ({}) }))
    const lecteur = mount(CarteCapacites, { props: { carte: CARTE_MIN, mode: 'couverture' }, global: global() })
    expect(lecteur.findAll('button.croix')).toHaveLength(0)
    const w = mount(CarteCapacites, { props: { carte: CARTE_MIN, mode: 'couverture', peutSupprimer: true }, global: global(), attachTo: document.body })
    expect(w.findAll('button.croix').map((b) => b.attributes('aria-label'))).toEqual(['Supprimer Zone', 'Supprimer Quartier', 'Supprimer Îlot', 'Supprimer Métier'])
    expect(w.findAll('button.supprimer')).toHaveLength(0)
    await w.find('section.quartier button.croix').trigger('click')
    expect(w.find('[data-test="consequence"]').text()).toContain('1 enfant direct deviendra orphelin')
    await w.find('button.danger').trigger('click')
    await flushPromises()
    expect(w.emitted('supprimee')).toHaveLength(1)
    w.unmount()
  })
  it('liste des enfants : « Supprimer » sur chaque ligne pour l’architecte seulement', async () => {
    const monter = (roles: string[]) => {
      sessionAvec(roles)
      vi.stubGlobal('useApi', () => ({ lire: async () => ({ hierarchie: { enfants: [] } }), ecrire: async () => ({}) }))
      return mount(EnfantsCapacite, {
        props: { parent: { id: 'CAP-04', titre: 'Relation client', niveau: 'quartier' }, enfants: [{ id: 'CAP-12', titre: 'Libre-service', niveau: 'ilot', statut: 'active' }, { id: 'CAP-13', titre: 'Prospection', niveau: 'ilot', statut: 'active' }] },
        global: { ...global(), stubs: { ...stubs, IdLink: true, MenuStatut: true } }, attachTo: document.body,
      })
    }
    const lecteur = monter(['lecteur'])
    expect(lecteur.findAll('button.supprimer')).toHaveLength(0)
    lecteur.unmount()
    const w = monter(['architecte'])
    expect(w.findAll('button.supprimer').map((b) => b.attributes('aria-label'))).toEqual(['Supprimer Libre-service', 'Supprimer Prospection'])
    await w.findAll('button.supprimer')[0]?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('CAP-12 · Libre-service')
    w.unmount()
  })
  it('fiche : une orpheline propose « Rattacher à… » et « Supprimer » ; une capacité rattachée seulement « Supprimer » ; un lecteur rien', () => {
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: async () => ({}) }))
    const monter = (roles: string[], parent: unknown) => {
      sessionAvec(roles)
      return mount(GestesCapacite, { props: { capacite: { id: 'CAP-43', titre: 'Îlot orphelin', niveau: 'ilot', parent }, nbEnfants: 2 }, global: global(), attachTo: document.body })
    }
    const orpheline = monter(['architecte'], null)
    expect(orpheline.find('button.rattacher').exists()).toBe(true)
    expect(orpheline.find('button.supprimer').exists()).toBe(true)
    expect(orpheline.text()).toContain('n\'a pas de parent')
    orpheline.unmount()
    const rattachee = monter(['architecte'], 'CAP-02')
    expect(rattachee.find('button.rattacher').exists()).toBe(false)
    expect(rattachee.find('button.supprimer').exists()).toBe(true)
    rattachee.unmount()
    const lecteur = monter(['lecteur'], null)
    expect(lecteur.find('button').exists()).toBe(false)
    lecteur.unmount()
  })
  it('fiche : la pastille « Orpheline » n’apparaît que pour une capacité hors zone sans parent', () => {
    const fiche = (brut: Record<string, unknown>): FicheVue => ({
      id: 'CAP-43', type: 'capacite', titre: 'Îlot orphelin', statut: 'active', bandeau: [], attributs: [], corps: null, sections: [], citePar: [], commentaires: [], piecesJointes: [],
      brut: { id: 'CAP-43', type: 'capacite', titre: 'Îlot orphelin', statut: 'active', ...brut }, modifiable: [], statutsAtteignables: [], empreinte: null, hierarchie: null,
    } as FicheVue)
    vi.stubGlobal('useFormatChamp', () => () => '')
    const stubsBandeau = { ...stubs, IdLink: true, MenuStatut: true, PastilleChamp: true }
    const monter = (brut: Record<string, unknown>) => mount(FicheBandeau, { props: { fiche: fiche(brut) }, global: { ...global(), stubs: stubsBandeau } })
    expect(monter({ niveau: 'ilot', parent: null }).find('[data-test="pastille-orpheline"]').text()).toBe('Orpheline')
    expect(monter({ niveau: 'ilot', parent: 'CAP-02' }).find('[data-test="pastille-orpheline"]').exists()).toBe(false)
    expect(monter({ niveau: 'zone', parent: null }).find('[data-test="pastille-orpheline"]').exists()).toBe(false)
  })
})

describe('alerte « capacités orphelines »', () => {
  it('apparaît avec son compteur et des liens d’ID seulement s’il y en a', () => {
    const base = { sansApplication: [], redondances: [], criticiteARisque: [] }
    const sans = mount(AlertesCapacites, { props: { alertes: { ...base, orphelines: [] } }, global: global() })
    expect(sans.find('[data-test="alerte-orphelines"]').exists()).toBe(false)
    const avec = mount(AlertesCapacites, { props: { alertes: { ...base, orphelines: [{ id: 'CAP-40', titre: 'Quartier orphelin', niveau: 'quartier' }] } }, global: global() })
    const carte = avec.find('[data-test="alerte-orphelines"]')
    expect(carte.text()).toContain('Capacités orphelines')
    expect(carte.find('a').attributes('href')).toBe('/fiches/CAP-40')
  })
})

describe('page Capacités : bloc des orphelines', () => {
  const CARTE_PAGE = (orphelines: NoeudOrphelinApi[]): CarteApi => ({
    totaux: { zones: 1, quartiers: 1 + orphelines.length, ilots: 0, capacitesMetier: 0 }, orphelines,
    zones: [{ id: 'CAP-01', titre: 'Zone', criticite: null, nbApplications: 0, couverture: 'sans_application', time: null, gapsOuverts: 0, quartiers: [] }],
    alertes: { orphelines: orphelines.map((o) => ({ id: o.id, titre: o.titre, niveau: o.niveau })), sansApplication: [], redondances: [], criticiteARisque: [] },
  })
  const monter = async (roles: string[], carte: CarteApi) => {
    const { default: Page } = await import('~/pages/capacites.vue')
    sessionAvec(roles)
    vi.stubGlobal('useApi', () => ({ lire: async () => carte, ecrire: async () => ({}) }))
    const w = mount(Page, { global: { ...global(), stubs: { ...stubs, Chargement: true, Erreur: true, BoutonPlus: true, FormulaireCommande: true } }, attachTo: document.body })
    await flushPromises()
    return w
  }
  it('le bloc n’apparaît que s’il y a des orphelines', async () => {
    const sans = await monter(['architecte'], CARTE_PAGE([]))
    expect(sans.find('[data-test="orphelines"]').exists()).toBe(false)
    sans.unmount()
    const avec = await monter(['architecte'], CARTE_PAGE(ORPHELINES))
    expect(avec.find('[data-test="orphelines"]').exists()).toBe(true)
    expect(avec.find('[data-test="alerte-orphelines"]').text()).toContain('2')
    avec.unmount()
  })
  it('un lecteur voit le bloc mais aucun geste de suppression ni de rattachement', async () => {
    const w = await monter(['lecteur'], CARTE_PAGE(ORPHELINES))
    expect(w.find('[data-test="orphelines"]').exists()).toBe(true)
    expect(w.findAll('button.supprimer')).toHaveLength(0)
    expect(w.findAll('button.rattacher')).toHaveLength(0)
    w.unmount()
  })
  it('l’architecte a les gestes ; après suppression la carte est rechargée', async () => {
    const { default: Page } = await import('~/pages/capacites.vue')
    sessionAvec(['architecte'])
    const lire = vi.fn(async () => CARTE_PAGE(ORPHELINES))
    vi.stubGlobal('useApi', () => ({ lire, ecrire: async () => ({ id: 'CAP-43', enfantsDetaches: [] }) }))
    const w = mount(Page, { global: { ...global(), stubs: { ...stubs, Chargement: true, Erreur: true, BoutonPlus: true, FormulaireCommande: true } }, attachTo: document.body })
    await flushPromises()
    expect(w.findAll('[data-test="orphelines"] button.rattacher')).toHaveLength(2)
    await w.findAll('[data-test="orphelines"] button.supprimer')[1]?.trigger('click')
    await w.find('dialog button.danger').trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenCalledTimes(2)
    w.unmount()
  })
})

describe('fil d’Ariane d’une capacité et arbre des liens', () => {
  const stubLien = { NuxtLink: { props: ['to'], template: `<a :href="to"><slot /></a>` } }
  it('liste les capacités englobantes en liens vers leur fiche, puis la capacité courante', () => {
    const w = mount(FilCapacite, {
      props: { ancetres: [{ id: 'CAP-01', titre: 'Zone', niveau: 'zone', statut: 'active' }, { id: 'CAP-02', titre: 'Quartier', niveau: 'quartier', statut: 'active' }], orpheline: false, titre: 'Métier' },
      global: global(stubLien),
    })
    expect(w.get('nav').attributes('aria-label')).toBe('Capacités englobantes')
    expect(w.findAll('a').map((a) => a.text())).toEqual(['Zone', 'Quartier'])
    expect(w.get('[aria-current="page"]').text()).toBe('Métier')
  })
  it('une orpheline renvoie vers le bloc des capacités orphelines', () => {
    const w = mount(FilCapacite, { props: { ancetres: [], orpheline: true, titre: 'Quartier' }, global: global(stubLien) })
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(['/capacites#orphelines'])
  })
  it('une capacité affiche toujours ses liens en arbre ; les autres types à partir du seuil', () => {
    expect(afficheEnArbre('capacite', 1)).toBe(true)
    expect(afficheEnArbre('regle', 3)).toBe(false)
    expect(afficheEnArbre('regle', 4)).toBe(true)
  })
})
