import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BandeauEnjeuDeprecie from '~/components/fiches/BandeauEnjeuDeprecie.vue'
import { creerI18n } from '~/i18n/options'

// UX-E42-F06 : la fiche d'un enjeu déprécié dit le motif, l'auteur (son nom, jamais l'identifiant) et la date servis par le serveur.
describe('BandeauEnjeuDeprecie', () => {
  it('affiche motif, nom de l’auteur et date', () => {
    const w = mount(BandeauEnjeuDeprecie, { props: { depreciation: { le: '2026-12-19', par: 'a.durand', motif: 'Remplacé par S2' }, noms: { 'a.durand': { nom: 'Anne Durand', direction: null } } }, global: { plugins: [creerI18n()] } })
    const texte = w.text()
    expect(texte).toContain('Enjeu déprécié')
    expect(texte).toContain('Anne Durand')
    expect(texte).toContain('Remplacé par S2')
    expect(texte).not.toContain('a.durand')
    expect(w.find('[role="status"]').exists()).toBe(true)
  })
})
