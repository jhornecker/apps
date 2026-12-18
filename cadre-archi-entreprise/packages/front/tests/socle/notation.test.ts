import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import BlocARevoir from '~/components/notation/BlocARevoir.vue'
import CarteTimeSvg from '~/components/notation/CarteTimeSvg.vue'
import CelluleNote from '~/components/notation/CelluleNote.vue'
import ChoixNiveau from '~/components/notation/ChoixNiveau.vue'
import ChampCritere from '~/components/notation/ChampCritere.vue'
import ConformiteArchitecture from '~/components/notation/ConformiteArchitecture.vue'
import SchemasApplication from '~/components/notation/SchemasApplication.vue'
import LegendeCarteTime from '~/components/notation/LegendeCarteTime.vue'
import OngletAdequation from '~/components/notation/OngletAdequation.vue'
import PanneauResultat from '~/components/notation/PanneauResultat.vue'
import PanneauxCarteTime from '~/components/notation/PanneauxCarteTime.vue'
import PastilleEtatChamp from '~/components/fiches/PastilleEtatChamp.vue'
import SyntheseNotation from '~/components/notation/SyntheseNotation.vue'
import TableauCarteTime from '~/components/notation/TableauCarteTime.vue'
import { brouillonAdequationDe, saisieAdequationDe } from '~/composables/useAdequationBrouillon'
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
const synthese = F.synthese

const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : '#' }, slots['default']?.()) })
const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink }, stubs: { Dialogue: { props: ['titre'], emits: ['ferme', 'soumet'], template: '<form class="dialogue" :data-titre="titre" @submit.prevent="$emit(\'soumet\')"><slot /><slot name="pied" /></form>' } } })
const ecrire = vi.fn<(c: string, m: string, corps: unknown) => Promise<unknown>>(async () => ({}))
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
    const w = mount(PastilleEtatChamp, { props: { etat: 'saisi', par: 'a.durand', le: '2026-03-18', origine: 'assistant' }, global: global() })
    expect(w.find('.etat-champ--saisi').text()).toBe('Saisi')
    await w.find('.infobulle').trigger('mouseenter')
    expect(w.find('[role="tooltip"]').text()).toContain('a.durand')
    expect(w.find('[role="tooltip"]').text()).toContain('18/03/2026')
    expect(w.find('[role="tooltip"]').text()).toContain('assistant')
    expect(mount(PastilleEtatChamp, { props: { etat: 'calcule' }, global: global() }).find('.infobulle').exists()).toBe(false)
  })

  it('la provenance d\'un critère montre le nom de l\'auteur (annuaire), l\'identifiant à défaut', async () => {
    const noms = { 'a.durand': { nom: 'Camille Durand', direction: null } }
    const trace = { valeur: 'moyenne', provenance: 'saisi' as const, par: 'a.durand', le: '2026-03-18' }
    const avec = mount(ChampCritere, { props: { critere: 'dette', modelValue: 'moyenne', trace, modifiable: true, noms }, global: global() })
    expect(avec.find('.auteur').text()).toContain('Camille Durand')
    expect(avec.find('.auteur').text()).not.toContain('a.durand')
    await avec.find('.infobulle').trigger('mouseenter')
    expect(avec.find('[role="tooltip"]').text()).toContain('Camille Durand')
    const sans = mount(ChampCritere, { props: { critere: 'dette', modelValue: 'moyenne', trace, modifiable: true }, global: global() })
    expect(sans.find('.auteur').text()).toContain('a.durand')
  })

  it('choix à trois crans : « — non renseigné » puis les niveaux, radios groupés et libellés ; la saisie remonte le code', async () => {
    const w = mount(ChampCritere, { props: { critere: 'dette', modelValue: 'moyenne', trace: onglet.notation.criteres.dette, modifiable: true }, global: global() })
    const radios = w.findAll('input[type="radio"]')
    expect(radios.map((r) => (r.element as HTMLInputElement).value)).toEqual(['', 'faible', 'moyenne', 'forte'])
    expect(w.find('[role="radiogroup"]').attributes('aria-label')).toBe('dette et vulnérabilités')
    expect(w.find('label.coche').text()).toContain('moyenne')
    expect(w.find('.etat-champ').exists()).toBe(true)
    await radios[3]?.setValue(true)
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['forte'])
    await w.setProps({ modelValue: 'forte' })
    expect(w.find('.etat-champ').exists()).toBe(false)
    const lecture = mount(ChoixNiveau, { props: { modelValue: '', options: [{ valeur: '', titre: '—' }], etiquette: 'x', modifiable: false }, global: global() })
    expect(lecture.find('input').attributes('disabled')).toBeDefined()
  })
})

