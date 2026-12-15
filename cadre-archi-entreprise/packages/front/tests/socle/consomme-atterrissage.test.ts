import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import ConsommeAtterrissage from '~/components/fiches/planning-budget/ConsommeAtterrissage.vue'
import { reinitialiserConsommeSimule } from '~/composables/useConsommeSimule'
import { creerI18n } from '~/i18n/options'

const trimestres = ['T1', 'T2', 'T3', 'T4'].map((libelle) => ({ libelle, prevu: 25_000 }))
const texte = (w: { text: () => string }): string => w.text().replaceAll(/\s+/g, ' ').trim()
const monter = () => mount(ConsommeAtterrissage, { props: { id: 'INI-T', titre: 'Portail', dernierNumeroDecision: 41, trimestres, budget: 100_000, peutModifier: true }, global: { plugins: [creerI18n()] }, attachTo: document.body })

describe('bloc « Consommé et atterrissage » (simulé)', () => {
  beforeEach(() => {
    reinitialiserConsommeSimule()
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.show = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
  })
  afterEach(() => { document.body.innerHTML = '' })

  const saisirT1 = async (w: ReturnType<typeof monter>, valeur: string): Promise<void> => {
    await w.get('[data-testid="saisir-releve"]').trigger('click')
    await w.get('[data-testid="consomme-T1"]').setValue(valeur)
    await w.get('[data-testid="enregistrer-releve"]').trigger('click')
  }

  it('sans relevé : atterrissage = budget, aucun bandeau de dépassement', () => {
    const w = monter()
    expect(w.get('[data-testid="atterrissage"]').text()).toContain('100')
    expect(w.find('[data-testid="bandeau-depassement"]').exists()).toBe(false)
  })

  it('T1 à 40 au lieu de 25 : atterrissage 115, dépassement +15 et les deux voies', async () => {
    const w = monter()
    await saisirT1(w, '40')
    expect(w.get('[data-testid="atterrissage"]').text()).toContain('115')
    const bandeau = texte(w.get('[data-testid="bandeau-depassement"]'))
    expect(bandeau).toContain('T1 a consommé 40 k€ au lieu de 25 k€ : +15 k€')
    expect(bandeau).toContain('Moduler les trimestres restants')
    expect(bandeau).toContain('Demander une rallonge')
  })

  it('écran 1 : tuile dernier relevé, états des trimestres, écart à la frappe, total = somme des consommés', async () => {
    const w = monter()
    expect(texte(w.get('[data-testid="dernier-releve"]'))).toContain('—')
    await w.get('[data-testid="saisir-releve"]').trigger('click')
    await w.get('[data-testid="consomme-T1"]').setValue('40')
    expect(w.get('[data-testid="ecart-saisie"]').text()).toBe('+15')
    await w.get('[data-testid="enregistrer-releve"]').trigger('click')
    expect(texte(w.get('[data-testid="dernier-releve"]'))).toMatch(/T1 · 40.*saisi le .* par vous/)
    const lignes = w.findAll('tbody tr').map((r) => texte(r))
    expect(lignes[0]).toContain('clos')
    expect(lignes[1]).toContain('en cours')
    expect(lignes[2]).toContain('à venir')
    expect(w.get('[data-testid="total-consomme"]').text()).toBe('40')
    expect(texte(w.get('[data-testid="detail-atterrissage"]'))).toBe('40 + 75 restants = 115')
    expect(texte(w.get('[data-testid="bandeau-depassement"]'))).toContain('de 15 k€ au total')
  })

  it('écran 3 : barre consommé / restant et légende sous le total', async () => {
    const w = monter()
    await saisirT1(w, '40')
    await w.get('[data-testid="ouvrir-modulation"]').trigger('click')
    for (const q of ['T2', 'T3', 'T4']) await w.get(`[data-testid="modulation-${q}"]`).setValue('20')
    expect(w.findAll('[data-testid="modulation-barre"] i')).toHaveLength(4)
    expect(texte(w.get('[data-testid="modulation-legende"]'))).toBe('Consommé T1 40 · T2 20 · T3 20 · T4 20 = 100 k€')
  })

  it('moduler T2-T4 à 20 : le message passe au vert et le bandeau disparaît', async () => {
    const w = monter()
    await saisirT1(w, '40')
    await w.get('[data-testid="ouvrir-modulation"]').trigger('click')
    await flushPromises()
    for (const q of ['T2', 'T3', 'T4']) await w.get(`[data-testid="modulation-${q}"]`).setValue('20')
    expect(texte(w.get('[data-testid="modulation-message"]'))).toContain('Le dépassement est rattrapé')
    expect(texte(w.get('[data-testid="modulation-atterrissage"]'))).toContain('= 100')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.get('[data-testid="atterrissage"]').text()).toContain('100')
    expect(w.find('[data-testid="bandeau-depassement"]').exists()).toBe(false)
  })

  it('« Étaler » : +15 sur 3 trimestres restants retire 5 à chacun, puis reste modifiable', async () => {
    const w = monter()
    await saisirT1(w, '40')
    await w.get('[data-testid="ouvrir-modulation"]').trigger('click')
    await w.get('[data-testid="modulation-etaler"]').trigger('click')
    for (const q of ['T2', 'T3', 'T4']) expect((w.get(`[data-testid="modulation-${q}"]`).element as HTMLInputElement).value).toBe('20')
    expect(texte(w.get('[data-testid="modulation-message"]'))).toContain('Le dépassement est rattrapé')
    await w.get('[data-testid="modulation-T2"]').setValue('22')
    expect(texte(w.get('[data-testid="modulation-message"]'))).toContain('Il reste 2 k€')
  })

  it('moduler à moitié : il reste un écart rouge et le total n\'est pas atteint', async () => {
    const w = monter()
    await saisirT1(w, '40')
    await w.get('[data-testid="ouvrir-modulation"]').trigger('click')
    await w.get('[data-testid="modulation-T2"]').setValue('20')
    expect(texte(w.get('[data-testid="modulation-message"]'))).toContain('Il reste 10 k€ au-dessus du budget')
  })

  it('rallonge : justification obligatoire, puis en attente ; accordée, le budget retenu passe à 115', async () => {
    const w = monter()
    await saisirT1(w, '40')
    await w.get('[data-testid="ouvrir-rallonge"]').trigger('click')
    await flushPromises()
    expect((w.get('[data-testid="rallonge-montant"]').element as HTMLInputElement).value).toBe('15')
    expect(texte(w.get('[data-testid="rallonge-nouveau"]'))).toBe('115 k€')
    expect(texte(w)).toContain('Rallonge budgétaire · INI-T Portail')
    expect(w.find('[data-testid="rallonge-vers-modulation"]').exists()).toBe(true)
    await w.get('form').trigger('submit')
    expect(w.text()).toContain('Expliquez pourquoi')
    expect(w.find('[data-testid="bandeau-rallonge-attente"]').exists()).toBe(false)
    await w.get('[data-testid="rallonge-justification"]').setValue('Recette plus longue que prévu')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(texte(w.get('[data-testid="bandeau-rallonge-attente"]'))).toContain('DEC-042')
    expect(texte(w.get('[data-testid="bandeau-rallonge-attente"]'))).toMatch(/demandée le .* par vous/)
    expect(texte(w.get('[data-testid="budget-si-accordee"]'))).toBe('100 + 15 = 115 k€ si la rallonge est accordée')
    const cartes = texte(w.get('[data-testid="cartes-comite"]'))
    expect(cartes).toContain('Si le comité accorde')
    expect(cartes).toContain('Si le comité refuse')
    await w.get('[data-testid="ouvrir-decision"]').trigger('click')
    expect(texte(w.get('[data-testid="decision-ouverte"]'))).toContain('Recette plus longue')
    expect(w.find('[data-testid="bandeau-depassement"]').exists()).toBe(false)
    await w.get('[data-testid="accorder"]').trigger('click')
    expect(texte(w)).toContain('budget retenu 115 k€')
    expect(w.get('[data-testid="atterrissage"]').text()).toContain('115')
  })

  it('rallonge refusée : retour aux deux voies, budget inchangé', async () => {
    const w = monter()
    await saisirT1(w, '40')
    await w.get('[data-testid="ouvrir-rallonge"]').trigger('click')
    await w.get('[data-testid="rallonge-justification"]').setValue('Motif')
    await w.get('form').trigger('submit')
    await flushPromises()
    await w.get('[data-testid="refuser"]').trigger('click')
    expect(w.find('[data-testid="bandeau-depassement"]').exists()).toBe(true)
    expect(texte(w)).toContain('le budget retenu reste 100 k€')
  })

  it('un nouveau relevé remplace l\'ancien ; une saisie illisible bloque l\'enregistrement', async () => {
    const w = monter()
    await saisirT1(w, '40')
    await w.get('[data-testid="saisir-releve"]').trigger('click')
    await w.get('[data-testid="consomme-T1"]').setValue('abc')
    expect((w.get('[data-testid="enregistrer-releve"]').element as HTMLButtonElement).disabled).toBe(true)
    await w.get('[data-testid="consomme-T1"]').setValue('25')
    await w.get('[data-testid="enregistrer-releve"]').trigger('click')
    expect(w.find('[data-testid="bandeau-depassement"]').exists()).toBe(false)
  })
})
