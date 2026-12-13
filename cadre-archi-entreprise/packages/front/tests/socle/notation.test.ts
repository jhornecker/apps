import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import BlocARevoir from '~/components/notation/BlocARevoir.vue'
import CarteTimeSvg from '~/components/notation/CarteTimeSvg.vue'
import CelluleNote from '~/components/notation/CelluleNote.vue'
import ChoixNiveau from '~/components/notation/ChoixNiveau.vue'
import ChampCritere from '~/components/notation/ChampCritere.vue'
import LegendeCarteTime from '~/components/notation/LegendeCarteTime.vue'
import OngletNotation from '~/components/notation/OngletNotation.vue'
import PanneauResultat from '~/components/notation/PanneauResultat.vue'
import PanneauxCarteTime from '~/components/notation/PanneauxCarteTime.vue'
import PastilleProvenance from '~/components/notation/PastilleProvenance.vue'
import SyntheseNotation from '~/components/notation/SyntheseNotation.vue'
import TableauCarteTime from '~/components/notation/TableauCarteTime.vue'
import { brouillonDe, parametresApercu } from '~/composables/useNotationBrouillon'
import { creerI18n } from '~/i18n/options'
import PageParc from '~/pages/notation.vue'
import { bulle, RAYON_INCONNU } from '~/utils/carte-time'
import type { LigneParc } from '~/utils/notation'
import * as F from './notation-fixtures'

// UX-E10-L4 (F08, F09) : sorties réelles du serveur sur le parc fictif des maquettes 02 et 06 (`notation-fixtures.ts`, généré et typé par le test des requêtes).
const onglet = F.onglet
const ongletLecteur = F.ongletLecteur
const parc = F.parc
const carte = F.carte
/** Aperçu d'APP-002 avec la santé forcée à 2 (proposée 4). */
const apercuForce = F.apercuForce
const synthese = F.synthese

const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : '#' }, slots['default']?.()) })
const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink }, stubs: { Dialogue: { props: ['titre'], emits: ['ferme', 'soumet'], template: '<div class="dialogue" :data-titre="titre"><slot /><slot name="pied" /></div>' } } })
const ecrire = vi.fn(async () => ({}))
const navigateTo = vi.fn(async () => undefined)

