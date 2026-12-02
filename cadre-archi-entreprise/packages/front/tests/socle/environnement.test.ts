import { describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { BRANCHES, brouillonRapide, niveauBranche } from '~/utils/environnement'
import environnement from '~/locales/fr/environnement.json'
import ArbreEnvironnement from '~/components/fiches/ArbreEnvironnement.vue'

const i18n = createI18n({ legacy: false, locale: 'fr', messages: { fr: { environnement } } })

describe('utils/environnement', () => {
  it('prend le pire niveau d\'une branche', () => {
    expect(niveauBranche([])).toBe('neutre')
    expect(niveauBranche(['ok', 'warn'])).toBe('warn')
    expect(niveauBranche(['ok', 'risk', 'warn'])).toBe('risk')
  })
  it('crée un brouillon valide pour un gap et une application', () => {
    expect(brouillonRapide('gap', 'X', 'À compléter')).toMatchObject({ titre: 'X', etatActuel: 'À compléter', etatCible: 'À compléter' })
    expect(brouillonRapide('application', 'Y', 'À compléter')).toMatchObject({ titre: 'Y', nature: 'progiciel' })
  })
  it('déclare six branches', () => {
    expect(BRANCHES.map((b) => b.cle)).toEqual(['gaps', 'nc', 'applications', 'regles', 'decisions', 'dependances'])
  })
})

describe('ArbreEnvironnement', () => {
  const lire = vi.fn(async (c: string) => (c.startsWith('references') ? [{ id: 'G-09', type: 'gap', titre: 'Neuf', statut: 'identifie' }] : { initiative: 'INI-001', modifiable: true, noeuds: [] }))
  const ecrire = vi.fn(async () => ({}))
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  const fiche = { id: 'INI-001', titre: 'Init', sections: [{ cle: 'sortant_vise', sens: 'sortant', colonnes: [], lignes: [{ id: 'G-01', type: 'gap', titre: 'Un', statut: 'identifie', atteignables: [], lien: { type: 'vise', cible: 'G-01', niveau: 'reduit' }, champs: [] }], gerable: { lien: 'vise', cibles: ['gap'] } }] }
  const monter = () => mount(ArbreEnvironnement, { props: { fiche: fiche as never }, global: { plugins: [i18n], stubs: { IdLink: { props: ['id'], template: '<a>{{ id }}</a>' }, SectionLiens: true } } })

  it('déroule une branche et ajoute un lien d\'un clic', async () => {
    const w = monter()
    await flushPromises()
    await w.find('button.tete').trigger('click')
    expect(w.text()).toContain('G-01')
    await w.find('button.plus').trigger('click')
    await flushPromises()
    await w.find('button[aria-label="Ajouter G-09 : Contribue"]').trigger('click')
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'INI-001', action: 'ajouter', lien: { type: 'vise', cible: 'G-09', niveau: 'contribue' } })
    await flushPromises()
    expect(w.emitted('change')).toHaveLength(1)
    expect(w.find('input.filtre').exists()).toBe(false)
    expect(w.text()).toContain('G-01')
  })
})
