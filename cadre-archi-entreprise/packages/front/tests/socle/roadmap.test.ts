import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import CorrespondancesRoadmap from '~/components/roadmap/CorrespondancesRoadmap.vue'
import RoadmapDependances from '~/components/roadmap/RoadmapDependances.vue'
import RoadmapSimplifiee from '~/components/roadmap/RoadmapSimplifiee.vue'
import Page from '~/pages/roadmap.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import { rubriquesVisibles } from '~/utils/menu'
import { texteInsight, type InsightApi } from '~/utils/planification'
import { cheminCorrespondance, estVueRoadmap, ordonneePalier, pourcentMois, pourcentTrimestre, rangeesDesBandes, teintePortefeuille, traceCorrespondance, VUES_ROADMAP, type BarreRoadmapApi, type CorrespondanceApi, type VueRoadmapApi } from '~/utils/roadmap'

const i18n = creerI18n()
const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const barre = (initiative: string, debut: string, duree: number, extra: Partial<BarreRoadmapApi> = {}): BarreRoadmapApi => ({
  initiative, titre: `Titre ${initiative}`, origine: 'metier', maturite: 'indicative', priorite: 'p2', rang: null, debut, duree, fin: debut, reste: 0, ligne: 0, ligneMetro: 0, horsFenetre: false, pointille: false,
  nonTenu: null, adherences: 0, enRelation: false, losanges: [], ...extra,
})
const vue = (surcharge: Partial<VueRoadmapApi> = {}): VueRoadmapApi => ({
  etat: 'simulee', raisons: { simules: ['digital'], nonArbitres: ['data'] }, composition: null,
  choix: [
    { portefeuille: 'digital', scenarios: [{ id: 'SCN-001', titre: 'scénario B', statut: 'brouillon' }] },
    { portefeuille: 'finance', scenarios: [{ id: 'SCN-002', titre: 'référence', statut: 'elu' }] },
    { portefeuille: 'data', scenarios: [] },
  ],
  selection: [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'finance', choix: 'SCN-002' }, { portefeuille: 'data', choix: 'souhaite' }],
  fenetre: { annee: 2027, trimestres: T, annees: [2026, 2027, 2028, 2029] },
  filtres: { origine: null, maturite: null, priorite: null }, affichees: 4, total: 4, masquees: 0,
  bandes: [
    {
      portefeuille: 'digital', source: { type: 'scenario', id: 'SCN-001', statut: 'brouillon', titre: 'scénario B' }, elu: null, alerte: null, lignes: 2, lignesMetro: 2, horsFenetre: 0,
      barres: [
        barre('INI-022', '2027-T1', 4, { fin: '2027-T4' }),
        barre('INI-009', '2027-T3', 2, { fin: '2027-T4', ligne: 1, nonTenu: 'rouge', adherences: 1, losanges: [{ porte: 'a', etat: 'franchie', date: '2027-03-15', mois: 2.45 }, { porte: 'b', etat: 'prevue', date: '2027-09-01', mois: 8 }] }),
      ],
    },
    { portefeuille: 'finance', source: { type: 'scenario', id: 'SCN-002', statut: 'elu', titre: 'référence' }, elu: 'SCN-002', alerte: null, lignes: 1, lignesMetro: 1, horsFenetre: 0, barres: [barre('INI-041', '2027-T2', 5, { fin: '2028-T2', origine: 'technique' })] },
    { portefeuille: 'data', source: { type: 'souhaite' }, elu: null, alerte: null, lignes: 1, lignesMetro: 1, horsFenetre: 0, barres: [barre('INI-050', '2027-T1', 2, { fin: '2027-T2', pointille: true })] },
  ],
  insights: {
    simplifiee: {
      bandeau: [
        { code: 'roadmap_initiatives', ton: 'neutre', params: { n: 4, portefeuilles: 3 } },
        { code: 'roadmap_non_tenues', ton: 'alerte', params: { n: 1 } },
        { code: 'roadmap_non_arbitres', ton: 'info', params: { portefeuilles: ['data'] } },
      ],
      lecture: [{ code: 'roadmap_attend', ton: 'alerte', params: { attend: 'INI-009', attendTitre: 'Portail', attendPortefeuille: 'digital', fournit: 'INI-041', fournitTitre: 'Migration ERP', fournitPortefeuille: 'finance', fin: '2028-T2' } }],
    },
    dependances: { bandeau: [], lecture: [] },
  },
  correspondances: [], noeuds: [], flux: { portefeuilles: [], cellules: [], centre: null },
  ...surcharge,
})

const monter = (composant: object, props: object, global: object = {}) =>
  mount(composant, { props, global: { plugins: [i18n], components: { Carte }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, Chargement: true, Erreur: true }, ...global } })

