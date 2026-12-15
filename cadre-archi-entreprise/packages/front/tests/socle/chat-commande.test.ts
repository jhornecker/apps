import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CarteCommande from '~/components/chat/CarteCommande.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { creerI18n } from '~/i18n/options'
import type { PropositionVueApi } from '~/utils/chat'

// UX-E18-F08 : la carte d'une commande du catalogue proposée par l'assistant. Tout vient du serveur ; seul le clic exécute.
const proposition = (statut: PropositionVueApi['statut'], commande: Partial<NonNullable<PropositionVueApi['commande']>> = {}, extra: Partial<PropositionVueApi> = {}): PropositionVueApi => ({
  id: 'PRO-1', creeLe: '2026-12-13T10:00:00.000Z', expireLe: '2026-12-13T10:30:00.000Z', statut, fondeeSurDonnees: false, synthese: [], resultat: [], erreur: null,
  jeton: statut === 'en_attente' ? 'a'.repeat(48) : null, modifiable: false, collecte: null, modification: null, creation: null, masse: null, prealables: [], raisonAnnulation: null,
  commande: { commande: 'modifierObjet', resume: 'Renommer le portail', sansApercu: false, effets: [], differences: [{ id: 'INI-001', type: 'initiative', titre: 'Portail', nature: 'modification', champs: ['titre'] }], bilan: null, ...commande },
  ...extra,
})
const monter = (p: PropositionVueApi, occupe = false) => mount(CarteCommande, { props: { proposition: p, occupe }, global: { plugins: [creerI18n()], components: { IdLink }, stubs: { IdLink: true } } })

describe('CarteCommande', () => {
  it('en attente : le résumé, l’objet touché et les champs, deux boutons ; seul le clic émet', async () => {
    const w = monter(proposition('en_attente'))
    expect(w.text()).toContain('Renommer le portail')
    expect(w.text()).toContain('Modifié')
    expect(w.text()).toMatch(/titre/i)
    const boutons = w.findAll('button')
    expect(boutons).toHaveLength(2)
    expect(w.emitted('confirmer')).toBeUndefined()
    await boutons[0]?.trigger('click')
    expect(w.emitted('confirmer')).toHaveLength(1)
    await boutons[1]?.trigger('click')
    expect(w.emitted('annuler')).toHaveLength(1)
  })

  it('occupé : boutons désactivés', () => {
    const w = monter(proposition('en_attente'), true)
    for (const b of w.findAll('button')) expect(b.attributes('disabled')).toBeDefined()
  })

  it('sans aperçu : le dit et liste les effets déclarés', () => {
    const w = monter(proposition('en_attente', { sansApercu: true, differences: [], effets: ['Des notifications partiront aux personnes concernées.'] }))
    expect(w.text()).toContain('Aperçu impossible')
    expect(w.text()).toContain('Des notifications partiront')
  })

  it('exécutée : plus de bouton ; en échec : le texte du conflit', () => {
    expect(monter(proposition('executee', { bilan: { statut: 'appliquee', erreur: null } })).findAll('button')).toHaveLength(0)
    const echec = monter(proposition('echec', { bilan: { statut: 'echec', erreur: { code: 'conflit_modification' } } }))
    expect(echec.text()).toContain('L’objet a changé depuis l’aperçu')
    expect(echec.findAll('button')).toHaveLength(0)
  })

  it('un titre piégé est affiché comme du texte, jamais interprété', () => {
    const w = monter(proposition('en_attente', { resume: '<img src=x onerror=alert(1)>' }))
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).toContain('<img src=x')
  })
})