beforeEach(() => {
  ecrire.mockClear()
  navigateTo.mockClear()
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('navigateTo', navigateTo)
  vi.stubGlobal('definirEcran', () => undefined)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
const api = (lire: (c: string) => Promise<unknown>) => vi.stubGlobal('useApi', () => ({ lire: vi.fn(lire), ecrire }))

describe('composants partagés de la notation', () => {
  it('provenance : libellé traduit, auteur et date dans l’infobulle au survol', async () => {
    const w = mount(PastilleProvenance, { props: { provenance: 'saisi', par: 'a.durand', le: '2026-03-18' }, global: global() })
    expect(w.find('.prov.saisi').text()).toBe('Saisi')
    await w.find('.infobulle').trigger('mouseenter')
    expect(w.find('[role="tooltip"]').text()).toContain('a.durand')
    expect(w.find('[role="tooltip"]').text()).toContain('18/03/2026')
    expect(mount(PastilleProvenance, { props: { provenance: 'calcul' }, global: global() }).find('.infobulle').exists()).toBe(false)
  })

  it('choix à trois crans : « — non renseigné » puis les niveaux, radios groupés et libellés ; la saisie remonte le code', async () => {
    const w = mount(ChampCritere, { props: { critere: 'dette', modelValue: 'moyenne', trace: onglet.notation.criteres.dette, modifiable: true }, global: global() })
    const radios = w.findAll('input[type="radio"]')
    expect(radios.map((r) => (r.element as HTMLInputElement).value)).toEqual(['', 'faible', 'moyenne', 'forte'])
    expect(w.find('[role="radiogroup"]').attributes('aria-label')).toBe('dette et vulnérabilités')
    expect(w.find('label.coche').text()).toContain('moyenne')
    expect(w.find('.prov').exists()).toBe(true)
    await radios[3]?.setValue(true)
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['forte'])
    await w.setProps({ modelValue: 'forte' })
    expect(w.find('.prov').exists()).toBe(false)
    const lecture = mount(ChoixNiveau, { props: { modelValue: '', options: [{ valeur: '', titre: '—' }], etiquette: 'x', modifiable: false }, global: global() })
    expect(lecture.find('input').attributes('disabled')).toBeDefined()
  })
})

describe('onglet Notation (F08)', () => {
  it('panneau résultat : options du serveur, motif demandé seulement quand la note est forcée, TIME et priorité de l’aperçu', async () => {
    const brouillon = ref(brouillonDe(onglet))
    const w = mount(PanneauResultat, { props: { apercu: onglet.apercu, modifiable: true, brouillon: brouillon.value }, global: global() })
    expect(w.findAll('#retenue-sante option').map((o) => o.text())).toEqual(['= proposée (4)', 'forcée à 1', 'forcée à 2', 'forcée à 3', 'forcée à 5'])
    expect(w.find('#motif-sante').exists()).toBe(true)
    expect(w.find('#motif-adequation').exists()).toBe(false)
    expect((w.find('#motif-sante').element as HTMLTextAreaElement).value).toBe('Montée de version du socle planifiée en T1 2027 (INI-001)')
    expect(w.text()).toContain('Invest')
    expect(w.text()).toContain('Haute')
    await w.setProps({ apercu: { ...onglet.apercu, sante: { ...onglet.apercu.sante, motifDemande: false } } })
    expect(w.find('#motif-sante').exists()).toBe(false)
  })

  it('bloc à revoir : signaux du serveur, revue planifiée, « Marquer comme revue » écrit ; lecteur : désactivé avec sa raison', async () => {
    api(async () => ({}))
    const w = mount(BlocARevoir, { props: { application: 'APP-002', revue: onglet.notation.revue, signaux: onglet.signaux, horizonMois: 6, geste: onglet.gestes.revue }, global: global() })
    expect(w.text()).toContain('INI-014 livrée le 28/11/2026')
    // M3 : la technologie en clair et les mois qui restent viennent du serveur.
    expect(w.text()).toContain('fin de support Node.js 22 dans 4 mois')
    expect(w.text()).not.toContain('TEC-001')
    expect(w.text()).toContain('prochaine le 18/03/2027')
    await w.find('button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/marquerNotationRevue', 'POST', { id: 'APP-002' })
    expect(w.emitted('change')).toHaveLength(1)
    const l = mount(BlocARevoir, { props: { application: 'APP-002', revue: onglet.notation.revue, signaux: onglet.signaux, horizonMois: 6, geste: ongletLecteur.gestes.revue }, global: global() })
    expect(l.find('button').attributes('aria-disabled')).toBe('true')
    expect(l.find('button').text()).toContain('Ton rôle ne permet pas ce geste.')
  })

  it('brouillon : paramètres de l’aperçu, dernier appel gagnant ; enregistrer envoie une seule commande puis relit la fiche', async () => {
    expect(parametresApercu(brouillonDe(onglet))).toBe('dette=moyenne&stabilite=bonne&completude=partielle&satisfaction=moyenne&contournements=&utilisateurs=1400&architecte=&familles=donnees%3A%2Cintegration%3A%2Cbuild%3A%2Csaas%3A%2Ccode%3A%2Csecurite%3A&sante=3&adequation=proposee')
    vi.useFakeTimers()
    const appels: string[] = []
    api(async (c) => {
      appels.push(c)
      if (c.endsWith('/onglet')) return onglet
      // Le premier aperçu (dette forte) répond après le second : il est ignoré.
      if (c.includes('dette=forte')) { await new Promise((r) => setTimeout(r, 500)); return F.apercuDetteForte }
      return apercuForce
    })
    const w = mount(OngletNotation, { props: { id: 'APP-002', volet: 'technique' }, global: global() })
    await flushPromises()
    expect(w.text()).toContain('INI-014')
    const dette = w.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'forte')
    await dette?.setValue(true)
    await vi.advanceTimersByTimeAsync(300)
    const faible = w.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'faible')
    await faible?.setValue(true)
    await vi.advanceTimersByTimeAsync(300)
    await vi.advanceTimersByTimeAsync(600)
    await flushPromises()
    expect(appels.filter((c) => c.includes('/apercu?'))).toHaveLength(2)
    expect(w.find('[data-proposee="sante"]').text()).toBe('4')
    expect(w.find('#motif-sante').exists()).toBe(true)
    const lectures = appels.filter((c) => c.endsWith('/onglet')).length
    await w.find('textarea[required]').setValue('Avis général')
    await w.find('.pied .bouton.principal').trigger('click')
    await flushPromises()
    expect(ecrire.mock.calls).toEqual([['commandes/noterApplication', 'POST', {
      id: 'APP-002', criticite: 'haute', nombreUtilisateurs: 1400,
      criteres: { dette: 'faible', stabilite: 'bonne', completude: 'partielle', satisfaction: 'moyenne', contournements: null },
      architecte: null,
      familles: ['donnees', 'integration', 'build', 'saas', 'code', 'securite'].map((cible) => ({ cible, avis: null })),
      sante: { choix: '3', motif: 'Montée de version du socle planifiée en T1 2027 (INI-001)' },
      adequation: { choix: 'proposee', motif: null },
    }]])
    expect(appels.filter((c) => c.endsWith('/onglet')).length).toBe(lectures + 1)
  })

  it('lecteur : lecture seule, ni pied d’enregistrement ni ajout de technologie ; assistant désactivé par le rôle', async () => {
    api(async (c) => (c.endsWith('/onglet') ? ongletLecteur : ongletLecteur.apercu))
    const w = mount(OngletNotation, { props: { id: 'APP-002', volet: 'technique' }, global: global() })
    await flushPromises()
    expect(w.find('.pied').exists()).toBe(false)
    expect(w.find('.ajout').exists()).toBe(false)
    expect(w.find('.assistant [data-raison="role"]').exists()).toBe(true)
    expect(w.findAll('input[type="radio"]').every((r) => r.attributes('disabled') !== undefined)).toBe(true)
  })

  it('synthèse : utilisateurs, priorité, notes et motif de la forcée, TIME depuis les notes et décidé par DEC-016 ; « Noter → » ouvre l’onglet', async () => {
    api(async () => synthese)
    const w = mount(SyntheseNotation, { props: { id: 'APP-002' }, global: global() })
    await flushPromises()
    expect(w.text()).toContain('1\u202f400')
    expect(w.text()).toContain('forcée')
    expect(w.text()).not.toContain('Classement TIME')
    const noter = w.findAll('.bouton.principal')
    expect(noter).toHaveLength(2)
    await noter[0]?.trigger('click')
    await noter[1]?.trigger('click')
    expect(w.emitted('noter')).toEqual([['fonctionnelle'], ['technique']])
  })
})

