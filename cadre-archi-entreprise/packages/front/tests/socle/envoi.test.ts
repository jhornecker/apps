import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { creerI18n } from '~/i18n/options'
import { messageErreur } from '~/utils/erreurs'

const global = { plugins: [creerI18n()] }
const refus = (code: string, detail?: string, chemin?: string) => ({ statusCode: 422, data: { erreur: { code, ...(detail === undefined ? {} : { detail }), ...(chemin === undefined ? {} : { chemin }) } } })

const monter = (appel: () => Promise<unknown>, options: { champ?: string; generique?: string } = {}) => {
  let etat!: ReturnType<typeof useEnvoi>
  const composant = defineComponent({ setup() { etat = useEnvoi(options); return () => h('div') } })
  mount(composant, { global })
  return { etat, lancer: () => etat.executer(appel) }
}

describe('useEnvoi (un appel à l\'API, son état et son erreur traduite)', () => {
  it('un appel réussi rend true, laisse l\'erreur vide et remet envoi à false', async () => {
    const { etat, lancer } = monter(async () => 'ok')
    const fini = lancer()
    expect(etat.envoi.value).toBe(true)
    expect(await fini).toBe(true)
    expect(etat.envoi.value).toBe(false)
    expect(etat.erreur.value).toBe('')
  })
  it('un échec rend false et traduit le code d\'erreur', async () => {
    const { etat, lancer } = monter(async () => { throw refus('non_authentifie') })
    expect(await lancer()).toBe(false)
    expect(etat.erreur.value).toBe('Votre session a expiré. Reconnectez-vous.')
    expect(etat.envoi.value).toBe(false)
  })
  it('le détail connu l\'emporte sur le code ; un code inconnu donne le message générique', async () => {
    const detail = monter(async () => { throw refus('validation', 'reunion_requise') })
    await detail.lancer()
    expect(detail.etat.erreur.value).toBe('Renseignez le lien ou l\'identifiant de la réunion.')
    const inconnu = monter(async () => { throw refus('code_que_personne_ne_connait') })
    await inconnu.lancer()
    expect(inconnu.etat.erreur.value).toBe('L\'opération a échoué. Réessayez dans un instant.')
  })
  it('un message de repli propre à l\'écran remplace le générique', async () => {
    const { etat, lancer } = monter(async () => { throw refus('inconnu_ici') }, { generique: 'environnement.erreur' })
    await lancer()
    expect(etat.erreur.value).not.toBe('L\'opération a échoué. Réessayez dans un instant.')
    expect(etat.erreur.value).not.toBe('')
  })
  it('un seul appel à la fois ; un nouvel appel efface l\'erreur précédente', async () => {
    let appels = 0
    let liberer!: () => void
    const { etat } = monter(async () => undefined)
    const premier = etat.executer(async () => { appels += 1; await new Promise<void>((r) => { liberer = r }) })
    expect(await etat.executer(async () => { appels += 1 })).toBe(false)
    liberer()
    expect(await premier).toBe(true)
    expect(appels).toBe(1)
    await etat.executer(async () => { throw refus('non_authentifie') })
    expect(etat.erreur.value).not.toBe('')
    await etat.executer(async () => undefined)
    expect(etat.erreur.value).toBe('')
  })
  it('messageErreur cite le champ fautif dans les messages qui le portent', () => {
    const i18n = creerI18n().global
    const t = (cle: string, p?: Record<string, unknown>): string => i18n.t(cle, p ?? {})
    const te = (cle: string): boolean => i18n.te(cle)
    expect(messageErreur(refus('validation', undefined, 'titre'), t, te)).toContain('titre')
    expect(messageErreur(refus('validation', undefined, 'titre'), t, te, { champ: 'Libellé' })).toContain('Libellé')
  })
})

describe('MessageErreur', () => {
  it('annonce le message (role alert) dans un paragraphe, et ne rend rien quand il est vide', async () => {
    const w = mount(MessageErreur, { props: { message: 'Refusé' } })
    expect(w.find('p.erreur[role="alert"]').text()).toBe('Refusé')
    await w.setProps({ message: '' })
    expect(w.find('[role="alert"]').exists()).toBe(false)
  })
  it('peut se rendre en ligne (span) et porter la classe de l\'écran', () => {
    const w = mount(MessageErreur, { props: { message: 'Refusé', balise: 'span', classe: 'alerte' } })
    expect(w.find('span.erreur.alerte[role="alert"]').exists()).toBe(true)
  })
})
