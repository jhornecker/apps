/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import BandeauContexte from '~/components/chat/BandeauContexte.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { fournirContextePage, surSaisieEnregistree, useContextePage } from '~/composables/useContextePage'
import { creerI18n } from '~/i18n/options'
import { cleContexte, declarationCampagne, declarationFiche, declarationListe, PAGE_AUTRE } from '~/utils/contexte-page'

// UX-E13-L1, F01 : la page déclare son contexte (fiche, liste, campagne, autre) ; le bandeau le dit ; seul ce qui est déclaré part au serveur.

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = () => ({ plugins: [creerI18n()], components: { IdLink }, stubs })
const texte = (w: { text: () => string }): string => w.text().replace(/\s+/g, ' ')

describe('construction du contexte', () => {
  it('fiche : l\'objet et l\'onglet de l\'URL ; sans onglet, l\'objet seul', () => {
    expect(declarationFiche('INI-007', 'synthese', 'Synthèse').contexte).toEqual({ page: 'fiche', objet: 'INI-007', onglet: 'synthese' })
    expect(declarationFiche('INI-007', '', null).contexte).toEqual({ page: 'fiche', objet: 'INI-007' })
    expect(cleContexte(declarationFiche('INI-007', '', null).vue)).toBe('chat.contexte.fiche_seule')
  })
  it('liste : type, statut et filtres renseignés seulement ; nombre affiché pour le bandeau, jamais envoyé', () => {
    const d = declarationListe({ type: 'initiative', rubrique: 'Initiatives', statut: '', filtres: { portefeuille: '', origine: ' digital ' }, nombre: 12 })
    expect(d.contexte).toEqual({ page: 'liste', type: 'initiative', filtres: { origine: 'digital' } })
    expect(d.vue).toEqual({ genre: 'liste', rubrique: 'Initiatives', nombre: 12, filtres: 1 })
    expect(JSON.stringify(d.contexte)).not.toContain('12')
    expect(declarationListe({ type: 'initiative', rubrique: 'Initiatives', statut: 'brouillon', filtres: {}, nombre: 3 }).contexte).toEqual({ page: 'liste', type: 'initiative', statut: 'brouillon' })
  })
  it('campagne et autre', () => {
    expect(declarationCampagne('EXE-2027-T1').contexte).toEqual({ page: 'campagne', campagne: 'EXE-2027-T1' })
    expect(PAGE_AUTRE.contexte).toEqual({ page: 'autre' })
  })
})

describe('BandeauContexte', () => {
  const avec = (declarer: Parameters<typeof useContextePage>[0]) => {
    const Page = defineComponent({ setup() { useContextePage(declarer); return () => h('div') } })
    const Coque = defineComponent({ setup() { fournirContextePage(); return () => h('div', [h(Page), h(BandeauContexte)]) } })
    return mount(Coque, { global: global() })
  }
  it('fiche : « Contexte utilisé : Fiche INI-007 · onglet Synthèse », l\'ID est un lien', () => {
    const w = avec(() => declarationFiche('INI-007', 'synthese', 'Synthèse'))
    expect(texte(w)).toContain('Contexte utilisé : Fiche INI-007 · onglet Synthèse')
    expect(w.find('a[href="/fiches/INI-007"]').exists()).toBe(true)
    expect(w.find('[role=group], [role=status]').attributes('aria-label')).toBe('Contexte utilisé par l\'assistant')
  })
  it('liste : le nombre affiché au singulier et au pluriel, et les filtres', () => {
    expect(texte(avec(() => declarationListe({ type: 'initiative', rubrique: 'Initiatives', statut: '', filtres: {}, nombre: 11 })))).toContain('Liste Initiatives · 11 affichées')
    expect(texte(avec(() => declarationListe({ type: 'initiative', rubrique: 'Initiatives', statut: '', filtres: {}, nombre: 1 })))).toContain('Liste Initiatives · 1 affichée')
    expect(texte(avec(() => declarationListe({ type: 'initiative', rubrique: 'Initiatives', statut: 'brouillon', filtres: { portefeuille: 'data' }, nombre: 2 })))).toContain('2 affichées · 2 filtres')
  })
  it('campagne, et sans page déclarée : on invite à nommer l\'objet', () => {
    expect(texte(avec(() => declarationCampagne('EXE-2027-T1')))).toContain('Campagne EXE-2027-T1')
    expect(texte(avec(() => null))).toContain('Aucun objet ouvert : nommez l\'objet dans votre demande.')
  })
  it('le contexte suit la page (réactif) et celle qui part ne retire pas celle qui arrive', async () => {
    const onglet = ref('synthese')
    const Fiche = defineComponent({ setup() { useContextePage(() => declarationFiche('INI-007', onglet.value, onglet.value)); return () => h('div') } })
    const Autre = defineComponent({ setup() { useContextePage(() => declarationCampagne('EXE-2027-T1')); return () => h('div') } })
    const montre = ref<'fiche' | 'autre'>('fiche')
    const Coque = defineComponent({ setup() { fournirContextePage(); return () => h('div', [montre.value === 'fiche' ? h(Fiche) : h(Autre), h(BandeauContexte)]) } })
    const w = mount(Coque, { global: global() })
    onglet.value = 'budget'
    await nextTick()
    expect(texte(w)).toContain('onglet budget')
    montre.value = 'autre'
    await nextTick()
    expect(texte(w)).toContain('Campagne EXE-2027-T1')
    montre.value = 'fiche'
    await nextTick()
    expect(texte(w)).toContain('Fiche INI-007')
  })
})

describe('relecture quand l\'assistant enregistre', () => {
  it('seule la page qui affiche l\'objet enregistré se relit', async () => {
    const relues: string[] = []
    let signaler: (o: string) => void = () => undefined
    const Fiche = defineComponent({ props: { id: { type: String, required: true } }, setup(props) {
      surSaisieEnregistree(() => props.id, () => relues.push(props.id))
      return () => h('div')
    } })
    const Signal = defineComponent({ setup() { signaler = useContextePage().signaler; return () => h('div') } })
    const Coque = defineComponent({ setup() {
      fournirContextePage()
      return () => h('div', [h(Signal), h(Fiche, { id: 'INI-007' }), h(Fiche, { id: 'INI-011' })])
    } })
    mount(Coque, { global: global() })
    signaler('INI-011')
    await nextTick()
    expect(relues).toEqual(['INI-011'])
  })
})
