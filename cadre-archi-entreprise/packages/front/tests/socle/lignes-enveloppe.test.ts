import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import EnveloppeGlobale from '~/components/budget/EnveloppeGlobale.vue'
import EnveloppesPortefeuilles from '~/components/budget/EnveloppesPortefeuilles.vue'
import FenetreEnveloppe from '~/components/budget/FenetreEnveloppe.vue'
import LignesEnveloppe from '~/components/budget/LignesEnveloppe.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'
import type { LectureExerciceApi, LigneEnveloppeApi } from '~/utils/budget'
import { exercice2027 } from './budget-fixtures'

// Saisie des enveloppes en lignes (UX-E04-F21, RG-VEN-01) : libellé, nature (pastille CAPEX / OPEX), montant en k€, « + » et retrait ; le composant annonce la liste
// complète des lignes, jamais un total : le total affiché est celui du serveur.
const K = 1_000
const i18n = creerI18n()
const global = { plugins: [i18n], components: { Carte, EtatVide, Pill, Tableau }, stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const LIGNES: readonly LigneEnveloppeApi[] = [{ libelle: 'Projets', nature: 'capex', montant: 900 * K }, { libelle: null, nature: 'opex', montant: 400 * K }]

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('ref', ref)
})
afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

describe('LignesEnveloppe', () => {
  const monter = (lignes = LIGNES, modifiable = true, total: number | null = 1300 * K) => mount(LignesEnveloppe, { props: { lignes, total, modifiable, nom: 'Enveloppe globale' }, global, attachTo: document.body })

  it('le premier « + » d\'une enveloppe déjà saisie sans ligne reprend son total en ligne CAPEX', async () => {
    const w = monter([], true, 1300 * K)
    await w.get('[data-testid="ajouter"], button.plus, [aria-label*="Ajouter une ligne"]').trigger('click')
    expect(w.emitted('changer')?.[0]).toEqual([[{ libelle: null, nature: 'capex', montant: 1300 * K }, { libelle: null, nature: 'capex', montant: 0 }]])
  })

  it('une ligne par enveloppe : libellé, nature en pastille CAPEX / OPEX, montant en euros ; le total est celui du serveur', () => {
    const w = monter()
    const texte = net(w.text())
    // Libellé et montant se saisissent sur place (champs) ; le libellé par défaut est le repli de la ligne sans libellé.
    const champs = w.findAll('input').map((i) => (i.element as HTMLInputElement).value)
    expect(champs).toContain('Projets')
    expect(champs.map((v) => v.replace(/\s/g, ''))).toContain('900000')
    expect(champs.map((v) => v.replace(/\s/g, ''))).toContain('400000')
    expect(w.findAll('input').map((i) => (i.element as HTMLInputElement).placeholder)).toContain('Ligne 2')
    expect(texte).toContain('CAPEX')
    expect(texte).toContain('OPEX')
    expect(net(w.get('[data-testid="lignes-total"]').text())).toContain('1 300 k€')
  })

  it('« + » ajoute une ligne CAPEX à zéro : la liste complète est annoncée', async () => {
    const w = monter()
    await w.get('[data-testid="ajouter"], button.plus, [aria-label*="Ajouter une ligne"]').trigger('click')
    expect(w.emitted('changer')?.[0]).toEqual([[...LIGNES, { libelle: null, nature: 'capex', montant: 0 }]])
  })

  it('retrait par ligne : la liste sans cette ligne', async () => {
    const w = monter()
    await w.get('[aria-label="Retirer la ligne Projets"]').trigger('click')
    expect(w.emitted('changer')?.[0]).toEqual([[LIGNES[1]]])
  })

  it('le montant se saisit en euros et part tel quel', async () => {
    const w = monter()
    const champ = w.get('[aria-label^="Montant · Projets"]')
    await champ.trigger('click')
    const saisie = w.get('input[aria-label^="Montant · Projets"]')
    await saisie.setValue('950 000')
    await saisie.trigger('blur')
    expect(w.emitted('changer')?.[0]).toEqual([[{ ...LIGNES[0], montant: 950 * K }, LIGNES[1]]])
  })

  it('lecture seule : ni « + », ni retrait', () => {
    const w = monter(LIGNES, false)
    expect(w.find('[aria-label^="Retirer la ligne"]').exists()).toBe(false)
    expect(w.find('[aria-label*="Ajouter une ligne"]').exists()).toBe(false)
  })

  it('sans ligne : l\'état vide dit que tout compte en CAPEX', () => {
    expect(net(monter([], true, 500 * K).text())).toContain('Sans ligne, tout le montant de l\'enveloppe compte en CAPEX')
  })
})

