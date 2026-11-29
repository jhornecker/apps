import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import CelluleChamp from '~/components/socle/CelluleChamp.vue'
import CelluleLien from '~/components/fiches/CelluleLien.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { corpsMiseAJourLien, optionsAttributLien } from '~/utils/liens'

describe('cellules modifiables (tableaux)', () => {
  let ecrire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const global = { plugins: [creerI18n()], components: { Pill } }
  const nc = { id: 'NC-001', type: 'nc', titre: 'Pas de clause', statut: 'ouverte', gravite: 'mineure', source: 'instruction', responsable: 'm.martin', echeance: null } as never

  it('gravité d\'une non-conformité : la pastille s\'ouvre sur les valeurs et enregistre le choix', async () => {
    const w = mount(CelluleChamp, { props: { type: 'nc', objet: nc, modifiable: ['gravite', 'source'], cle: 'gravite', code: 'gravite', libelle: 'Mineure', valeur: 'mineure' }, global, attachTo: document.body })
    await w.find('button.declencheur').trigger('click')
    expect(w.findAll('[role="menuitem"]')).toHaveLength(3)
    await w.findAll('[role="menuitem"]')[2]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierObjet', 'POST', { id: 'NC-001', champs: { gravite: 'majeure' } })
    expect(w.emitted('change')).toHaveLength(1)
    w.unmount()
  })
  it('texte : un clic ouvre la saisie, Entrée enregistre, Échap annule', async () => {
    const w = mount(CelluleChamp, { props: { type: 'nc', objet: nc, modifiable: ['responsable'], cle: 'responsable', libelle: 'm.martin', valeur: 'm.martin' }, global, attachTo: document.body })
    await w.find('button.valeur').trigger('click')
    const input = w.find('input')
    expect((input.element as HTMLInputElement).value).toBe('m.martin')
    await input.setValue('k.leroy')
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierObjet', 'POST', { id: 'NC-001', champs: { responsable: 'k.leroy' } })
    ecrire.mockClear()
    await w.find('button.valeur').trigger('click')
    await w.find('input').setValue('autre')
    await w.find('input').trigger('keydown', { key: 'Escape' })
    expect(w.find('input').exists()).toBe(false)
    expect(ecrire).not.toHaveBeenCalled()
    w.unmount()
  })
  it('non modifiable (rôle, état) : simple texte, aucun bouton', () => {
    const w = mount(CelluleChamp, { props: { type: 'nc', objet: nc, modifiable: [], cle: 'gravite', code: 'gravite', libelle: 'Mineure', valeur: 'mineure' }, global })
    expect(w.find('button').exists()).toBe(false)
    expect(w.text()).toBe('Mineure')
  })
  it('un refus du serveur s\'affiche sous la cellule', async () => {
    ecrire.mockRejectedValueOnce({ statusCode: 409, data: { erreur: { code: 'etat_incompatible' } } })
    const w = mount(CelluleChamp, { props: { type: 'nc', objet: nc, modifiable: ['responsable'], cle: 'responsable', libelle: 'm.martin', valeur: 'm.martin' }, global, attachTo: document.body })
    await w.find('button.valeur').trigger('click')
    await w.find('input').setValue('x')
    await w.find('input').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    w.unmount()
  })
  it('attribut de lien (niveau d\'un gap visé) : un clic propose les valeurs et met le lien à jour avec tous ses attributs', async () => {
    const lien = { type: 'vise', cible: 'G-03', niveau: 'reduit' }
    const w = mount(CelluleLien, { props: { idObjet: 'INI-001', lien, attribut: 'niveau', libelle: 'Réduit', code: 'lien_niveau' }, global, attachTo: document.body })
    await w.find('button.declencheur').trigger('click')
    expect(w.findAll('[role="menuitem"]').map((m) => m.text())).toEqual(['Réduit', 'Contribue'])
    await w.findAll('[role="menuitem"]')[1]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'INI-001', action: 'ajouter', lien: { type: 'vise', cible: 'G-03', niveau: 'contribue' } })
    w.unmount()
  })
  it('options d\'attribut : énumérations et booléens ; les attributs libres ou posés par la séance n\'en ont pas', () => {
    expect(optionsAttributLien('vise', 'niveau')?.options).toEqual(['reduit', 'contribue'])
    expect(optionsAttributLien('decide_pour', 'bloquant')?.options).toEqual(['oui', 'non'])
    expect(optionsAttributLien('inscrit_a', 'issue')).toBeUndefined()
    expect(corpsMiseAJourLien('ADR-001', { type: 'decide_pour', cible: 'INI-001', bloquant: true, requisAvant: null }, 'bloquant', 'non')).toEqual({ id: 'ADR-001', action: 'ajouter', lien: { type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null } })
  })
})
