import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import EtapesExercice from '~/components/budget/EtapesExercice.vue'
import FenetreEnveloppe from '~/components/budget/FenetreEnveloppe.vue'
import { creerI18n } from '~/i18n/options'
import type { LigneEcartEquipesApi } from '~/utils/equipes'

const i18n = creerI18n()
const ligne: LigneEcartEquipesApi = { portefeuille: 'digital', libelle: 'Digital', coutTrimestre: 195_000, equipesSansCout: 0, etpStaffes: 6, coutAnnuel: 780_000, capaciteAnnuelle: null, ecartAnnuel: null, statutAnnuel: 'capacite_non_fixee', capaciteTrimestre: null, ecart: null, statut: 'capacite_non_fixee' }
const lus: string[] = []
/** Faux serveur de l'aperçu : il rend ce que rendrait `GET /equipes/ecart/apercu` (le front ne calcule rien). */
const serveur = (url: string) => {
  lus.push(url)
  const enveloppe = new URLSearchParams(url.split('?')[1]).get('enveloppe')
  if (enveloppe === null) return { ligne: ligne, voyant: 'gris' }
  const ecart = Math.round(Number(enveloppe) / 4) - 195_000
  return { ligne: { ...ligne, capaciteTrimestre: Math.round(Number(enveloppe) / 4), ecart, statut: ecart >= 0 ? 'disponible' : 'depassement' }, voyant: ecart >= 0 ? 'vert' : 'rouge' }
}
beforeEach(() => {
  lus.length = 0
  vi.useFakeTimers()
  vi.stubGlobal('useApi', () => ({ lire: vi.fn(async (url: string) => serveur(url)) }))
})
afterEach(() => { vi.useRealTimers() })
const monter = (enveloppe: number | null, l: LigneEcartEquipesApi | undefined = ligne) =>
  mount(FenetreEnveloppe, { props: { libelle: 'Digital', enveloppe, ligne: l, trimestre: '2027-T3' }, global: { plugins: [i18n] } })
const saisir = async (w: ReturnType<typeof monter>, v: string) => {
  await w.get('[data-testid="saisie-enveloppe"]').setValue(v)
  vi.advanceTimersByTime(300)
  await flushPromises()
}

describe('fenêtre d\'enveloppe : le voyant suit la saisie, calculé par le serveur', () => {
  it('à l\'ouverture, le voyant de l\'enveloppe enregistrée ; puis vert, rouge et gris rendus par l\'aperçu', async () => {
    const w = monter(900_000, { ...ligne, capaciteTrimestre: 225_000, ecart: 30_000, statut: 'disponible' })
    expect(w.get('[data-testid="voyant-enveloppe"]').classes()).toContain('voyant--vert')
    expect(lus).toEqual([])
    await saisir(w, '700000')
    expect(lus.at(-1)).toBe('equipes/ecart/apercu?trimestre=2027-T3&portefeuille=digital&enveloppe=700000')
    expect(w.get('[data-testid="voyant-enveloppe"]').classes()).toContain('voyant--rouge')
    expect(w.text()).toContain('6 ETP')
    await saisir(w, '1000000')
    expect(w.get('[data-testid="voyant-enveloppe"]').classes()).toContain('voyant--vert')
    await saisir(w, '')
    expect(lus.at(-1)).toBe('equipes/ecart/apercu?trimestre=2027-T3&portefeuille=digital')
    expect(w.get('[data-testid="voyant-enveloppe"]').classes()).toContain('voyant--gris')
  })
  it('sans coût d\'équipes connu, le voyant reste gris', () => {
    expect(monter(900_000, { ...ligne, coutTrimestre: null, statut: 'cout_non_renseigne' }).get('[data-testid="voyant-enveloppe"]').classes()).toContain('voyant--gris')
  })
  it('enregistrer annonce l\'enveloppe saisie en euros', async () => {
    const w = monter(null)
    await w.get('[data-testid="saisie-enveloppe"]').setValue('1 000 abc')
    expect(w.get('[data-testid="saisie-enveloppe"]').attributes('aria-invalid')).toBe('true')
    await w.get('[data-testid="saisie-enveloppe"]').setValue('1 000 000,4')
    w.getComponent({ name: 'Dialogue' }).vm.$emit('soumet')
    expect(w.emitted('valider')?.[0]).toEqual([1_000_000])
  })
})

describe('étapes de l\'exercice budgétaire', () => {
  it('quatre étapes, l\'étape courante est marquée, un clic annonce le choix', async () => {
    const w = mount(EtapesExercice, { props: { etape: 'arbitrage' }, global: { plugins: [i18n] } })
    expect(w.findAll('button')).toHaveLength(4)
    expect(w.get('[data-testid="etape-arbitrage"]').attributes('aria-current')).toBe('step')
    expect(w.findAll('.libelle').map((e) => e.text())).toEqual(['Campagnes', 'Enveloppes', 'Arbitrage', 'Clôture et suivi'])
    await w.get('[data-testid="etape-cloture"]').trigger('click')
    expect(w.emitted('choisir')?.[0]).toEqual(['cloture'])
  })
  it('chaque étape affiche son état en sous-titre quand la page le donne', () => {
    const w = mount(EtapesExercice, { props: { etape: 'campagnes', sousTitres: { campagnes: '1 annuelle, 1 de période', enveloppes: '3 498 k€ sur 4 portefeuilles', arbitrage: '3 212 k€ retenus · reste 286 k€', cloture: 'à clôturer en fin d\'exercice' } }, global: { plugins: [i18n] } })
    expect(w.findAll('.sous-titre').map((e) => e.text())).toEqual(['1 annuelle, 1 de période', '3 498 k€ sur 4 portefeuilles', '3 212 k€ retenus · reste 286 k€', 'à clôturer en fin d\'exercice'])
    expect(mount(EtapesExercice, { props: { etape: 'campagnes' }, global: { plugins: [i18n] } }).findAll('.sous-titre')).toHaveLength(0)
  })
})
