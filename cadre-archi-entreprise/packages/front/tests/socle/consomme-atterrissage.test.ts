import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ConsommeAtterrissage from '~/components/fiches/planning-budget/ConsommeAtterrissage.vue'
import type { LectureAtterrissageApi } from '~/api/budget.types'
import { creerI18n } from '~/i18n/options'
import { transportMemoire } from './transport-memoire'

// Bloc « Consommé et atterrissage » (UX-E36) : lu sur `GET budget/initiatives/:id/landing`, écrit par les commandes ; le front ne calcule que l'aperçu d'une saisie.
const permis = { permis: true, raison: null }
const lecture = (extra: Partial<LectureAtterrissageApi> = {}): LectureAtterrissageApi => ({
  budget: 100_000, consomme: 40_000, atterrissage: 115_000, ecart: 15_000, releves: 1, restants: 3, finProjetee: null,
  trimestres: [
    { trimestre: '2027-T1', prevu: 25_000, module: null, consomme: 40_000, ecart: 15_000, etat: 'clos' },
    { trimestre: '2027-T2', prevu: 25_000, module: null, consomme: null, ecart: null, etat: 'en_cours' },
    { trimestre: '2027-T3', prevu: 25_000, module: null, consomme: null, ecart: null, etat: 'a_venir' },
    { trimestre: '2027-T4', prevu: 25_000, module: null, consomme: null, ecart: null, etat: 'a_venir' },
  ],
  dernierReleve: { trimestre: '2027-T1', euros: 40_000, le: '2027-04-02', par: 'm.martin' },
  etaler: null, trimestreCourant: '2027-T2', rallonge: null,
  gestes: { relever: permis, moduler: permis, demanderRallonge: permis, retirerRallonge: { permis: false, raison: 'aucune_rallonge' } },
  ...extra,
})
let transport: ReturnType<typeof transportMemoire>
const monter = async (l: LectureAtterrissageApi) => {
  transport = transportMemoire({ 'budget/initiatives/INI-T/landing': l, 'objets/INI-T': { objet: { id: 'INI-T' }, empreinte: 'emp-9' } })
  vi.stubGlobal('useApi', () => transport)
  const w = mount(ConsommeAtterrissage, { props: { id: 'INI-T', titre: 'Portail' }, global: { plugins: [creerI18n()] }, attachTo: document.body })
  await flushPromises()
  return w
}
const texte = (w: { text: () => string }): string => w.text().replaceAll(/\s+/g, ' ').trim()

describe('bloc « Consommé et atterrissage » (serveur)', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.show = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
  })
  afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals() })

  it('lit l\'atterrissage servi et propose les deux voies en cas de dépassement', async () => {
    const w = await monter(lecture())
    expect(transport.appels[0]).toMatchObject({ methode: 'GET', chemin: expect.stringContaining('budget/initiatives/INI-T/landing') })
    expect(w.get('[data-testid="atterrissage"]').text()).toContain('115')
    const bandeau = texte(w.get('[data-testid="bandeau-depassement"]'))
    expect(bandeau).toContain('Moduler les trimestres restants')
    expect(bandeau).toContain('Demander une rallonge')
  })

  it('sans dépassement : aucun bandeau', async () => {
    const w = await monter(lecture({ atterrissage: 100_000, ecart: 0, consomme: 25_000 }))
    expect(w.find('[data-testid="bandeau-depassement"]').exists()).toBe(false)
  })

  it('un geste refusé par le serveur n\'est pas proposé', async () => {
    const w = await monter(lecture({ gestes: { relever: { permis: false, raison: 'droit' }, moduler: { permis: false, raison: 'droit' }, demanderRallonge: { permis: false, raison: 'droit' }, retirerRallonge: { permis: false, raison: 'droit' } } }))
    expect(w.find('[data-testid="saisir-releve"]').exists()).toBe(false)
    expect(w.find('[data-testid="ouvrir-modulation"]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-testid="ouvrir-rallonge"]').attributes('disabled')).toBeDefined()
  })

  it('un relevé appelle la commande avec l\'empreinte lue juste avant et le code du trimestre', async () => {
    const w = await monter(lecture({ consomme: 0, atterrissage: 100_000, ecart: 0, releves: 0, dernierReleve: null, trimestres: lecture().trimestres.map((t) => ({ ...t, consomme: null, ecart: null, etat: 'a_venir' as const })) }))
    await w.get('[data-testid="saisir-releve"]').trigger('click')
    await w.get('[data-testid="consomme-T1 2027"]').setValue('40')
    await w.get('[data-testid="enregistrer-releve"]').trigger('click')
    await flushPromises()
    const appel = transport.appels.find((a) => a.chemin === 'commandes/releverConsomme')
    expect(appel?.corps).toMatchObject({ id: 'INI-T', empreinte: 'emp-9', trimestre: '2027-T1', euros: 40_000 })
    expect(w.emitted('change')).toBeTruthy()
  })

  it('une rallonge en attente montre sa décision et le budget qui reste inchangé', async () => {
    const w = await monter(lecture({ rallonge: { decision: 'DEC-050', statut: 'soumise', montant: 15_000, capex: 0, opex: 15_000, justification: 'x', demandeLe: '2027-04-03', demandePar: 'm.martin', budgetSiAccordee: 115_000 } }))
    expect(w.find('[data-testid="bandeau-rallonge-attente"]').exists()).toBe(true)
    expect(w.find('[data-testid="cartes-comite"]').exists()).toBe(true)
  })
})
