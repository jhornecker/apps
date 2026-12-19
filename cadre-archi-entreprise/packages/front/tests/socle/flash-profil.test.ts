import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import CarteBlocFlash from '~/components/flash/CarteBlocFlash.vue'
import TuileFlash from '~/components/flash/TuileFlash.vue'
import flash from '~/locales/fr/flash.json'
import budget from '~/locales/fr/budget.json'
import { numberFormats } from '~/i18n/options'
import type { BlocFlash, TuileFlash as Tuile } from '~/utils/flash-profil'
import { largeurBloc } from '~/utils/flash-profil'

/** Les unités du budget portent des espaces insécables : on compare le texte lu avec des espaces simples. */
const simple = (s: string | undefined): string => (s ?? '').replace(/[\u00a0\u202f]/g, ' ')
const i18n = createI18n({ legacy: false, locale: 'fr', messages: { fr: { flash, budget } }, numberFormats, missingWarn: false, fallbackWarn: false })
vi.stubGlobal('useFormat', () => ({ nombre: (n: number) => String(n), date: (iso: string) => iso }))
vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, code: string) => code }))
const NuxtLink = { props: ['to'], template: '<a :href="to"><slot /></a>' }
const global = {
  plugins: [i18n],
  stubs: {
    NuxtLink,
    Carte: { props: ['titre'], template: '<section><h2>{{ titre }}</h2><slot name="action" /><slot /></section>' },
    EtatVide: { props: ['titre'], template: '<p class="vide">{{ titre }}</p>' },
    IdLink: { props: ['id'], template: '<span class="id">{{ id }}</span>' },
    Pill: { props: ['libelle'], template: '<span class="pill">{{ libelle }}</span>' },
    Indicateur: { props: ['libelle', 'valeur', 'precision'], template: '<div class="ind"><b>{{ libelle }}</b><i>{{ valeur }}</i><u>{{ precision }}</u></div>' },
    Tableau: { template: '<div class="tableau" />' },
  },
}

describe('Flash par profil', () => {
  it('une liste affiche ses lignes, leurs pastilles et leurs liens vers l’écran concerné', () => {
    const bloc: BlocFlash = {
      code: 'decisions_en_attente', largeur: 4, lien: { cle: 'tout_voir', chemin: '/decisions' }, type: 'liste',
      lignes: [{ id: 'ADR-031', titre: 'Référentiel client', pastille: { code: 'jours', n: 47, couleur: 'ecart' }, indication: null, lien: { cle: 'arbitrer', chemin: '/fiches/ADR-031' } }],
    }
    const w = mount(CarteBlocFlash, { props: { bloc }, global })
    expect(w.get('h2').text()).toBe('Décisions en attente')
    expect(w.get('.pill').text()).toBe('47 j')
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(['/decisions', '/fiches/ADR-031'])
    expect(w.text()).toContain('Arbitrer')
  })

  it('en lecture seule le lien dit « Consulter » ; un bloc sans ligne montre son état vide', () => {
    const lecture: BlocFlash = { code: 'changements', largeur: 6, lien: null, type: 'liste', lignes: [{ id: 'ADR-035', titre: 'API de lecture', pastille: null, indication: '2026-11-25', lien: { cle: 'consulter', chemin: '/fiches/ADR-035' } }] }
    expect(mount(CarteBlocFlash, { props: { bloc: lecture }, global }).text()).toContain('Consulter')
    const vide: BlocFlash = { code: 'changements', largeur: 6, lien: null, type: 'liste', lignes: [] }
    expect(mount(CarteBlocFlash, { props: { bloc: vide }, global }).get('.vide').text()).toBe('Rien de nouveau depuis votre dernière visite.')
    expect(mount(CarteBlocFlash, { props: { bloc: vide, derniereVisite: '2026-12-09' }, global }).get('.vide').text()).toBe('Rien de nouveau depuis le 2026-12-09.')
  })

  it('une barre est décrite par un texte (segments et nombres), sans style en ligne', () => {
    const bloc: BlocFlash = {
      code: 'qualification', largeur: 5, lien: null, type: 'barres',
      lignes: [{ libelle: 'initiatives', segments: [{ code: 'qualifiees', valeur: 8, couleur: 'conforme' }, { code: 'a_qualifier', valeur: 3, couleur: 'brouillon' }], montants: null, lien: null }],
    }
    const w = mount(CarteBlocFlash, { props: { bloc }, global })
    expect(simple(w.get('svg').attributes('aria-label'))).toBe('8 qualifiées, 3 à qualifier')
    expect(w.html()).not.toContain('style=')
  })

  it('une barre de budget dit ses montants en euros, servis tels quels (aucun découpage de texte)', () => {
    const bloc: BlocFlash = {
      code: 'budget_par_portefeuille', largeur: 5, lien: null, type: 'barres',
      lignes: [{ libelle: 'Digital', segments: [{ code: 'engage', valeur: 400000, couleur: 'accent' }, { code: 'libre', valeur: 600000, couleur: 'neutre' }], montants: { engage: 400000, enveloppe: 1000000 }, lien: null }],
    }
    const w = mount(CarteBlocFlash, { props: { bloc }, global })
    expect(simple(w.get('svg').attributes('aria-label'))).toBe('400 k€ engagé, 600 k€ libre')
    expect(simple(w.get('.detail').text())).toBe('400 k€ sur 1 M€')
  })

  it('la barre de dette est décrite par ses trois nombres ; la flèche des liens est masquée aux lecteurs d’écran', () => {
    const bloc: BlocFlash = { code: 'dette', largeur: 5, lien: { cle: 'consulter', chemin: '/nc' }, type: 'dette', dette: { assumee: 2, subie: 3, enResorption: 1 }, lignes: [] }
    const w = mount(CarteBlocFlash, { props: { bloc }, global })
    expect(simple(w.get('svg').attributes('aria-label'))).toBe('Dette : 2 assumée, 3 subie, 1 en résorption')
    expect(w.get('a [aria-hidden="true"]').text()).toBe('→')
  })

  it('une tuile en pourcentage affiche la valeur servie, sans la recalculer', () => {
    const tuile: Tuile = { code: 'couverture_gaps', valeur: 67, format: 'pourcentage', precision: null, couleur: 'conforme', lien: { cle: 'consulter', chemin: '/capacites' } }
    expect(mount(TuileFlash, { props: { tuile }, global }).get('i').text()).toBe('67 %')
  })

  it('une tuile formate le montant, le pourcentage et la précision que le serveur lui donne', () => {
    const tuile: Tuile = { code: 'budget_engage', valeur: 862000, format: 'euros', sur: 1900000, precision: { code: 'sur_enveloppes', n: 1900000, m: 45 }, couleur: null, lien: { cle: 'budget', chemin: '/budget' } }
    const w = mount(TuileFlash, { props: { tuile }, global })
    expect(w.get('b').text()).toBe('Budget retenu')
    expect(simple(w.get('i').text())).toBe('862 k€')
    expect(w.get('u').text()).toContain('45 %')
    expect(w.get('a').attributes('href')).toBe('/budget')
  })

  it('largeur d’un bloc : bornée entre 4 et 8 colonnes', () => {
    expect([largeurBloc(1), largeurBloc(6), largeurBloc(12)]).toEqual([4, 6, 8])
  })
})