describe('EnveloppeGlobale et fenêtre d\'enveloppe en lignes', () => {
  const lecture = (ventilation: boolean): LectureExerciceApi => {
    const l = exercice2027({ capacite: false })
    return { ...l, exercice: { ...l.exercice, ventilation, enveloppe: 1300 * K, enveloppeLignes: ventilation ? LIGNES : [] } }
  }
  const monterGlobale = (l: LectureExerciceApi) => mount(EnveloppeGlobale, { props: { lecture: l, modifiable: true, campagne: 'Campagne annuelle 2027' }, global, attachTo: document.body })

  it('option désactivée : le champ unique d\'aujourd\'hui (stylo), aucune ligne', () => {
    const w = monterGlobale(lecture(false))
    expect(w.find('[data-testid="lignes-enveloppe"]').exists()).toBe(false)
    expect(w.find('.crayon').exists()).toBe(true)
    expect((w.get('[data-testid="option-ventilation"]').element as HTMLInputElement).checked).toBe(false)
  })

  it('option activée : le tableau de lignes dans la carte, plus de stylo ; un geste envoie les lignes à la commande de l\'exercice', async () => {
    const w = monterGlobale(lecture(true))
    expect(w.find('[data-testid="lignes-enveloppe"]').exists()).toBe(true)
    expect(w.find('.crayon').exists()).toBe(false)
    await w.get('[aria-label="Retirer la ligne Projets"]').trigger('click')
    expect(w.emitted('saisir')?.[0]).toEqual(['definirParametresExercice', { enveloppeLignes: [LIGNES[1]] }])
  })

  it('la case de l\'option envoie `ventilation`', async () => {
    const w = monterGlobale(lecture(false))
    await w.get('[data-testid="option-ventilation"]').setValue(true)
    expect(w.emitted('saisir')?.[0]).toEqual(['definirParametresExercice', { ventilation: true }])
  })

  it('fenêtre d\'un portefeuille : les lignes remplacent le champ unique, chaque geste est annoncé, Valider ferme sans rien envoyer de plus', async () => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(async () => ({})) }))
    const w = mount(FenetreEnveloppe, {
      props: { libelle: 'Digital', enveloppe: 1300 * K, ligne: undefined, trimestre: '2027-T1', ventilation: { lignes: LIGNES, total: 1300 * K, modifiable: true } }, global, attachTo: document.body,
    })
    expect(document.body.querySelector('[data-testid="saisie-enveloppe"]')).toBeNull()
    expect(document.body.querySelector('[data-testid="lignes-enveloppe"]')).not.toBeNull()
    document.body.querySelector<HTMLButtonElement>('[aria-label="Retirer la ligne Ligne 2"]')?.click()
    expect(w.emitted('lignes')?.[0]).toEqual([[LIGNES[0]]])
    expect(w.emitted('valider')).toBeUndefined()
  })

  it('portefeuilles : option activée, la fenêtre ouverte par le stylo saisit les lignes du portefeuille et envoie la commande du portefeuille', async () => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(async () => ({ lignes: [], portefeuilles: [] })) }))
    vi.stubGlobal('onMounted', onMounted)
    vi.stubGlobal('watch', watch)
    const l = lecture(true)
    const avec = { ...l, exercice: { ...l.exercice, portefeuilles: l.exercice.portefeuilles.map((p) => (p.portefeuille === 'digital' ? { ...p, enveloppe: 1300 * K, enveloppeLignes: LIGNES } : p)) } }
    const w = mount(EnveloppesPortefeuilles, { props: { lecture: avec, modifiable: true, libelle: (c: string) => c }, global, attachTo: document.body })
    await w.get('.crayon').trigger('click')
    document.body.querySelector<HTMLButtonElement>('[aria-label="Retirer la ligne Projets"]')?.click()
    expect(w.emitted('saisir')?.[0]).toEqual(['definirParametresPortefeuilleExercice', { portefeuille: 'digital', enveloppeLignes: [LIGNES[1]] }])
  })
})