const corr = (extra: Partial<CorrespondanceApi> = {}): CorrespondanceApi => ({
  cle: 'INI-041>INI-009', fournit: 'INI-041', attend: 'INI-009', fournitPortefeuille: 'finance', attendPortefeuille: 'digital', fournitTitre: 'Migration ERP', attendTitre: 'Portail',
  source: 'INI-009', cible: 'INI-041', nature: 'fin_debut', criticite: 'bloquante', etat: 'non_tenue', niveau: 'rouge', ecartTrimestres: 4, ecartMois: 12, ecartJours: 360, dateTenable: '2028-T3',
  margeTrimestres: null, margeMois: null, finFournit: '2028-T2', debutAttend: '2027-T3', decision: null, ...extra,
})
/** La roadmap du jeu avec ses correspondances : INI-009 (Digital) attend INI-041 (Finance) sans la tenir ; Data attend Finance, tenue. */
const vueMetro = (surcharge: Partial<VueRoadmapApi> = {}): VueRoadmapApi => {
  const base = vue()
  const [digital, finance, data] = base.bandes
  const enRelation = (b: BarreRoadmapApi, ligneMetro: number): BarreRoadmapApi => ({ ...b, enRelation: true, ligneMetro })
  return vue({
    bandes: [
      { ...(digital as NonNullable<typeof digital>), lignesMetro: 1, barres: (digital?.barres ?? []).map((b) => (b.initiative === 'INI-009' ? enRelation(b, 0) : { ...b, ligneMetro: -1 })) },
      { ...(finance as NonNullable<typeof finance>), lignesMetro: 2, barres: [...(finance?.barres ?? []).map((b) => enRelation(b, 0)), enRelation(barre('INI-043', '2027-T1', 4, { fin: '2027-T4', origine: 'reglementaire' }), 1)] },
      { ...(data as NonNullable<typeof data>), lignesMetro: 1, barres: [barre('INI-053', '2028-T3', 1, { pointille: true, enRelation: true, ligneMetro: 0 }), barre('INI-050', '2027-T1', 1, { pointille: true, ligneMetro: -1 })] },
    ],
    masquees: 2,
    correspondances: [
      corr(),
      corr({ cle: 'INI-043>INI-053', fournit: 'INI-043', attend: 'INI-053', fournitPortefeuille: 'finance', attendPortefeuille: 'data', fournitTitre: 'IFRS', attendTitre: 'Tableaux', criticite: 'souhaitable', etat: 'tenue', niveau: null, ecartTrimestres: 0, ecartMois: 0, ecartJours: null, dateTenable: null, margeTrimestres: 3, margeMois: 9, finFournit: '2027-T4', debutAttend: '2028-T3' }),
    ],
    noeuds: [{ initiative: 'INI-009', correspondances: 1, adherences: 1 }],
    flux: {
      portefeuilles: ['digital', 'finance', 'data'],
      cellules: [{ fournit: 'finance', attend: 'digital', n: 1, nonTenues: 1, tenues: 0 }, { fournit: 'finance', attend: 'data', n: 1, nonTenues: 0, tenues: 1 }],
      centre: { portefeuille: 'finance', attend: [], attendu: ['data', 'digital'] },
    },
    insights: {
      simplifiee: base.insights.simplifiee,
      dependances: {
        bandeau: [{ code: 'correspondances', ton: 'neutre', params: { n: 2 } }, { code: 'correspondances_non_tenues', ton: 'alerte', params: { n: 1, mois: 12 } }, { code: 'noeuds', ton: 'info', params: { n: 1, initiative: 'INI-009', titre: 'Portail' } }],
        lecture: [{ code: 'noeud', ton: 'alerte', params: { initiative: 'INI-009', titre: 'Portail', correspondances: 1, nonTenues: 1, adherences: 1, portefeuilles: 2 } }, { code: 'flux_centre', ton: 'neutre', params: { portefeuille: 'finance', attend: [], attendu: ['data', 'digital'] } }],
      },
    },
    ...surcharge,
  })
}

describe('téléchargement', () => {
  it('décode le base64 en octets', () => {
    expect([...octetsDepuisBase64(btoa('PK\u0003'))]).toEqual([0x50, 0x4b, 3])
  })
  it('crée un lien temporaire nommé, le clique, le retire et révoque l\'URL', () => {
    const cree = vi.fn(() => 'blob:x')
    const revoque = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: cree, revokeObjectURL: revoque }))
    const liens: HTMLAnchorElement[] = []
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { liens.push(this) })
    declencherTelechargement('roadmap.pptx', 'application/octet-stream', new Uint8Array([1]))
    expect(liens[0]?.download).toBe('roadmap.pptx')
    expect(liens[0]?.href).toBe('blob:x')
    expect(document.querySelector('a[download]')).toBeNull()
    expect(revoque).toHaveBeenCalledWith('blob:x')
    clic.mockRestore()
    vi.unstubAllGlobals()
  })
})

