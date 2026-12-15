import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FenetreEchange from '~/components/assistant/FenetreEchange.vue'
import { creerI18n } from '~/i18n/options'

// UX-E32 : « Proposer avec l'assistant » ouvre une fenêtre d'échange ; rien ne part avant l'envoi du message.
const monter = (envoyer: (e: { message: string; fichiers: readonly { nom: string; texte: string | null }[] }) => Promise<{ fait: string; manque: readonly string[] }>) =>
  mount(FenetreEchange, { props: { titre: 'Schéma avec l\'assistant', accroche: 'Dites-moi ce que le schéma doit montrer.', envoyer }, global: { plugins: [creerI18n()] }, attachTo: document.body })

describe('FenetreEchange', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.show = function () { this.setAttribute('open', '') }
  })
  afterEach(() => { document.body.innerHTML = '' })

  it('affiche l\'accroche de l\'assistant, n\'appelle rien à l\'ouverture, envoie le message puis montre la réponse', async () => {
    const envoyer = vi.fn(async () => ({ fait: 'brouillon prêt.', manque: ['Relire puis enregistrer.'] }))
    const w = monter(envoyer)
    expect(w.text()).toContain('Dites-moi ce que le schéma doit montrer.')
    expect(envoyer).not.toHaveBeenCalled()
    const envoi = w.findAll('button').find((b) => b.text() === 'Envoyer')
    expect(envoi?.attributes('disabled')).toBeDefined()
    await w.get('textarea').setValue('Montre les flux de paiement')
    await envoi?.trigger('click')
    await flushPromises()
    expect(envoyer).toHaveBeenCalledWith({ message: 'Montre les flux de paiement', fichiers: [] })
    expect(w.text()).toContain('Montre les flux de paiement')
    expect(w.text()).toContain('brouillon prêt.')
    expect(w.text()).toContain('Pour avancer')
    expect(w.text()).toContain('Relire puis enregistrer.')
    expect((w.get('textarea').element as HTMLTextAreaElement).value).toBe('')
  })

  it('même sans rien à signaler, la réponse dit ce qui a été fait et que rien ne manque', async () => {
    const w = monter(async () => ({ fait: 'rien n\'a été proposé.', manque: [] }))
    await w.get('textarea').setValue('x')
    await w.findAll('button').find((b) => b.text() === 'Envoyer')?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Ce que j\'ai fait')
    expect(w.text()).toContain('Rien ne manque')
  })

  it('une erreur de l\'appel est annoncée sans fermer la fenêtre', async () => {
    const w = monter(async () => { throw new Error('boum') })
    await w.get('textarea').setValue('x')
    await w.findAll('button').find((b) => b.text() === 'Envoyer')?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.emitted('ferme')).toBeUndefined()
  })
})
