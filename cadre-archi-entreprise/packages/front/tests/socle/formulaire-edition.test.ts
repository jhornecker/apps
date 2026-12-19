import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import ActionsFiche from '~/components/fiches/ActionsFiche.vue'
import EditeurDescription from '~/components/socle/EditeurDescription.vue'
import FormulaireEdition from '~/components/fiches/FormulaireEdition.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheApi, FicheVue } from '~/utils/fiches/types'

const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink }, components: { Carte } }

const ficheApi = (extra: Record<string, unknown> = {}, modifiable: string[] = ['titre', 'sponsor', 'tags', 'corps']): FicheApi => ({
  objet: {
    id: 'INI-001', type: 'initiative', titre: 'Portail', statut: 'brouillon', categorie: 'evolution', sponsor: null, porteur: 'm.martin', tags: ['a'], corps: 'Texte',
    creePar: 'a.durand', creeLe: '2026-11-20', modifiePar: 'a.durand', modifieLe: '2026-11-28', ...extra,
  },
  sortants: [], entrants: [], modifiable, empreinte: 'emp-1',
})
const fiche = (...args: Parameters<typeof ficheApi>): FicheVue => construireFiche(ficheApi(...args))

let ecrire: ReturnType<typeof vi.fn>
let lire: ReturnType<typeof vi.fn>
beforeEach(() => {
  ecrire = vi.fn(async () => ({}))
  lire = vi.fn(async () => ficheApi())
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
  vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['architecte'] }) }))
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: ['metier', 'technique'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }], erreur: null, source: 'fichier' })), charger: async () => undefined, libelle: (c: string) => c }))
})
afterEach(() => { vi.unstubAllGlobals() })
const monter = (f: FicheVue) => mount(FormulaireEdition, { props: { fiche: f }, global, attachTo: document.body })

