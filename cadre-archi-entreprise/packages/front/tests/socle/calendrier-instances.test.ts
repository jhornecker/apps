import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import CalendrierInstances from '~/components/instances/CalendrierInstances.vue'
import EcheancesInstances from '~/components/instances/EcheancesInstances.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import { creerI18n } from '~/i18n/options'
import { messages } from '~/i18n/messages'
import type { EcheancesApi, SeanceCalendrier } from '~/utils/agenda'
import { aplatirAgendas } from '~/utils/agenda'
import { dateDeUrl, decalerPeriode, grilleMois, joursAffiches, lundiDe, parJour, semaineTravail, vueDeUrl } from '~/utils/calendrier'
import { useFormat as formatReel } from '~/composables/useFormat'
import { useI18nStatut as statutReel } from '~/composables/useI18nStatut'

const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const i18n = creerI18n()
const global = { plugins: [i18n], stubs: { NuxtLink }, components: { Carte, EtatVide, IdLink, InterrupteurChoix } }

const SEANCES: SeanceCalendrier[] = [
  { id: 'INS-09', titre: 'Comité Finance', date: '2026-12-01', statut: 'planifiee', dureeMin: 60, decisions: 2, pleine: false, typeInstance: 'comite_portefeuille', portefeuille: 'finance' },
  { id: 'REV-2026-09', titre: 'Design authority', date: '2026-12-03', statut: 'ordre_du_jour_valide', dureeMin: 120, decisions: 1, pleine: false, typeInstance: 'revue_architecture', portefeuille: null },
  { id: 'INS-14', titre: 'Comité Data', date: '2026-12-22', statut: 'planifiee', dureeMin: 60, decisions: 0, pleine: false, typeInstance: 'comite_portefeuille', portefeuille: 'data' },
]
const stubs = () => {
  vi.stubGlobal('useFormat', () => {
    const f = formatReel()
    return f
  })
  vi.stubGlobal('useI18nStatut', statutReel)
  vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => c.toUpperCase(), parametrage: computed(() => ({})), charger: async () => undefined }))
  vi.stubGlobal('ref', ref)
}

