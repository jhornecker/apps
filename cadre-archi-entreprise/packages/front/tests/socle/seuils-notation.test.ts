import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SeuilsNotation from '~/components/parametrage/SeuilsNotation.vue'
import { corpsSeuils, saisieDe } from '~/utils/seuils'
import * as F from './l5-fixtures'
import { api, ecrire, global, preparer, refus } from './l5-commun'

// Seuils de la notation (maquette 08) : aperçu serveur avant d'enregistrer, seules les clés modifiées partent, motif facultatif.
beforeEach(() => {
  preparer()
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const neutre = { ...F.apercuSeuils, apercu: F.apercuSeuils.actuel }
const monter = async (ecran = F.ecranSeuils, apercu = (c: string) => (c.includes('delaiRevueMois=6') ? F.apercuSeuils : c.includes('utilisateursMoyenne=5000') ? F.apercuSeuilsRefus : neutre)) => {
  const lire = api(async (c) => (c.startsWith('parametrage/notation/ecran') ? ecran : apercu(c)))
  const w = mount(SeuilsNotation, { global: global() })
  await flushPromises()
  await vi.advanceTimersByTimeAsync(300)
  await flushPromises()
  return { w, lire }
}
const enregistrer = (w: Awaited<ReturnType<typeof monter>>['w']) => w.findAll('button').find((b) => b.text() === 'Enregistrer')

describe('seuils de la notation', () => {
  it('une saisie relance l’aperçu ; « Enregistrer » envoie la seule clé modifiée et le motif, puis relit', async () => {
    const { w, lire } = await monter()
    expect(enregistrer(w)?.attributes('disabled')).toBeDefined()
    await w.find('[data-cle="delaiRevueMois"]').setValue('6')
    expect(enregistrer(w)?.attributes('disabled')).toBeDefined()
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(lire).toHaveBeenCalledWith(expect.stringContaining('delaiRevueMois=6'))
    // Le chemin n'est écrit qu'une fois (par le client) : la requête de l'écran ne porte que les paramètres.
    expect(lire.mock.calls.every(([c]) => (c as string).split('parametrage/notation/apercu').length <= 2)).toBe(true)
    expect(w.find('[data-cle="aRevoir"]').text()).toBe(`${String(F.apercuSeuils.apercu?.aRevoir)} (+${String(F.apercuSeuils.ecart?.aRevoir)})`)
    expect(w.text()).toContain('1 modification non enregistrée.')
    await w.find('textarea').setValue('Revue semestrielle')
    await enregistrer(w)?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierSeuilsNotation', 'POST', { seuils: { delaiRevueMois: 6 }, motif: 'Revue semestrielle' })
    expect(lire.mock.calls.filter(([c]) => c === 'parametrage/notation/ecran')).toHaveLength(2)
  })
  it('seuils incohérents : l’aperçu dit pourquoi et l’enregistrement reste fermé', async () => {
    const { w } = await monter()
    await w.find('[data-cle="utilisateursMoyenne"]').setValue('5000')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(w.text()).toContain('Le seuil de priorité moyenne doit rester sous celui de priorité haute.')
    expect(w.find('[data-cle="utilisateursMoyenne"]').attributes('aria-invalid')).toBe('true')
    expect(enregistrer(w)?.attributes('disabled')).toBeDefined()
  })
  it('refus du serveur à l’écriture : message affiché', async () => {
    ecrire.mockImplementation(async () => { throw refus('validation', 'seuils_non_modifiables') })
    const { w } = await monter()
    await w.find('[data-cle="delaiRevueMois"]').setValue('6')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    await enregistrer(w)?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('ne peuvent pas être modifiés')
  })
  it('lecteur : champs en lecture, gestes désactivés avec leur raison, pas de motif', async () => {
    const { w } = await monter(F.ecranSeuilsLecteur)
    expect(w.find('[data-cle="delaiRevueMois"]').attributes('readonly')).toBeDefined()
    expect(w.find('input[role="switch"]').attributes('disabled')).toBeDefined()
    expect(w.findAll('[data-raison="role"]')).toHaveLength(3)
    expect(w.find('textarea').exists()).toBe(false)
    expect(w.text()).toContain('Délai de revue 18 mois → 12 mois')
  })
  it('corps : interrupteur endoflife.date seul, sans motif', () => {
    const s = { ...saisieDe(F.ecranSeuils.seuils), synchronisationAuto: false }
    expect(corpsSeuils(s, ['synchronisationAuto'], '  ')).toEqual({ seuils: { synchronisationAuto: false } })
  })
})
