import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref, watch } from 'vue'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { formaterChamp, type OutilsFormat } from '~/utils/fiches/format'
import { actionAjoutLien } from '~/utils/liens'

describe('MenuStatut (un seul composant pour tous les objets)', () => {
  let ecrire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ ecrire }))
    vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (t: string, s: string) => `${t}.${s}` }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const global = { plugins: [creerI18n()], components: { Pill } }
  const monter = (props: Record<string, unknown>) => mount(MenuStatut, { props: { id: 'INI-001', type: 'initiative', statut: 'brouillon', atteignables: ['en_qualification', 'abandonnee'], empreinte: 'e1', ...props }, global, attachTo: document.body })

  it('sans statut atteignable : une simple pastille, pas de bouton', () => {
    const w = monter({ atteignables: [] })
    expect(w.find('button').exists()).toBe(false)
    expect(w.find('.pill').exists()).toBe(true)
    w.unmount()
  })
  it('un clic sur le statut ouvre la liste des statuts disponibles ; Échap la ferme', async () => {
    const w = monter({})
    const bouton = w.find('button.declencheur')
    expect(bouton.attributes('aria-haspopup')).toBe('menu')
    expect(bouton.attributes('aria-expanded')).toBe('false')
    await bouton.trigger('click')
    expect(bouton.attributes('aria-expanded')).toBe('true')
    expect(w.findAll('[role="menuitem"]')).toHaveLength(2)
    await w.find('.menu-statut').trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="menu"]').exists()).toBe(false)
    w.unmount()
  })
  it('choisir un statut appelle changerStatut avec l\'empreinte, puis demande de relire', async () => {
    const w = monter({})
    await w.find('button.declencheur').trigger('click')
    await w.findAll('[role="menuitem"]')[0]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/changerStatut', 'POST', { id: 'INI-001', vers: 'en_qualification', empreinte: 'e1' })
    expect(w.emitted('change')).toHaveLength(1)
    w.unmount()
  })
  it('un refus du serveur est affiché sous le statut, sans relire', async () => {
    ecrire.mockRejectedValueOnce({ statusCode: 422, data: { erreur: { code: 'adr_bloquant_non_tranche' } } })
    const w = monter({})
    await w.find('button.declencheur').trigger('click')
    await w.findAll('[role="menuitem"]')[0]?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('décision d\'architecture bloquante')
    expect(w.emitted('change')).toBeUndefined()
    w.unmount()
  })
})

describe('choix dépendant d\'un autre champ (valeur du lien modifie)', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: vi.fn() }))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('watch', watch)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  it('la valeur proposée suit le champ : matrice TIME ou statut d\'application, remise à zéro au changement', async () => {
    const w = mount(FormulaireCommande, { props: { action: actionAjoutLien('modifie', ['application']), idObjet: 'ADR-001' }, global: { plugins: [creerI18n()], stubs: { ReferenceRecherche: true } }, attachTo: document.body })
    const valeur = w.find('#f-lien_valeur')
    expect(valeur.findAll('option').map((o) => o.text())).toEqual(['Choisir…'])
    await w.find('#f-lien_champ').setValue('time')
    expect(valeur.findAll('option').map((o) => o.text())).toEqual(['Choisir…', 'Tolérer', 'Investir', 'Migrer', 'Éliminer'])
    await valeur.setValue('migrate')
    await w.find('#f-lien_champ').setValue('statut')
    expect((valeur.element as HTMLSelectElement).value).toBe('')
    expect(valeur.findAll('option').map((o) => o.text())).toContain('Cible')
    w.unmount()
  })
})

describe('affichage « Modification » d\'un lien modifie', () => {
  const dico: Record<string, string> = { 'code.lien_champ.time': 'Classement TIME', 'code.lien_valeur.migrate': 'Migrer', 'fiche.valeur_manquante': 'valeur non renseignée' }
  const o: OutilsFormat = { t: (c) => dico[c] ?? c, te: (c) => c in dico, date: String, echeance: String, nombre: String }
  it('« Classement TIME : Migrer » ; un fichier ancien sans valeur le dit', () => {
    expect(formaterChamp({ cle: 'modification', format: 'modification', valeur: 'time|migrate' }, o)).toBe('Classement TIME : Migrer')
    expect(formaterChamp({ cle: 'modification', format: 'modification', valeur: 'time|' }, o)).toBe('Classement TIME : valeur non renseignée')
  })
})