describe('utilitaires de la roadmap', () => {
  it('rangées des bandes : au moins une par bande, cumulées', () => {
    expect(rangeesDesBandes([2, 0, 1])).toEqual([{ debut: 1, nombre: 2 }, { debut: 3, nombre: 1 }, { debut: 4, nombre: 1 }])
  })
  it('positions en pourcentage de la fenêtre', () => {
    expect(pourcentMois(6)).toBe(25)
    expect(pourcentMois(24)).toBe(100)
    expect(pourcentTrimestre(T, '2027-T3')).toBe(25)
    expect(pourcentTrimestre(T, '2027-T3', true)).toBe(37.5)
    expect(pourcentTrimestre(T, '2026-T4')).toBeNull()
    expect(pourcentTrimestre(T, '2029-T2')).toBeNull()
  })
  it('teinte du portefeuille d\'après son rang, 0 si inconnu', () => {
    expect(teintePortefeuille(['digital', 'finance'], 'finance')).toBe(2)
    expect(teintePortefeuille(['digital'], 'x')).toBe(0)
    expect(teintePortefeuille(Array.from({ length: 7 }, (_, i) => `p${String(i)}`), 'p6')).toBe(1)
  })
  it('la vue capacitaire n\'est pas offerte : aucune vue ni libellé de capacité', () => {
    expect(VUES_ROADMAP).not.toContain('capacitaire')
    expect(estVueRoadmap('capacitaire')).toBe(false)
    const valeurs = (n: unknown): string[] => (typeof n === 'string' ? [n] : typeof n === 'object' && n !== null ? Object.values(n).flatMap(valeurs) : [])
    const textes = valeurs((i18n.global.messages.value['fr'] as { roadmap: object }).roadmap).join('\n')
    expect(/squad|capacitaire|capacité|occupation/i.test(textes)).toBe(false)
  })
  it('la rubrique Roadmap est entre Flash et Planification, sans extension', () => {
    const cles = rubriquesVisibles([]).map((r) => r.cle)
    expect(cles.slice(0, 3)).toEqual(['flash', 'roadmap', 'planification'])
  })
  it('compose les phrases de la roadmap depuis les codes et les paramètres', () => {
    const tr = { t: (cle: string, params?: Record<string, unknown>, plural?: number) => (plural === undefined ? i18n.global.t(cle, params ?? {}) : i18n.global.t(cle, params ?? {}, plural)), trimestre: (q: string) => q, portefeuille: (c: string) => c.toUpperCase() }
    const phrase = (i: InsightApi): string => texteInsight(i, tr)
    expect(phrase({ code: 'roadmap_initiatives', ton: 'neutre', params: { n: 16, portefeuilles: 3 } })).toBe('16 initiatives sur 3 portefeuilles')
    expect(phrase({ code: 'roadmap_non_tenues', ton: 'alerte', params: { n: 2 } })).toBe('2 dépendances entre portefeuilles non tenues')
    expect(phrase({ code: 'roadmap_non_arbitres', ton: 'info', params: { portefeuilles: ['data'] } })).toBe('DATA non arbitré : dates souhaitées affichées')
    expect(phrase({ code: 'roadmap_p1', ton: 'neutre', params: { n: 9, m: 5, trimestre: '2027-T1' } })).toBe('9 P1 dont 5 démarrent au 2027-T1')
    expect(phrase({ code: 'roadmap_p1', ton: 'neutre', params: { n: 2, m: 1, trimestre: '2027-T1' } })).toBe('2 P1 dont 1 démarre au 2027-T1')
    expect(phrase({ code: 'roadmap_demarrages', ton: 'neutre', params: { n: 5, trimestre: '2027-T1' } })).toBe('2027-T1 : 5 initiatives démarrent, tous portefeuilles confondus')
    expect(phrase({ code: 'correspondances_non_tenues', ton: 'alerte', params: { n: 2, mois: 15 } })).toBe('2 non tenues · cumul 15 mois d\'écart')
    expect(phrase({ code: 'flux_centre', ton: 'neutre', params: { portefeuille: 'digital', attend: ['finance', 'data'], attendu: ['data'] } })).toContain('DIGITAL est au centre')
    expect(phrase({ code: 'inconnu' as never, ton: 'neutre', params: {} })).toBe('inconnu')
  })
})