describe('parc (F09)', () => {
  const ligne = (id: string): LigneParc => parc.lignes.find((l) => l.application === id) as LigneParc

  it('page : compteurs, lignes dans l’ordre du serveur, tri par un en-tête relu côté serveur, export ouvert, import ouvert, assistant inactif', async () => {
    const lire = vi.fn(async () => parc)
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    const w = mount(PageParc, { global: global() })
    await flushPromises()
    expect(w.find('.kpis').text()).toContain('10 applications')
    expect(w.findAll('tbody tr').map((tr) => tr.find('.id-link').text()).slice(0, 3)).toEqual(['APP-006', 'APP-002', 'APP-001'])
    expect(w.findAll('[data-raison="assistant_inactif"]')).toHaveLength(1)
    await w.findAll('thead th button').find((b) => b.text().includes('Utilisateurs'))?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('notation/parc?tri=utilisateurs&sens=asc')
  })

  it('case de note : forcée marquée ✎ ; une option proposée s’écrit tout de suite, une forcée demande son motif', async () => {
    api(async () => ({}))
    const w = mount(CelluleNote, { props: { ligne: ligne('APP-002'), axe: 'sante' }, global: global() })
    expect(w.find('.declencheur').text()).toContain('3 ✎')
    await w.find('.declencheur').trigger('click')
    const options = w.findAll('[role="menu"] button')
    expect(options.map((o) => o.text())).toEqual(['= proposée (4)', 'forcée à 1', 'forcée à 2', 'forcée à 3', 'forcée à 5'])
    await options[0]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/retenirNotes', 'POST', { id: 'APP-002', sante: { mode: 'proposee' } })
    await w.find('.declencheur').trigger('click')
    await w.findAll('[role="menu"] button')[1]?.trigger('click')
    await flushPromises()
    expect(w.find('.dialogue').attributes('data-titre')).toContain('à 1')
    const vide = mount(CelluleNote, { props: { ligne: ligne('APP-009'), axe: 'sante' }, global: global() })
    expect(vide.find('.declencheur').text()).toBe('à saisir')
  })
})

