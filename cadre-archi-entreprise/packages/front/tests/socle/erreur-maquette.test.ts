import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { creerClientApi } from '~/composables/useApi'
import Erreur from '~/components/socle/Erreur.vue'
import { creerI18n } from '~/i18n/options'
import { messageErreur } from '~/utils/erreurs'
import { CODE_MAQUETTE_NON_DISPONIBLE, ecranIndisponible, oublierIndisponibilite } from '~/utils/indisponible'

describe('écran non simulé en maquette', () => {
  afterEach(() => { oublierIndisponibilite() })
  const refus = (code: string) => (async () => { throw Object.assign(new Error('x'), { statusCode: 404, data: { erreur: { code } } }) }) as never

  it('un appel refusé avec le code de la maquette marque l\'écran, l\'erreur est relancée', async () => {
    const api = creerClientApi(refus(CODE_MAQUETTE_NON_DISPONIBLE))
    await expect(api.lire('initiatives')).rejects.toMatchObject({ statusCode: 404 })
    expect(ecranIndisponible.value).toBe(true)
  })
  it('toute autre erreur laisse le comportement habituel', async () => {
    await expect(creerClientApi(refus('objet_introuvable')).lire('initiatives')).rejects.toBeDefined()
    expect(ecranIndisponible.value).toBe(false)
  })
  it('le composant d\'erreur affiche le message dédié, sans « Réessayer », puis redevient normal', async () => {
    const monter = () => mount(Erreur, { props: { texte: 'Impossible de lire.' }, global: { plugins: [creerI18n()] } })
    expect(monter().text()).toContain('Réessayer')
    ecranIndisponible.value = true
    const w = monter()
    expect(w.text()).toContain('Écran pas encore disponible en maquette')
    expect(w.text()).not.toContain('Réessayer')
    expect(w.text()).not.toContain('Impossible de lire.')
    oublierIndisponibilite()
    expect(monter().text()).toContain('Impossible de lire.')
  })
  it('une écriture non simulée dit « pas encore disponible en maquette », au lieu du message générique', () => {
    const i18n = creerI18n()
    const { t, te } = i18n.global
    const e = { statusCode: 404, data: { erreur: { code: CODE_MAQUETTE_NON_DISPONIBLE } } }
    expect(messageErreur(e, t, te)).toBe('Cette action n\'est pas encore disponible en maquette.')
    expect(messageErreur({ statusCode: 500, data: { erreur: { code: 'inconnu' } } }, t, te)).toBe(t('erreur.generique'))
  })
})