describe('RoadmapSimplifiee', () => {
  const props = (v = vue()) => ({ vue: v, origines: ['metier', 'architecture', 'technique'], libelleTrimestre: (q: string) => q, libellePortefeuille: (c: string) => (c === 'finance' ? 'Finance' : c === 'data' ? 'Data' : 'Digital') })
  it('une bande par portefeuille, avec son scénario et son statut à gauche', () => {
    const w = monter(RoadmapSimplifiee, props())
    const bandes = w.findAll('.etiquette-bande')
    expect(bandes.map((b) => b.find('strong').text())).toEqual(['Digital', 'Finance', 'Data'])
    expect(bandes[0]?.text()).toContain('Scénario scénario B')
    expect(bandes[0]?.text()).toContain('Brouillon')
    expect(bandes[1]?.text()).toContain('Élu')
    expect(bandes[2]?.text()).toContain('non arbitré')
    expect(bandes[2]?.text()).toContain('Dates souhaitées')
  })
  it('barres rangées par le serveur : la ligne décide de la rangée dans la bande', () => {
    const w = monter(RoadmapSimplifiee, props())
    const rangee = (id: string) => (w.find(`[data-initiative="${id}"]`).element as HTMLElement).style.gridRow
    // Une bande occupe au moins deux rangées (son étiquette y tient) : la deuxième bande commence donc à la rangée 3.
    expect(rangee('INI-022')).toBe('1')
    expect(rangee('INI-009')).toBe('2')
    expect(rangee('INI-041')).toBe('3')
    expect(rangee('INI-050')).toBe('5')
  })
  it('pastille P1, P2 ou P3 après le titre, rang dans le libellé d\'accessibilité', () => {
    const v = vue()
    const w = monter(RoadmapSimplifiee, props({ ...v, bandes: v.bandes.map((b) => ({ ...b, barres: b.barres.map((x) => (x.initiative === 'INI-022' ? { ...x, priorite: 'p1' as const, rang: 3 } : x)) })) }))
    const p = w.find('[data-initiative="INI-022"] .priorite')
    expect(p.text()).toBe('P1')
    expect(p.attributes('aria-label')).toBe('P1, rang 3')
    expect(w.find('[data-initiative="INI-041"] .priorite').text()).toBe('P2')
    expect(w.find('[data-initiative="INI-022"]').attributes('aria-label')).toContain('P1, rang 3')
  })
  it('lecture seule : aucune poignée, aucun geste, aucun glisser', async () => {
    const w = monter(RoadmapSimplifiee, props())
    const b = w.find('[data-initiative="INI-022"]')
    expect(w.find('.poignee').exists()).toBe(false)
    await b.trigger('keydown', { key: 'ArrowRight' })
    expect(Object.keys(w.emitted()).filter((k) => !/^(key|click|focus|pointer|mouse)/.test(k))).toEqual([])
    expect(w.html()).not.toContain('draggable')
  })
  it('dates souhaitées en pointillé ; badges ⛓ et ⚠ lisibles par le clavier et les lecteurs d\'écran', () => {
    const w = monter(RoadmapSimplifiee, props())
    expect(w.find('[data-initiative="INI-050"]').classes()).toContain('pointille')
    expect(w.find('[data-initiative="INI-022"]').classes()).not.toContain('pointille')
    const b = w.find('[data-initiative="INI-009"]')
    expect(b.find('.badge.nontenu').attributes('aria-label')).toBe('dépendance bloquante non tenue entre portefeuilles')
    expect(b.find('.badge.nontenu').classes()).toContain('rouge')
    expect(b.find('.badge.adherence').exists()).toBe(true)
    expect(b.attributes('tabindex')).toBe('0')
    expect(b.attributes('aria-label')).toContain('maturité du chiffrage indicative')
    expect(b.attributes('aria-label')).toContain('porte A franchie le')
    expect(b.attributes('aria-label')).toContain('porte B prévue le')
    expect(w.find('[data-initiative="INI-050"]').attributes('aria-label')).toContain('dates souhaitées, non arbitrées')
  })
  it('losanges de porte : plein si franchie, vide si prévue, positionnés dans la fenêtre ; hors fenêtre : non dessiné', () => {
    const w = monter(RoadmapSimplifiee, props())
    const l = w.findAll('.losange')
    expect(l.map((x) => x.classes().filter((c) => c === 'plein' || c === 'vide')[0])).toEqual(['plein', 'vide'])
    expect((l[0]?.element as HTMLElement).style.left).toBe('10.21%')
    const hors = vue()
    const b = hors.bandes[0]
    const sans = vue({ bandes: [{ ...(b as NonNullable<typeof b>), barres: [barre('INI-009', '2027-T3', 1, { losanges: [{ porte: 'a', etat: 'franchie', date: '2031-01-01', mois: null }] })] }] })
    expect(monter(RoadmapSimplifiee, props(sans)).find('.losange').exists()).toBe(false)
  })
  it('une barre hors fenêtre n\'est pas dessinée ; lien vers la planification du scénario, pas pour les dates souhaitées', () => {
    const base = vue()
    const b = base.bandes[0]
    const v = vue({ bandes: [{ ...(b as NonNullable<typeof b>), horsFenetre: 1, barres: [...(b?.barres ?? []), barre('INI-099', '2031-T1', 1, { horsFenetre: true, ligne: -1 })] }, ...base.bandes.slice(1)] })
    const w = monter(RoadmapSimplifiee, props(v))
    expect(w.find('[data-initiative="INI-099"]').exists()).toBe(false)
    const liens = w.findAll('a[href^="/planification"]')
    expect(liens.map((a) => a.attributes('href'))).toEqual(['/planification?scenario=SCN-001', '/planification?scenario=SCN-002'])
  })
  it('rien à afficher : message explicite', () => {
    const v = vue({ bandes: vue().bandes.map((b) => ({ ...b, barres: [], lignes: 0 })) })
    expect(monter(RoadmapSimplifiee, props(v)).text()).toContain('Aucune initiative n\'est placée')
  })
})