describe('géométrie du calendrier', () => {
  it('la semaine de travail va du lundi au vendredi ; un week-end montre la semaine suivante', () => {
    expect(semaineTravail('2026-12-03')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
    expect(semaineTravail('2026-11-29')[0]).toBe('2026-11-30')
    expect(semaineTravail('2026-11-28')[0]).toBe('2026-11-30')
    expect(lundiDe('2026-11-29')).toBe('2026-11-23')
  })
  it('la grille du mois est faite de semaines complètes du lundi au dimanche', () => {
    const g = grilleMois('2026-12-15')
    expect(g.every((s) => s.length === 7)).toBe(true)
    expect(g[0]?.[0]?.iso).toBe('2026-11-30')
    expect(g[0]?.[0]?.dansMois).toBe(false)
    expect(g.at(-1)?.at(-1)?.iso).toBe('2027-01-03')
    expect(joursAffiches('mois', '2026-12-15')).toHaveLength(g.length * 7)
    expect(grilleMois('2027-02-10')).toHaveLength(4)
  })
  it('précédent et suivant : une semaine ou un mois, quantième ramené à la fin d\'un mois court', () => {
    expect(decalerPeriode('semaine', '2026-12-03', 1)).toBe('2026-12-10')
    expect(decalerPeriode('semaine', '2026-01-03', -1)).toBe('2025-12-27')
    expect(decalerPeriode('mois', '2026-12-31', 1)).toBe('2027-01-31')
    expect(decalerPeriode('mois', '2026-12-31', -1)).toBe('2026-11-30')
    expect(decalerPeriode('mois', '2027-01-31', 1)).toBe('2027-02-28')
  })
  it('parJour trie par date puis par ID, quel que soit l\'ordre des agendas concaténés', () => {
    const base = { titre: 't', statut: 'planifiee', dureeMin: 60, decisions: 0, pleine: false, typeInstance: 'comite_dsi', portefeuille: null }
    const m = parJour([{ ...base, id: 'INS-20', date: '2026-12-05' }, { ...base, id: 'INS-12', date: '2026-12-05' }, { ...base, id: 'INS-30', date: '2026-12-01' }])
    expect([...m.keys()]).toEqual(['2026-12-01', '2026-12-05'])
    expect(m.get('2026-12-05')?.map((s) => s.id)).toEqual(['INS-12', 'INS-20'])
  })
  it('critères d\'URL : vue et date, avec repli', () => {
    expect(vueDeUrl('mois')).toBe('mois')
    expect(vueDeUrl('autre')).toBe('semaine')
    expect(vueDeUrl(undefined)).toBe('semaine')
    expect(dateDeUrl('2026-12-03', '2026-11-29')).toBe('2026-12-03')
    expect(dateDeUrl('2026-13-45', '2026-11-29')).toBe('2026-11-29')
    expect(dateDeUrl(['x'], '2026-11-29')).toBe('2026-11-29')
  })
  it('range les séances par jour et aplatit les agendas', () => {
    expect(parJour(SEANCES).get('2026-12-03')?.map((s) => s.id)).toEqual(['REV-2026-09'])
    const a = aplatirAgendas([{ typeInstance: 'comite_dsi', portefeuille: null, prochaine: null, seances: [{ id: 'INS-04', titre: 'DSI', date: '2027-01-21', statut: 'planifiee', dureeMin: 120, decisions: 0, pleine: false }] }])
    expect(a).toEqual([{ id: 'INS-04', titre: 'DSI', date: '2027-01-21', statut: 'planifiee', dureeMin: 120, decisions: 0, pleine: false, typeInstance: 'comite_dsi', portefeuille: null }])
  })
})

describe('CalendrierInstances', () => {
  it('semaine : cinq jours, chaque séance est un lien vers sa fiche, le jour du jour est marqué, les dates sont formatées', () => {
    stubs()
    const w = mount(CalendrierInstances, { props: { seances: SEANCES, aujourdhui: '2026-12-01', vue: 'semaine', date: '2026-12-01' }, global })
    expect(w.findAll('.semaine .jour')).toHaveLength(5)
    expect(w.find('.periode').text()).toContain('30 novembre')
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(['/fiches/INS-09', '/fiches/REV-2026-09'])
    expect(w.find('[aria-current="date"]').text()).toContain('mardi 1 décembre')
    expect(w.find('time[datetime="2026-12-03"]').text()).toBe('jeudi 3 décembre')
    expect(w.text()).toContain('Aucune séance')
    expect(w.html()).not.toMatch(/\sstyle=/)
  })
  it('mois : grille du mois, séances dans les cases, navigation et bascule par événements', async () => {
    stubs()
    const w = mount(CalendrierInstances, { props: { seances: SEANCES, aujourdhui: '2026-12-01', vue: 'mois', date: '2026-12-01' }, global })
    expect(w.find('.periode').text()).toBe('décembre 2026')
    expect(w.find('time[datetime="2026-12-22"]').element.closest('li')?.textContent).toContain('INS-14')
    await w.find('button.suivant')?.trigger('click')
    expect(w.emitted('update:date')?.[0]).toEqual(['2027-01-01'])
    await w.findAll('button.bouton')[1]?.trigger('click')
    expect(w.emitted('update:date')?.[1]).toEqual(['2026-12-01'])
    await w.find('button[data-cle="semaine"]').trigger('click')
    expect(w.emitted('update:vue')?.[0]).toEqual(['semaine'])
  })
  it('mois sans séance : le message est dit une fois pour la période ; la navigation a son propre nom accessible', () => {
    stubs()
    const w = mount(CalendrierInstances, { props: { seances: SEANCES, aujourdhui: '2026-12-01', vue: 'mois', date: '2027-02-10' }, global })
    expect(w.findAll('.vide-periode')).toHaveLength(1)
    expect(w.find('.vide-periode').text()).toBe('Aucune séance')
    const noms = w.findAll('[role="group"]').map((g) => g.attributes('aria-label'))
    expect(noms).toContain('Naviguer dans le calendrier')
    expect(new Set(noms).size).toBe(noms.length)
    const avec = mount(CalendrierInstances, { props: { seances: SEANCES, aujourdhui: '2026-12-01', vue: 'mois', date: '2026-12-01' }, global })
    expect(avec.find('.vide-periode').exists()).toBe(false)
  })
  it('les textes viennent des fichiers de langue', () => {
    const fr = messages['fr'] as Record<string, Record<string, unknown>>
    const c = fr['instances']?.['calendrier'] as Record<string, string>
    for (const k of ['titre', 'semaine', 'mois', 'precedent_semaine', 'suivant_semaine', 'precedent_mois', 'suivant_mois', 'aujourdhui', 'planifier']) expect(c[k], k).toBeTruthy()
  })
})

describe('EcheancesInstances', () => {
  const E: EcheancesApi = {
    aujourdhui: '2026-11-29', jusquau: '2026-12-29', horizonJours: 30,
    seances: [{ id: 'INS-09', titre: 'Comité Finance', date: '2026-12-01', statut: 'planifiee', dureeMin: 60, typeInstance: 'comite_portefeuille', portefeuille: 'finance', pleine: true, decisions: [{ id: 'DEC-018', titre: 'Arbitrer le plafond', statut: 'soumise' }] }],
  }
  it('liste les séances en résumé : lien, type, nombre de sujets, séance pleine', () => {
    stubs()
    const w = mount(EcheancesInstances, { props: { echeances: E }, global })
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(['/fiches/INS-09'])
    expect(w.text()).not.toContain('Arbitrer le plafond')
    expect(w.text()).toContain('1 sujet')
    expect(w.text()).toContain('Pleine')
    expect(w.text()).toContain('29/11/2026')
    expect(w.text()).toContain('Échéances des 30 prochains jours')
  })
  it('le nombre de jours vient de l\'horizon du serveur', () => {
    stubs()
    const w = mount(EcheancesInstances, { props: { echeances: { ...E, horizonJours: 14, seances: [] } }, global })
    expect(w.text()).toContain('Échéances des 14 prochains jours')
    expect(w.text()).toContain('dans les 14 prochains jours')
  })
  it('sans séance : état vide', () => {
    stubs()
    const w = mount(EcheancesInstances, { props: { echeances: { ...E, seances: [] } }, global })
    expect(w.text()).toContain('Aucune séance à venir')
  })
})
