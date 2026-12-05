import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { describe, expect, it, vi } from 'vitest'
import { datetimeFormats, numberFormats } from '~/i18n/options'
import { messages } from '~/i18n/messages'
import { bornesPaliers, hauteurBarre, type VueLicenceApi } from '~/utils/licence'
import { couleurNiveauAlerte } from '~/utils/statuts'

const fr = messages['fr'] as Record<string, Record<string, unknown>>

describe('utilitaires de licence', () => {
  it('hauteur de barre : proportionnelle au maximum, jamais invisible quand non nulle', () => {
    expect(hauteurBarre(0, 10)).toBe(0)
    expect(hauteurBarre(5, 10)).toBe(50)
    expect(hauteurBarre(10, 10)).toBe(100)
    expect(hauteurBarre(1, 1000)).toBe(2)
    expect(hauteurBarre(3, 0)).toBe(0)
  })
  it('bornes des paliers, avec le palier ouvert au-delà du dernier plafond', () => {
    expect(bornesPaliers([25, 50])).toEqual([{ rang: 1, min: 0, plafond: 25 }, { rang: 2, min: 26, plafond: 50 }, { rang: 3, min: 51, plafond: null }])
  })
  it('couleur de gravité', () => {
    expect(couleurNiveauAlerte('avertissement')).toBe('attente')
    expect(couleurNiveauAlerte('information')).toBe('brouillon')
  })
  it('toute alerte et toute gravité ont leur libellé', () => {
    const l = fr['licence'] as Record<string, Record<string, string>>
    expect(['palier_proche', 'hors_paliers', 'donnees_partielles'].filter((a) => !l['alerte']?.[a])).toEqual([])
    expect(['information', 'avertissement'].filter((g) => !l['gravite']?.[g])).toEqual([])
  })
})

const mois = (m: number, nombre: number, encours = false) => ({ mois: `2026-${String(m).padStart(2, '0')}`, jour: `2026-${String(m).padStart(2, '0')}-28`, nombre, palier: nombre > 25 ? 2 : 1, encours })
const VUE: VueLicenceApi = {
  jour: '2026-12-01', fenetreJours: 90, depuis: '2026-09-03', courant: 23, palier: { rang: 1, min: 0, plafond: 25, horsPaliers: false }, paliers: [25, 50, 100],
  historique: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((m) => mois(m, m * 2)).concat([mois(12, 23, true)]),
  alertes: [{ code: 'palier_proche', gravite: 'avertissement', valeur: 23, seuil: 25 }], objetsExamines: 412, objetsIllisibles: 0,
}

const monter = async (lire: (chemin: string) => Promise<unknown>) => {
  vi.stubGlobal('useApi', () => ({ lire }))
  const { default: Composant } = await import('~/components/parametrage/LicenceContributeurs.vue')
  const i18n = createI18n({ legacy: false, locale: 'fr', fallbackLocale: 'fr', messages, datetimeFormats, numberFormats })
  const stubs = { Carte: { props: ['titre'], template: '<section><h2>{{ titre }}</h2><slot /></section>' }, Chargement: { template: '<p>chargement</p>' }, Erreur: { template: '<p role="alert">erreur</p>' }, Pill: { props: ['libelle'], template: '<span class="pill">{{ libelle }}</span>' }, Tableau: { props: ['lignes'], template: '<div class="tableau">{{ lignes.length }}</div>' } }
  const w = mount(Composant, { global: { plugins: [i18n], stubs } })
  await flushPromises()
  return w
}

describe('carte Licence', () => {
  it('affiche le nombre courant, le palier, les paliers, l\'alerte et douze mois, tels que calculés par le serveur', async () => {
    const lire = vi.fn(async () => VUE)
    const w = await monter(lire)
    expect(lire).toHaveBeenCalledWith('licence')
    expect(w.get('[data-testid="licence-courant"]').text()).toBe('23')
    const texte = w.text()
    expect(texte).toContain('Palier 1')
    expect(texte).toContain('0 à 25 contributeurs')
    expect(texte).toContain('101 contributeurs et plus')
    expect(texte).toContain('23 contributeurs actifs sur 25')
    expect(texte).toContain('3 septembre 2026')
    expect(w.findAll('.barres li')).toHaveLength(12)
    expect(w.find('.paliers li.actuel').text()).toContain('Palier 1')
    expect(w.find('.tableau').text()).toBe('12')
  })
  it('hors paliers : pastille dédiée', async () => {
    const w = await monter(async () => ({ ...VUE, courant: 120, palier: { rang: 4, min: 101, plafond: null, horsPaliers: true }, alertes: [{ code: 'hors_paliers', gravite: 'avertissement', valeur: 120, seuil: 100 }] }))
    expect(w.text()).toContain('Au-delà du dernier palier')
    expect(w.text()).toContain('dépasse le dernier palier (100)')
  })
  it('sans alerte : le dit', async () => {
    const w = await monter(async () => ({ ...VUE, alertes: [] }))
    expect(w.text()).toContain('Aucune alerte.')
  })
  it('un refus 403 reste discret ; une autre erreur montre l\'erreur annoncée', async () => {
    expect((await monter(async () => { throw { statusCode: 403 } })).text()).toContain('réservé à l\'administrateur')
    expect((await monter(async () => { throw { statusCode: 502 } })).find('[role="alert"]').exists()).toBe(true)
  })
  it('ne contient aucun texte en dur : tout vient de l\'i18n', async () => {
    const w = await monter(async () => VUE)
    expect(w.html()).not.toMatch(/undefined|licence\./)
  })
})