describe('carte TIME (F09)', () => {
  it('bulle : rayon du serveur, contour pointillé et rayon fixe si utilisateurs inconnus, rang décalé ; étiquette à gauche en bord droit', () => {
    const p001 = carte.points.find((p) => p.application === 'APP-001')
    const p004 = carte.points.find((p) => p.application === 'APP-004')
    if (!p001 || !p004) throw new Error('fixture')
    expect(bulle(p001).r).toBe(16)
    expect(bulle(p004)).toMatchObject({ r: RAYON_INCONNU, inconnu: true })
    expect(bulle({ ...p001, rang: 1 }).cx).not.toBe(bulle(p001).cx)
    expect(bulle({ ...p004, sante: 5 }).etiquette.ancre).toBe('end')
  })

  it('bulles de la même case (APP-001 et APP-006 en 2 × 2) : écartées autour du centre, sans se couvrir, étiquettes vers l’extérieur', () => {
    const memeCase = carte.points.filter((p) => p.sante === 2 && p.adequation === 2)
    expect(memeCase.map((p) => `${p.application}:${String(p.rang)}`)).toEqual(['APP-001:0', 'APP-006:1'])
    const [a, b] = memeCase.map((p) => bulle(p, carte.points))
    if (!a || !b) throw new Error('fixture')
    // Ni l'une sur l'autre (distance des centres ≥ somme des rayons), ni hors de la case (138 × 84 autour du centre).
    expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeGreaterThanOrEqual(a.r + b.r)
    const centre = bulle({ ...memeCase[0], rang: 0 } as (typeof memeCase)[number])
    for (const x of [a, b]) expect(Math.abs(x.cx - centre.cx)).toBeLessThanOrEqual(40)
    // Rang 0 à gauche, étiquette à gauche ; rang 1 à droite, étiquette à droite : les deux ID restent lisibles.
    expect(a.cx).toBeLessThan(b.cx)
    expect([a.etiquette.ancre, b.etiquette.ancre]).toEqual(['end', 'start'])
    expect(a.etiquette.x).toBeLessThan(a.cx - a.r)
    expect(b.etiquette.x).toBeGreaterThan(b.cx + b.r)
  })

  it('SVG : une bulle par point en lien vers l’onglet Notation, anneau sur l’écart (détail à l’infobulle), point « à revoir », couleur par mode', async () => {
    const w = mount(CarteTimeSvg, { props: { points: carte.points, mode: 'criticite' }, global: global() })
    expect(w.findAll('a.app-lien')).toHaveLength(8)
    const a001 = w.find('[data-app="APP-001"]')
    expect(a001.attributes('href')).toBe('/fiches/APP-001?onglet=notation')
    expect(a001.find('.anneau').exists()).toBe(true)
    expect(a001.find('title').text()).toContain('décidé Migrate')
    expect(a001.find('.ecart-lib').exists()).toBe(false)
    expect(a001.find('.revoir').exists()).toBe(true)
    expect(a001.find('.bulle').classes()).toContain('t-haute')
    expect(w.find('[data-app="APP-004"] .bulle').classes()).toContain('inconnu')
    expect(w.html()).not.toContain('style=')
    await w.setProps({ mode: 'fin' })
    expect(w.find('[data-app="APP-002"] .bulle').classes()).toContain('t-proche')
    await a001.trigger('click')
    expect(navigateTo).toHaveBeenCalledWith('/fiches/APP-001?onglet=notation')
  })

  it('légende, tableau équivalent et panneaux : contenu rendu par le serveur', () => {
    const l = mount(LegendeCarteTime, { props: { legende: carte.legende, mode: 'fin' }, global: global() })
    expect(l.text()).toContain('Fin de support ≤ 2027')
    expect(l.text()).toContain('3\u202f000 utilisateurs')
    // Légende à l'échelle du dessin : à 0,5, la bulle de 3 000 utilisateurs (rayon 30,1) mesure 31,1 px.
    const petite = mount(LegendeCarteTime, { props: { legende: carte.legende, mode: 'fin', echelle: 0.5 }, global: global() })
    expect(petite.findAll('svg.taille').at(-1)?.attributes('width')).toBe('31.1')
    const tab = mount(TableauCarteTime, { props: { points: carte.points, tranches: carte.legende.tranches }, global: global() })
    expect(tab.findAll('tbody tr')).toHaveLength(8)
    expect(tab.text()).toContain('s.o.')
    // m6 : criticité, tranche de fin, marques ✎ et « non décidé » ont leur colonne, comme sur le dessin.
    const ligne006 = tab.findAll('tbody tr').find((tr) => tr.text().includes('APP-006'))
    expect(ligne006?.text()).toContain('Haute')
    expect(ligne006?.text()).toContain('Fin de support ≤ 2027')
    expect(ligne006?.text()).toContain('note forcée ✎')
    const sansDecision = mount(TableauCarteTime, { props: { points: carte.points.map((p) => ({ ...p, decide: null })), tranches: carte.legende.tranches }, global: global() })
    expect(sansDecision.text()).toContain('non décidé')
    const pan = mount(PanneauxCarteTime, { props: { carte }, global: global() })
    expect(pan.text()).toContain('Application mobile terrain')
    expect(pan.text()).toContain('proposée 4, à retenir')
    expect(pan.text()).toContain('Proposé : Eliminate')
    expect(pan.text()).toContain('Décidé : Migrate')
    // Audit M3 : une note proposée par l'assistant pour un axe manquant est celle qu'il reste à retenir.
    const avecAssistant = { ...carte, nonPlacees: carte.nonPlacees.slice(0, 1).map((p) => ({ ...p, manques: [{ axe: 'sante' as const, proposee: null, assistant: null }, { axe: 'adequation' as const, proposee: null, assistant: 4 }] })) }
    const texte = mount(PanneauxCarteTime, { props: { carte: avecAssistant }, global: global() }).text()
    expect(texte).toContain('Manque : Santé technique (aucun critère, pas de saisie à la main)')
    expect(texte).toContain('Adéquation 4 proposée par l\'assistant, à retenir.')
  })
})