describe('plan de métro : tracés des correspondances', () => {
  it('tenue : trait orthogonal de la livraison au démarrage, vert ; non tenue : trait vertical rouge, jamais de flèche qui remonte le temps', () => {
    const tenue = traceCorrespondance({ cle: 'a', etat: 'tenue', dateTenable: null }, { fin: '2027-T4', ligne: 0 }, { debut: '2028-T3', ligne: 2 }, T)
    expect(tenue).toMatchObject({ ton: 'vert', x1: 50, x2: 75, ligneFournit: 0, ligneAttend: 2, xTenable: null })
    expect(cheminCorrespondance(tenue as NonNullable<typeof tenue>)).toBe('M 400 50 V 210 H 600 V 250')
    const non = traceCorrespondance({ cle: 'b', etat: 'non_tenue', dateTenable: '2028-T3' }, { fin: '2028-T2', ligne: 3 }, { debut: '2027-T3', ligne: 1 }, T)
    expect(non).toMatchObject({ ton: 'rouge', x1: 75, x2: 25, xTenable: 75 })
    expect(cheminCorrespondance(non as NonNullable<typeof non>)).toBe('M 600 350 V 150')
  })
  it('même rangée : le palier passe sous la ligne ; attendeuse au-dessus : palier en dessous', () => {
    expect(ordonneePalier({ ligneFournit: 1, ligneAttend: 1 })).toBe(172)
    expect(ordonneePalier({ ligneFournit: 3, ligneAttend: 1 })).toBe(190)
    expect(ordonneePalier({ ligneFournit: 0, ligneAttend: 2 })).toBe(210)
  })
  it('un tronçon hors fenêtre : aucun tracé ; sans date tenable, le fantôme est près du démarrage', () => {
    expect(traceCorrespondance({ cle: 'c', etat: 'tenue', dateTenable: null }, { fin: '2031-T1', ligne: 0 }, { debut: '2028-T3', ligne: 1 }, T)).toBeNull()
    expect(traceCorrespondance({ cle: 'd', etat: 'non_tenue', dateTenable: null }, { fin: '2027-T4', ligne: 0 }, { debut: '2027-T1', ligne: 1 }, T)?.xTenable).toBe(8)
  })
})

describe('RoadmapDependances : plan de métro', () => {
  const props = (v = vueMetro(), toutes = false) => ({ vue: v, toutes, libelleTrimestre: (q: string) => q, libellePortefeuille: (c: string) => (c === 'finance' ? 'Finance' : c === 'data' ? 'Data' : 'Digital') })
  it('un tronçon par initiative en relation, aux couleurs de son portefeuille ; les autres sont masquées', () => {
    const w = monter(RoadmapDependances, props())
    expect(w.findAll('.troncon').map((x) => x.attributes('data-initiative'))).toEqual(['INI-009', 'INI-041', 'INI-043', 'INI-053'])
    expect(w.find('[data-initiative="INI-009"]').classes()).toContain('portefeuille--1')
    expect(w.find('[data-initiative="INI-041"]').classes()).toContain('portefeuille--2')
    expect(w.find('[data-initiative="INI-053"]').classes()).toContain('portefeuille--3')
    expect(w.find('[data-initiative="INI-053"]').classes()).toContain('pointille')
  })
  it('« afficher » montre tout, sur les rangées de la vue simplifiée', () => {
    const w = monter(RoadmapDependances, props(vueMetro(), true))
    expect(w.findAll('.troncon').length).toBeGreaterThan(4)
  })
  it('correspondance non tenue : trait rouge, ruban d\'écart, cercle fantôme et date tenable ; aucune flèche', () => {
    const w = monter(RoadmapDependances, props())
    expect(w.find('path[data-correspondance="INI-041>INI-009"]').classes()).toContain('rouge')
    expect(w.find('.ruban').exists()).toBe(true)
    expect(w.find('.ruban-texte').text()).toBe('écart −12 mois : démarre avant la fin de INI-041')
    expect(w.find('.fantome').exists()).toBe(true)
    expect(w.find('.tenable').text()).toBe('tenable : 2028-T3')
    expect(w.html()).not.toContain('marker-end')
  })
  it('correspondance tenue : vert pointillé avec sa marge en mois', () => {
    const w = monter(RoadmapDependances, props())
    expect(w.find('path[data-correspondance="INI-043>INI-053"]').classes()).toContain('vert')
    expect(w.find('.marge').text()).toBe('marge +9 mois')
  })
  it('nœud signalé (étiquette et anneau) ; adhérence en puce sous le tronçon', () => {
    const w = monter(RoadmapDependances, props(vueMetro({ bandes: vueMetro().bandes.map((b) => ({ ...b, barres: b.barres.map((x) => (x.initiative === 'INI-009' ? { ...x, adherences: 1 } : x)) })) })))
    expect(w.find('.etiquette-noeud').text()).toBe('nœud ×2')
    expect(w.find('[data-initiative="INI-009"]').classes()).toContain('noeud')
    expect(w.find('.etiquette-adherence').text()).toContain('adhérence')
  })
  it('lecture au clavier : tronçon focalisable avec dates et badges ; lecture seule, aucun geste', async () => {
    const w = monter(RoadmapDependances, props())
    const t = w.find('[data-initiative="INI-009"]')
    expect(t.attributes('tabindex')).toBe('0')
    expect(t.attributes('aria-label')).toContain('dépendance bloquante non tenue')
    await t.trigger('keydown', { key: 'ArrowRight' })
    expect(Object.keys(w.emitted()).filter((k) => !/^(key|click|focus|pointer|mouse)/.test(k))).toEqual([])
  })
  it('aucune correspondance : message explicite', () => {
    const v = vueMetro({ correspondances: [], noeuds: [], bandes: vue().bandes.map((b) => ({ ...b, barres: [] })) })
    expect(monter(RoadmapDependances, props(v)).text()).toContain('Aucune correspondance entre portefeuilles')
  })
})