describe('FormulaireEdition', () => {
  it('seuls les champs annoncés modifiables sont en saisie ; identifiant, statut, auteur et dates restent en lecture', () => {
    const w = monter(fiche())
    expect(w.find('#e-titre').exists()).toBe(true)
    expect(w.find('#e-sponsor').exists()).toBe(true)
    expect(w.find('#e-categorie').exists()).toBe(false)
    expect(w.find('#e-porteur').exists()).toBe(false)
    // Initiative (UX-E20) : le bloc technique (identifiant, auteur, dates) n'est plus montré dans le formulaire.
    expect(w.find('.figes').exists()).toBe(false)
    expect((w.find('#e-titre').element as HTMLInputElement).value).toBe('Portail')
    expect(w.find('.champ-tags .tag').text()).toContain('a')
    w.unmount()
  })

  it('enregistre ce qui a changé par modifierObjet et le signale', async () => {
    const w = monter(fiche())
    await w.find('#e-titre').setValue('Portail v2')
    await w.find('#e-tags').setValue('b')
    await w.find('#e-tags').trigger('keydown', { key: 'Enter' })
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierObjet', 'POST', { id: 'INI-001', champs: { titre: 'Portail v2', tags: ['a', 'b'] }, empreinte: 'emp-1' })
    expect(w.emitted('enregistre')).toHaveLength(1)
    w.unmount()
  })

  it('saisie non enregistrée : le rechargement est signalé au navigateur ; sans modification, non (rejeu 19/12, D2)', async () => {
    const w = monter(fiche())
    const evt = (): Event => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e }
    expect(evt().defaultPrevented).toBe(false)
    await w.find('#e-titre').setValue('Portail v2')
    expect(evt().defaultPrevented).toBe(true)
    w.unmount()
    expect(evt().defaultPrevented).toBe(false)
  })
  it('rien de changé : message, aucun appel d\'écriture', async () => {
    const w = monter(fiche())
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.text()).toContain('Aucune modification à enregistrer.')
    w.unmount()
  })

  it('champ obligatoire vidé : erreur sous le champ, aucun appel', async () => {
    const w = monter(fiche())
    await w.find('#e-titre').setValue('  ')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.find('#e-titre-erreur').text()).toBe('Ce champ est obligatoire.')
    expect(w.find('#e-titre').attributes('aria-invalid')).toBe('true')
    expect(w.find('#e-titre').attributes('aria-describedby')).toBe('e-titre-erreur')
    expect(document.activeElement).toBe(w.find('#e-titre').element)
    w.unmount()
  })

  it('erreur du serveur sur un champ : affichée sous ce champ, formulaire conservé', async () => {
    ecrire.mockRejectedValueOnce({ statusCode: 400, data: { erreur: { code: 'validation', chemin: 'titre', detail: 'invalide' } } })
    const w = monter(fiche())
    await w.find('#e-titre').setValue('Nouveau')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('#e-titre-erreur').exists()).toBe(true)
    expect(w.emitted('enregistre')).toBeUndefined()
    expect((w.find('#e-titre').element as HTMLInputElement).value).toBe('Nouveau')
    w.unmount()
  })

  it('modification concurrente (modifierObjet) : le serveur refuse par l\'empreinte, message, rien de perdu ; « Enregistrer quand même » réécrit sans empreinte', async () => {
    ecrire.mockRejectedValueOnce({ statusCode: 409, data: { erreur: { code: 'conflit_modification', id: 'INI-001' } } })
    const w = monter(fiche())
    await w.find('#e-titre').setValue('Ma version')
    await w.find('form').trigger('submit')
    await flushPromises()
    // La fiche n'est pas relue.
    expect(lire.mock.calls.filter(([c]) => !String(c).startsWith('objets?type='))).toEqual([])
    expect(w.find('.conflit').text()).toContain('modifié par quelqu\'un d\'autre')
    expect(w.emitted('enregistre')).toBeUndefined()
    expect((w.find('#e-titre').element as HTMLInputElement).value).toBe('Ma version')
    await w.find('.conflit button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/modifierObjet', 'POST', { id: 'INI-001', champs: { titre: 'Ma version' } })
    expect(w.emitted('enregistre')).toHaveLength(1)
    w.unmount()
  })

  it('règle (commande dédiée, sans empreinte) : conflit détecté par la date et l\'auteur, avec le nom de l\'auteur', async () => {
    const regle = (extra: Record<string, unknown> = {}): FicheApi => ({ objet: { id: 'REG-SAAS-02', type: 'regle', titre: 'Clause', statut: 'active', niveau: 'principe', force: 'obligatoire', verification: 'entretien', critere: 'x', applicabilite: [], source: null, corps: '', creePar: 'a', creeLe: '2026-01-01', modifiePar: 'a', modifieLe: '2026-01-02', ...extra }, sortants: [], entrants: [], modifiable: ['titre'], empreinte: 'e' })
    lire.mockResolvedValueOnce(regle({ modifiePar: 'k.leroy', modifieLe: '2026-01-05' }))
    const w = monter(construireFiche(regle()))
    await w.find('#e-titre').setValue('Nouvelle clause')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.find('.conflit').text()).toContain('k.leroy')
    w.unmount()
  })

  it('la description peut être vidée (envoyée comme texte vide, jamais null)', async () => {
    const w = monter(fiche({}, ['titre', 'corps']))
    w.findComponent(EditeurDescription).vm.$emit('update:modelValue', '')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierObjet', 'POST', { id: 'INI-001', champs: { corps: '' }, empreinte: 'emp-1' })
    w.unmount()
  })

  it('Annuler : aucun appel, le parent est prévenu', async () => {
    const w = monter(fiche())
    await w.find('button.secondaire').trigger('click')
    expect(w.emitted('annule')).toHaveLength(1)
    expect(ecrire).not.toHaveBeenCalled()
    w.unmount()
  })

  it('une règle s\'écrit par sa commande dédiée, à plat', async () => {
    const regle: FicheApi = { objet: { id: 'REG-SAAS-02', type: 'regle', titre: 'Clause', statut: 'active', niveau: 'principe', force: 'obligatoire', verification: 'entretien', critere: 'x', applicabilite: [], source: null, corps: '', creePar: 'a', creeLe: '2026-01-01', modifiePar: 'a', modifieLe: '2026-01-02' }, sortants: [], entrants: [], modifiable: ['titre', 'force'] }
    lire.mockResolvedValue(regle)
    const w = monter(construireFiche(regle))
    await w.find('#e-force').setValue('recommandee')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierRegle', 'POST', { id: 'REG-SAAS-02', force: 'recommandee' })
    w.unmount()
  })

  it('un choix facultatif propose « Choisir… » ; un choix obligatoire non', () => {
    const app: FicheApi = { objet: { id: 'APP-001', type: 'application', titre: 'ERP', statut: 'actuelle', nature: 'progiciel', hebergement: 'cloud', criticite: 'haute', time: null, creePar: 'a', creeLe: '2026-01-01', modifiePar: 'a', modifieLe: '2026-01-02' }, sortants: [], entrants: [], modifiable: ['time', 'nature'] }
    const w = monter(construireFiche(app))
    expect(w.find('#e-time').text()).toContain('Choisir…')
    expect(w.find('#e-nature').text()).not.toContain('Choisir…')
    expect(w.find('#e-nature').text()).toContain('Progiciel')
    w.unmount()
  })
})

describe('bouton « Modifier » de la fiche', () => {
  const monterActions = (modifiable: string[] | undefined, enEdition = false) =>
    mount(ActionsFiche, { props: { objet: fiche().brut, ...(modifiable === undefined ? {} : { modifiable }), enEdition }, global: { ...global, stubs: { ...global.stubs, FormulaireCommande: true, IdLink: true } } })
  it('visible quand le serveur annonce des champs modifiables ; absent sinon ou pendant l\'édition', () => {
    expect(monterActions(['titre']).text()).toContain('Modifier')
    expect(monterActions([]).find('button.modifier').exists()).toBe(false)
    expect(monterActions(undefined).find('button.modifier').exists()).toBe(false)
    expect(monterActions(['titre'], true).find('button.modifier').exists()).toBe(false)
  })
  it('pendant l\'édition les autres actions disparaissent ; à la fin, le focus revient sur « Modifier »', async () => {
    const w = mount(ActionsFiche, { props: { objet: fiche().brut, modifiable: ['titre'], enEdition: false }, global: { ...global, stubs: { ...global.stubs, FormulaireCommande: true, IdLink: true } }, attachTo: document.body })
    expect(w.findAll('button').length).toBeGreaterThan(1)
    await w.setProps({ enEdition: true })
    expect(w.findAll('button')).toHaveLength(0)
    await w.setProps({ enEdition: false })
    await flushPromises()
    expect(document.activeElement).toBe(w.find('button.modifier').element)
    w.unmount()
  })
  it('le clic demande le mode édition', async () => {
    const w = monterActions(['titre'])
    await w.find('button.modifier').trigger('click')
    expect(w.emitted('modifier')).toHaveLength(1)
  })
})