describe('onglets d\'adéquation (UX-E19)', () => {
  const technique = F.adequationTechnique
  const lectureAdequation = (c: string): unknown => (c.endsWith('/adequation/technique') ? technique : c.endsWith('/adequation/fonctionnelle') ? F.adequationFonctionnelle : onglet)

  it('panneau résultat : options du serveur, motif demandé seulement quand la note est forcée', async () => {
    const w = mount(PanneauResultat, { props: { apercu: technique.apercu, modifiable: true, axe: 'sante', titre: 'Note technique', retenue: '3', motif: 'Montée de version du socle planifiée en T1 2027 (INI-001)' }, global: global() })
    expect(w.findAll('#retenue-sante option').map((o) => o.text())).toEqual(['= proposée (4)', 'forcée à 1', 'forcée à 2', 'forcée à 3', 'forcée à 5'])
    expect((w.find('#motif-sante').element as HTMLTextAreaElement).value).toBe('Montée de version du socle planifiée en T1 2027 (INI-001)')
    await w.setProps({ apercu: { ...technique.apercu, motifDemande: false } })
    expect(w.find('#motif-sante').exists()).toBe(false)
  })

  it('mise à jour de l\'onglet : date, prochaine mise à jour et signaux « à revoir » du serveur, sans bouton tant que le serveur ne le permet pas', () => {
    const w = mount(BlocARevoir, { props: { revue: technique.revue, avis: null }, global: global() })
    expect(w.text()).toContain('18/03/2026')
    expect(w.text()).toContain('18/03/2027')
    expect(w.text()).toContain('INI-014 livrée le 28/11/2026')
    // La technologie en clair et les mois qui restent viennent du serveur.
    expect(w.text()).toContain('fin de support Node.js 22 dans 4 mois')
    expect(w.text()).not.toContain('TEC-001')
    expect(w.find('button').exists()).toBe(false)
  })

  it('conformité (relecture Opus) : « notées sur actives », barème et table des notes du serveur, boutons bascule annoncés', async () => {
    const regle = (id: string, retiree = false) => ({ id, titre: id, niveau: 'principe', verification: 'entretien', critere: 'c', retiree, verdict: null })
    const conformite = {
      ...technique.conformite,
      // Barème volontairement différent de 5 / 3 / 1 : le front doit suivre le serveur, pas un barème recopié.
      bareme: { conforme: 4, moyennement_conforme: 3, non_conforme: 2 },
      niveauxDesNotes: ['non_conforme', 'non_conforme', 'moyennement_conforme', 'moyennement_conforme', 'conforme'] as typeof technique.conformite.niveauxDesNotes,
      familles: [{ famille: 'securite', regles: [regle('REG-SEC-01'), regle('REG-SEC-09', true)], notees: 0, actives: 1, calcule: null, effectif: null, etat: 'vide' as const, saisie: null }],
    }
    const brouillon = ref(brouillonAdequationDe({ ...technique, conformite }, 'technique'))
    brouillon.value.globale = { note: '4', motif: '' }
    const ecriture = { lignes: {}, ecrireVerdict: vi.fn(async () => true), ecrireExplication: vi.fn(async () => true), ecrireFamille: vi.fn(async () => true), ecrireGlobale: vi.fn(async () => true) }
    const w = mount(ConformiteArchitecture, { props: { conformite, ecriture, modifiable: true, application: 'APP-002', propositions: null, gestePropositions: { permis: true, raison: null }, brouillon: brouillon.value, 'onUpdate:brouillon': (v: typeof brouillon.value) => { brouillon.value = v } }, global: global() })
    expect(w.find('.compte').text()).toContain('1')
    expect(w.find('.compte').text()).not.toContain('2')
    expect(w.findAll('[role="row"]').every((r) => r.findAll(':scope > *').every((c) => ['cell', 'columnheader'].includes(c.attributes('role') ?? '')))).toBe(true)
    const conforme = w.findAll('.segments button').find((b) => b.text() === 'Conforme')
    expect(conforme?.attributes('aria-pressed')).toBe('false')
    expect(w.find('[role="radio"]').exists()).toBe(false)
    // Un clic = une écriture (plus de brouillon pour les verdicts).
    await conforme?.trigger('click')
    expect(ecriture.ecrireVerdict).toHaveBeenCalledWith('REG-SEC-01', 'conforme')
    // Note globale 4 : la table du serveur dit « moyennement » ; « Conforme » ouvre la fenêtre Raison, puis écrit la note du barème servi (4).
    await w.find('.globale .stylo').trigger('click')
    expect(w.find('.panneau button[aria-pressed="true"]').text()).toContain('Moyennement')
    await w.findAll('.panneau button').find((b) => b.text() === 'Conforme')?.trigger('click')
    expect(ecriture.ecrireGlobale).not.toHaveBeenCalled()
    const valider = w.findAll('.dialogue button').find((b) => b.text() === 'Valider')
    expect((valider?.element as HTMLButtonElement).disabled).toBe(true)
    await w.find('.dialogue textarea').setValue('Décision du comité')
    await w.find('.dialogue').trigger('submit')
    expect(ecriture.ecrireGlobale).toHaveBeenCalledWith('4', 'Décision du comité')
  })

  it('schémas : « Valider le schéma » suit le geste servi par le serveur', () => {
    const graphe = { ...technique.graphe, valide: false }
    const gestes = { ...technique.gestes, validerGraphe: { permis: false, raison: 'contradictions' as const } }
    api(async () => ({}))
    const w = mount(SchemasApplication, { props: { id: 'APP-002', graphe, gestes }, global: global() })
    const bouton = w.findAll('button').find((b) => b.text().includes('Valider le schéma'))
    expect(bouton?.attributes('aria-disabled')).toBe('true')
  })

  it('schémas : « Modifier le schéma » (UX-E22-F08) suit le droit d\'architecte servi (geste schema) ; un lecteur ne le voit pas', () => {
    api(async () => ({}))
    const texte = (permis: boolean) => mount(SchemasApplication, { props: { id: 'APP-002', graphe: technique.graphe, gestes: { ...technique.gestes, schema: { permis, raison: 'role' as const } } }, global: global() }).text()
    expect(texte(true)).toContain('Modifier le schéma')
    expect(texte(false)).not.toContain('Modifier le schéma')
  })

  it('retenue : une note retenue égale à la proposée se range sous « = proposée »', () => {
    const lu = { ...technique, choix: '3', apercu: { ...technique.apercu, options: [{ valeur: 'proposee', note: 3, mode: 'proposee' }, { valeur: '4', note: 4, mode: 'forcee' }] } } as unknown as typeof technique
    expect(brouillonAdequationDe(lu, 'technique').retenue).toBe('proposee')
  })

  it('saisie : « Enregistrer » n\'envoie plus les verdicts, niveaux de famille ni note globale (écrits au clic)', () => {
    const avant = brouillonAdequationDe(technique, 'technique')
    expect(saisieAdequationDe(avant, avant, 'technique')).toEqual({ criteres: { dette: 'moyenne', stabilite: 'bonne' } })
    const b = JSON.parse(JSON.stringify(avant)) as typeof avant
    b.verdicts['REG-X-01'] = 'non_applicable'
    b.familles['donnees'] = { niveau: 'moyennement_conforme', motif: ' ' }
    b.globale = { note: '2', motif: '' }
    expect(saisieAdequationDe(b, avant, 'technique')).toEqual({ criteres: { dette: 'moyenne', stabilite: 'bonne' } })
  })

  it('brouillon : aperçu du serveur après chaque changement, dernier appel gagnant ; enregistrer envoie une seule commande avec l\'avis puis relit la fiche', async () => {
    vi.useFakeTimers()
    const appels: string[] = []
    api(async (c) => { appels.push(c); return lectureAdequation(c) })
    const apercus: unknown[] = []
    ecrire.mockImplementation(async (c: string, _m: string, corps: unknown) => { apercus.push([c, corps]); return c.startsWith('commandes/apercu') ? F.apercuAdequationTechnique : {} })
    const w = mount(OngletAdequation, { props: { id: 'APP-002', volet: 'technique' }, global: global() })
    await flushPromises()
    expect(w.text()).toContain('INI-014')
    const faible = w.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'forte')
    await faible?.setValue(true)
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(apercus).toEqual([['commandes/apercuAdequationTechnique', { id: 'APP-002', criteres: { dette: 'forte', stabilite: 'bonne' } }]])
    expect(w.find('[data-proposee="sante"]').exists()).toBe(true)
    const lectures = appels.filter((c) => c.endsWith('/adequation/technique')).length
    await w.find('textarea[required]').setValue('Avis général')
    await w.find('.pied .bouton.principal').trigger('click')
    await flushPromises()
    expect(apercus.at(-1)).toEqual(['commandes/noterAdequationTechnique', { id: 'APP-002', avis: 'Avis général', criteres: { dette: 'forte', stabilite: 'bonne' } }])
    expect(appels.filter((c) => c.endsWith('/adequation/technique')).length).toBe(lectures + 1)
  })

  it('« Marquer comme revue » : bouton si le geste est permis, une commande par onglet, puis la fiche se relit', async () => {
    const appels: string[] = []
    api(async (c) => { appels.push(c); return lectureAdequation(c) })
    const w = mount(OngletAdequation, { props: { id: 'APP-002', volet: 'technique' }, global: global() })
    await flushPromises()
    const bouton = w.findAll('button').find((b) => b.text() === 'Marquer comme revue')
    expect(bouton).toBeDefined()
    const lectures = appels.filter((c) => c.endsWith('/adequation/technique')).length
    await bouton?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/marquerAdequationRevue', 'POST', { id: 'APP-002', onglet: 'technique' })
    expect(appels.filter((c) => c.endsWith('/adequation/technique')).length).toBe(lectures + 1)
  })

  it('« Marquer comme revue » : absent pour le lecteur, trace « revu sans changement » affichée', async () => {
    api(async (c) => (c.endsWith('/adequation/technique') ? F.adequationTechniqueLecteur : ongletLecteur))
    const lecteur = mount(OngletAdequation, { props: { id: 'APP-002', volet: 'technique' }, global: global() })
    await flushPromises()
    expect(lecteur.findAll('button').some((b) => b.text() === 'Marquer comme revue')).toBe(false)
    const w = mount(BlocARevoir, { props: { revue: { ...technique.revue, sansChangement: { par: 'a.durand', le: '2026-12-14' } }, avis: null, noms: { 'a.durand': { nom: 'Camille Durand', direction: null } } }, global: global() })
    expect(w.text()).toContain('revu sans changement par Camille Durand, le 14/12/2026')
  })

  it('enregistrer reste grisé sans avis général', async () => {
    api(async (c) => lectureAdequation(c))
    const w = mount(OngletAdequation, { props: { id: 'APP-002', volet: 'fonctionnelle' }, global: global() })
    await flushPromises()
    expect((w.find('.pied .bouton.principal').element as HTMLButtonElement).disabled).toBe(true)
  })

  it('lecteur : lecture seule, ni pied d’enregistrement ni ajout de technologie ; pas de geste « Proposer avec l’assistant »', async () => {
    api(async (c) => (c.endsWith('/adequation/technique') ? F.adequationTechniqueLecteur : ongletLecteur))
    const w = mount(OngletAdequation, { props: { id: 'APP-002', volet: 'technique' }, global: global() })
    await flushPromises()
    expect(w.find('.pied').exists()).toBe(false)
    expect(w.find('.ajout').exists()).toBe(false)
    expect(w.find('[data-testid="proposer-adequation"]').exists()).toBe(false)
    expect(w.findAll('input[type="radio"]').every((r) => r.attributes('disabled') !== undefined)).toBe(true)
  })

  it('synthèse : utilisateurs, priorité, notes et motif de la forcée ; « Noter → » ouvre l’onglet', async () => {
    api(async (c) => (c.endsWith('/adequation/synthese') ? F.syntheseAdequation : synthese))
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

  it('SVG : une bulle par point en lien vers l’onglet Notation, écart et « à revoir » dans l’infobulle, couleur par niveau', async () => {
    const w = mount(CarteTimeSvg, { props: { points: carte.points, mode: 'criticite' }, global: global() })
    expect(w.findAll('a.app-lien')).toHaveLength(8)
    const a001 = w.find('[data-app="APP-001"]')
    expect(a001.attributes('href')).toBe('/fiches/APP-001?onglet=notation')
    expect(a001.find('.anneau').exists()).toBe(false)
    expect(a001.find('title').text()).toContain('décidé Migrer')
    expect(a001.find('.ecart-lib').exists()).toBe(false)
    expect(a001.find('.revoir').exists()).toBe(false)
    expect(w.findAll('rect.q')).toHaveLength(4)
    expect(w.find('linearGradient').exists()).toBe(true)
    expect(a001.find('.bulle').classes()).toContain('t-haute')
    expect(w.find('[data-app="APP-004"] .bulle').classes()).toContain('inconnu')
    expect(w.html()).not.toContain('style=')
    await w.setProps({ mode: 'fin' })
    expect(w.find('[data-app="APP-002"] .bulle').classes()).toContain('t-proche')
    await a001.trigger('click')
    expect(navigateTo).toHaveBeenCalledWith('/fiches/APP-001?onglet=notation')
  })

  it('légende, tableau équivalent et panneaux : contenu rendu par le serveur', async () => {
    const l = mount(LegendeCarteTime, { props: { legende: carte.legende, mode: 'fin' }, global: global() })
    expect(l.text()).toContain('Fin de support ≤ 2027')
    // Charte : une ligne, cinq éléments au plus ; tailles, contour, forcé et à revoir dans l'infobulle « i ».
    expect(l.findAll('.couleurs > span').length + 1).toBeLessThanOrEqual(5)
    expect(l.text()).toContain('taille de la bulle = nombre d\'utilisateurs')
    await l.get('.infobulle').trigger('mouseenter')
    expect(l.get('[role="tooltip"]').text()).toContain('3\u202f000 utilisateurs')
    expect(l.get('[role="tooltip"]').text()).toContain('TIME forcé')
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
    expect(pan.text()).toContain('Proposé : Décommissionner')
    expect(pan.text()).toContain('Décidé : Migrer')
    // Audit M3 : une note proposée par l'assistant pour un axe manquant est celle qu'il reste à retenir.
    const avecAssistant = { ...carte, nonPlacees: carte.nonPlacees.slice(0, 1).map((p) => ({ ...p, manques: [{ axe: 'sante' as const, proposee: null, assistant: null }, { axe: 'adequation' as const, proposee: null, assistant: 4 }] })) }
    const texte = mount(PanneauxCarteTime, { props: { carte: avecAssistant }, global: global() }).text()
    expect(texte).toContain('Manque : Santé technique (aucun critère, pas de saisie à la main)')
    expect(texte).toContain('Adéquation 4 proposée par l\'assistant, à retenir.')
  })
})