describe('CorrespondancesRoadmap : liste et matrice des flux', () => {
  const rolesTest = { etat: ref({ roles: ['architecte'] }), aRole: () => true }
  beforeEach(() => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire: vi.fn() }))
    vi.stubGlobal('useSession', () => rolesTest)
    vi.stubGlobal('navigateTo', vi.fn())
    for (const [n, f] of Object.entries({ computed, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => vi.unstubAllGlobals())
  const monterCorr = (v = vueMetro()) =>
    monter(CorrespondancesRoadmap, { vue: v, libellePortefeuille: (c: string) => (c === 'finance' ? 'Finance' : c === 'data' ? 'Data' : 'Digital'), libelleTrimestre: (q: string) => q, phraseCentre: v.insights.dependances.lecture.find((i) => i.code === 'flux_centre') ?? null }, { stubs: { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }} {{ titre }}</a>' } } })
  it('une ligne par correspondance : fournit, attend, nature, écart', () => {
    const w = monterCorr()
    const lignes = w.findAll('tbody tr').filter((r) => r.classes().includes('ligne'))
    expect(lignes).toHaveLength(2)
    expect(lignes[0]?.text()).toContain('INI-041 Migration ERP')
    expect(lignes[0]?.text()).toContain('INI-009 Portail')
    expect(lignes[0]?.text()).toContain('Fin → début · Bloquante')
    expect(lignes[0]?.text()).toContain('−12 mois')
    expect(lignes[1]?.text()).toContain('+9 mois')
    expect(lignes[1]?.text()).toContain('Souhaitable')
  })
  it('« Proposer un arbitrage » seulement pour une correspondance non tenue, avec les deux initiatives et l\'écart en jours', async () => {
    const ecrire = vi.fn(async () => ({ decision: { id: 'DEC-009' }, corps: 'vide' }))
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire }))
    const w = monterCorr()
    const boutons = w.findAll('button').filter((b) => b.text() === 'Proposer un arbitrage')
    expect(boutons).toHaveLength(1)
    await boutons[0]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerArbitrage', 'POST', { nature: 'dependance_non_tenue', initiatives: ['INI-009', 'INI-041'], ecartJours: 360, portefeuille: 'digital' })
  })
  it('un lecteur ne voit pas « Proposer un arbitrage »', () => {
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['lecteur'] }), aRole: () => false }))
    expect(monterCorr().text()).not.toContain('Proposer un arbitrage')
  })
  it('matrice des flux : qui fournit en ligne, qui attend en colonne, rouge si non tenue, vert si tenue, et la phrase du centre', () => {
    const w = monterCorr()
    const lignes = w.findAll('.flux tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(lignes).toEqual([['Digital', '—', '0', '0'], ['Finance', '1 ✕', '—', '1 ✓'], ['Data', '0', '0', '—']])
    expect(w.findAll('.flux td.rouge')).toHaveLength(1)
    expect(w.findAll('.flux td.vert')).toHaveLength(1)
    expect(w.find('.centre').text()).toBe('Finance est attendu par Data, Digital.')
  })
  it('sans correspondance : message, matrice vide', () => {
    const base = vueMetro()
    const v = vueMetro({ correspondances: [], flux: { portefeuilles: ['digital'], cellules: [], centre: null }, insights: { ...base.insights, dependances: { bandeau: [], lecture: [] } } })
    const w = monterCorr(v)
    expect(w.text()).toContain('Aucune correspondance entre portefeuilles.')
    expect(w.find('.centre').exists()).toBe(false)
  })
})

describe('page de la roadmap', () => {
  const lire = vi.fn()
  const ecrire = vi.fn<(chemin: string, methode: string, corps?: unknown) => Promise<unknown>>(async () => ({}))
  let roles: string[] = ['architecte']
  let courante = vue()
  let requete: Record<string, unknown> = {}
  const PARAM = { origines: ['metier', 'technique'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'data', libelle: 'Data' }] }
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']; courante = vue(); requete = {}
    lire.mockImplementation(async () => courante)
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => PARAM), charger: async () => undefined, libelle: (c: string) => PARAM.portefeuilles.find((p) => p.code === c)?.libelle ?? c }))
    vi.stubGlobal('useRoute', () => ({ query: requete }))
    vi.stubGlobal('navigateTo', vi.fn())
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('lit la roadmap, affiche la barre de composition, l\'état, le bandeau, la lecture et les bandes', async () => {
    const w = monter(Page, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('roadmap/vues')
    expect(lire).toHaveBeenCalledTimes(1)
    expect(w.text()).toContain('Composition')
    expect(w.text()).toContain('Roadmap simulée')
    expect(w.text()).toContain('4 initiatives sur 3 portefeuilles')
    expect(w.text()).toContain('1 dépendance entre portefeuilles non tenue')
    expect(w.text()).toContain('Data non arbitré : dates souhaitées affichées')
    expect(w.text()).toContain('Lecture de la roadmap')
    expect(w.text()).toContain('INI-009 Portail (Digital) attend INI-041 Migration ERP (Finance), prévue jusqu\'au T2 2028')
    expect(w.findAll('.etiquette-bande')).toHaveLength(3)
    expect(w.findAll('.composition select')).toHaveLength(3)
  })
  it('un sélecteur de portefeuille relit la roadmap avec la sélection complète ; rien n\'est écrit', async () => {
    const w = monter(Page, {})
    await flushPromises()
    lire.mockClear()
    const sel = w.findAll('.composition select')[2]
    await sel?.setValue('souhaite')
    await w.findAll('.composition select')[0]?.setValue('souhaite')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('roadmap/vues?selection=digital%3Asouhaite%2Cfinance%3ASCN-002%2Cdata%3Asouhaite&annee=2027')
    expect(ecrire).not.toHaveBeenCalled()
  })
  it('filtres : origine et maturité passent par la requête ; le décompte « affichées sur » le dit', async () => {
    const w = monter(Page, {})
    await flushPromises()
    lire.mockClear()
    courante = vue({ filtres: { origine: null, maturite: 'macro', priorite: null }, affichees: 1, total: 4 })
    const [, origine, maturite] = w.findAll('.entete select')
    await maturite?.setValue('macro')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith(expect.stringContaining('maturite=macro'))
    expect(w.text()).toContain('1 initiative affichée sur 4')
    await origine?.setValue('technique')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith(expect.stringMatching(/origine=technique.*maturite=macro|maturite=macro.*origine=technique/))
  })
  it('paramètres de l\'URL : sélection, composition, filtres', async () => {
    requete = { selection: 'digital:souhaite', maturite: 'fermee', origine: 'technique' }
    monter(Page, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('roadmap/vues?selection=digital%3Asouhaite&origine=technique&maturite=fermee')
    lire.mockClear()
    requete = { composition: 'CMP-2026-01' }
    monter(Page, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('roadmap/vues?composition=CMP-2026-01')
  })
  it('un choix invalide est dit, le défaut s\'affiche', async () => {
    const v = vue()
    courante = vue({ bandes: [{ ...(v.bandes[0] as NonNullable<(typeof v.bandes)[0]>), alerte: 'choix_invalide' }, ...v.bandes.slice(1)] })
    const w = monter(Page, {})
    await flushPromises()
    expect(w.text()).toContain('Le choix demandé pour Digital est inutilisable')
  })
  it('lecture seule : aucune action d\'écriture de placement ; seul l\'architecte fige un cliché', async () => {
    const w = monter(Page, {})
    await flushPromises()
    expect(w.text()).toContain('Comparer à un cliché')
    expect(w.text()).toContain('Figer un cliché')
    expect(w.text()).not.toMatch(/Dupliquer|Soumettre|Proposer un placement/)
    roles = ['lecteur']
    const l = monter(Page, {})
    await flushPromises()
    expect(l.text()).not.toContain('Figer un cliché')
    expect(l.text()).toContain('Comparer à un cliché')
  })
  it('figer un cliché : motif obligatoire, écrit creerCliche avec la sélection affichée', async () => {
    ecrire.mockResolvedValue({ id: 'CLI-2026-01' })
    const w = monter(Page, {})
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Figer un cliché')?.trigger('click')
    await w.find('form input[type="text"]').setValue('Comité de décembre')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerCliche', 'POST', {
      motif: 'Comité de décembre', selection: [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'finance', choix: 'SCN-002' }, { portefeuille: 'data', choix: 'souhaite' }],
    })
    expect(w.text()).toContain('Cliché CLI-2026-01 figé.')
  })
  it('exporter pptx : la sélection, l\'année et les filtres de l\'écran partent à l\'API ; le fichier reçu est téléchargé ; tout rôle exporte', async () => {
    roles = ['lecteur']
    ecrire.mockResolvedValue({ nom: 'roadmap-2026-12-01.pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', contenuBase64: btoa('PK-test') })
    const cree = vi.fn(() => 'blob:cadre')
    const revoque = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: cree, revokeObjectURL: revoque }))
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    courante = vue({ filtres: { origine: null, maturite: 'macro', priorite: null } })
    requete = { maturite: 'macro' }
    const w = monter(Page, {})
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Exporter pptx')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/exporterRoadmap', 'POST', {
      selection: [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'finance', choix: 'SCN-002' }, { portefeuille: 'data', choix: 'souhaite' }], annee: 2027, maturite: 'macro',
    })
    expect(cree).toHaveBeenCalledTimes(1)
    expect(clic).toHaveBeenCalledTimes(1)
    expect(revoque).toHaveBeenCalledWith('blob:cadre')
    expect(w.text()).toContain('Export prêt : roadmap-2026-12-01.pptx')
  })
  it('exporter pptx : une erreur du service est dite, rien n\'est téléchargé', async () => {
    ecrire.mockRejectedValueOnce({ statusCode: 502, data: { erreur: { code: 'rendu_indisponible' } } })
    const cree = vi.fn(() => 'blob:cadre')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: cree, revokeObjectURL: vi.fn() }))
    const w = monter(Page, {})
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Exporter pptx')?.trigger('click')
    await flushPromises()
    expect(cree).not.toHaveBeenCalled()
    expect(w.find('p[role="alert"]').exists()).toBe(true)
  })
  it('comparer mène à l\'écran Scénarios, onglet composition', async () => {
    const aller = vi.fn()
    vi.stubGlobal('navigateTo', aller)
    const w = monter(Page, {})
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Comparer à un cliché')?.trigger('click')
    expect(aller).toHaveBeenCalledWith('/scenarios?onglet=composition')
  })
  it('extension Capacité inactive : aucune trace (ni onglet, ni libellé)', async () => {
    const w = monter(Page, {})
    await flushPromises()
    expect(w.text()).not.toMatch(/capacit|squad|plafond|nominal/i)
    expect(w.findAll('[role="radio"]').map((b) => b.text())).toEqual(['Simplifiée', 'Dépendances'])
  })
  it('bascule vers la vue dépendances : plan de métro, correspondances, matrice, « afficher » ; la vue est dans l\'URL', async () => {
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles }), aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    courante = vueMetro()
    const w = monter(Page, {})
    await flushPromises()
    expect(w.findAll('.troncon')).toHaveLength(0)
    expect(w.findAll('[role="radio"]').map((b) => b.text())).toEqual(['Simplifiée', 'Dépendances'])
    await w.findAll('[role="radio"]')[1]?.trigger('click')
    await flushPromises()
    expect(w.findAll('.troncon')).toHaveLength(4)
    expect(w.text()).toContain('2 correspondances entre portefeuilles')
    expect(w.text()).toContain('1 non tenue · cumul 12 mois d\'écart')
    expect(w.text()).toContain('2 initiatives sans dépendance masquées')
    expect(w.text()).toContain('Lecture des dépendances')
    expect(w.text()).toContain('Flux entre portefeuilles')
    expect(w.text()).not.toContain('Lecture de la roadmap')
    await w.find('.lien').trigger('click')
    await flushPromises()
    expect(w.findAll('.troncon').length).toBeGreaterThan(4)
    expect(w.find('.lien').text()).toBe('masquer')
  })
  it('vue demandée par l\'URL', async () => {
    requete = { vue: 'dependances' }
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles }), aRole: () => true }))
    courante = vueMetro()
    const w = monter(Page, {})
    await flushPromises()
    expect(w.findAll('.troncon')).toHaveLength(4)
  })
  it('erreur de lecture : l\'écran d\'erreur, jamais une page vide', async () => {
    lire.mockRejectedValue(new Error('x'))
    const w = monter(Page, {})
    await flushPromises()
    expect(w.findComponent({ name: 'Erreur' }).exists() || w.html().includes('erreur')).toBe(true)
  })
})

describe('RoadmapSimplifiee : reste à découper', () => {
  it('le reste d\'une initiative est montré à la suite de sa barre, en lecture seule ; sans reste, rien', () => {
    const b = vue().bandes[0]
    const v = vue({ bandes: [{ ...(b as NonNullable<typeof b>), barres: [barre('INI-022', '2027-T1', 2, { reste: 3 }), barre('INI-009', '2027-T1', 1, { ligne: 1 })] }] })
    const w = monter(RoadmapSimplifiee, { vue: v, origines: ['metier'], libelleTrimestre: (q: string) => q, libellePortefeuille: (c: string) => c })
    const restes = w.findAll('.reste')
    expect(restes).toHaveLength(1)
    expect(restes[0]?.text()).toBe('reste 3 T')
    expect(restes[0]?.attributes('title')).toContain('3 trimestre')
    expect(w.find('[data-initiative="INI-022"]').attributes('aria-label')).toContain('reste à découper')
    w.unmount()
  })
})
