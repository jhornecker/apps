import { describe, expect, it } from 'vitest'
import { carteCapacites } from '../src/index.ts'
import { monde, objets } from './outils.ts'

type Niveau = 'zone' | 'quartier' | 'ilot' | 'capacite_metier'
const cap = (id: string, niveau: Niveau, parent: string | null, titre: string, surcharge: object = {}) =>
  objets.capacite({ id, niveau, parent, titre, ...surcharge })
const app = (id: string, caps: [string, 'totale' | 'partielle' | null][], surcharge: object = {}) =>
  objets.application({ id, titre: `Appli ${id}`, liens: caps.map(([cible, couverture]) => ({ type: 'sert', cible, couverture })), ...surcharge })

/**
 * CAP-01 zone (CAP-10 quartier : îlots CAP-20, CAP-21, CAP-22), CAP-02 zone (CAP-11 quartier : îlots CAP-23, CAP-24),
 * CAP-03 zone retirée (CAP-12 quartier, CAP-25 îlot), CAP-13 quartier retiré dans la zone CAP-02.
 */
const scene = async () => {
  const m = monde()
  await m.poser(
    cap('CAP-01', 'zone', null, 'Frontaux et distribution'),
    cap('CAP-02', 'zone', null, 'Coeur de métier'),
    cap('CAP-03', 'zone', null, 'Zone retirée', { statut: 'retiree' }),
    cap('CAP-10', 'quartier', 'CAP-01', 'Relation client'),
    cap('CAP-11', 'quartier', 'CAP-02', 'Gestion des contrats'),
    cap('CAP-12', 'quartier', 'CAP-03', 'Quartier sous zone retirée'),
    cap('CAP-13', 'quartier', 'CAP-02', 'Quartier retiré', { statut: 'retiree' }),
    cap('CAP-20', 'ilot', 'CAP-10', 'Prospection'),
    cap('CAP-21', 'ilot', 'CAP-10', 'Libre-service'),
    cap('CAP-22', 'ilot', 'CAP-10', 'Îlot sans capacité métier'),
    cap('CAP-23', 'ilot', 'CAP-11', 'Rentes', { criticite: 'haute' }),
    cap('CAP-24', 'ilot', 'CAP-11', 'Souscription'),
    cap('CAP-25', 'ilot', 'CAP-12', 'Îlot sous zone retirée'),
    cap('CAP-26', 'ilot', 'CAP-13', 'Îlot sous quartier retiré'),
    cap('CAP-30', 'capacite_metier', 'CAP-20', 'Qualifier un prospect'),
    cap('CAP-31', 'capacite_metier', 'CAP-20', 'Suivre un prospect'),
    cap('CAP-32', 'capacite_metier', 'CAP-21', 'Ouvrir un espace client'),
    cap('CAP-33', 'capacite_metier', 'CAP-23', 'Liquider une rente', { criticite: 'haute' }),
    cap('CAP-34', 'capacite_metier', 'CAP-24', 'Tarifer'),
    cap('CAP-35', 'capacite_metier', 'CAP-24', 'Capacité retirée', { statut: 'retiree' }),
    app('APP-001', [['CAP-30', 'totale']], { time: 'invest' }),
    app('APP-002', [['CAP-30', 'totale']], { time: 'migrate' }),
    app('APP-003', [['CAP-31', 'partielle']], { time: 'tolerate' }),
    app('APP-004', [['CAP-33', 'totale']], { time: 'eliminate' }),
    app('APP-005', [['CAP-34', 'totale'], ['CAP-24', 'partielle']]),
    app('APP-006', [['CAP-30', 'totale']], { statut: 'decommissionnee' }),
    app('APP-007', [['CAP-22', 'totale']], { time: 'invest' }),
    objets.gap({ id: 'G-01', liens: [{ type: 'porte_sur', cible: 'CAP-32' }] }),
    objets.gap({ id: 'G-02', liens: [{ type: 'porte_sur', cible: 'CAP-32' }] }),
    objets.gap({ id: 'G-03', liens: [{ type: 'porte_sur', cible: 'CAP-34' }] }),
    objets.gap({ id: 'G-04', statut: 'couvert', liens: [{ type: 'porte_sur', cible: 'CAP-32' }] }),
    objets.initiative({ liens: [{ type: 'vise', cible: 'G-02', niveau: 'reduit' }] }),
  )
  return m
}
const carte = async (m?: Awaited<ReturnType<typeof scene>>) => {
  const r = await carteCapacites((m ?? (await scene())).deps)()
  if (!r.ok) throw new Error('carte attendue')
  return r.valeur
}
const noeuds = async () => {
  const c = await carte()
  const ilots = c.zones.flatMap((z) => z.quartiers.flatMap((q) => q.ilots))
  return Object.fromEntries([...c.zones, ...c.zones.flatMap((z) => z.quartiers), ...ilots, ...ilots.flatMap((i) => i.capacitesMetier)].map((n) => [n.id, n]))
}

describe('CarteCapacites : imbrication des quatre niveaux', () => {
  it('imbrique zone, quartier, îlot et capacité métier ; ignore ce qui est retiré ou sous un ancêtre retiré', async () => {
    const c = await carte()
    expect(c.zones.map((z) => [z.id, z.quartiers.map((q) => [q.id, q.ilots.map((i) => [i.id, i.capacitesMetier.map((m) => m.id)])])])).toEqual([
      ['CAP-01', [['CAP-10', [['CAP-20', ['CAP-30', 'CAP-31']], ['CAP-21', ['CAP-32']], ['CAP-22', []]]]]],
      ['CAP-02', [['CAP-11', [['CAP-23', ['CAP-33']], ['CAP-24', ['CAP-34']]]]]],
    ])
  })
  it('compte les capacités affichées par niveau', async () => {
    expect((await carte()).totaux).toEqual({ zones: 2, quartiers: 2, ilots: 5, capacitesMetier: 5 })
  })
})

describe('CarteCapacites : agrégation vers les ancêtres', () => {
  it('une capacité métier ne compte que ses propres applications et gaps ouverts (décommissionnées et gaps non ouverts exclus)', async () => {
    const n = await noeuds()
    expect(n['CAP-30']).toMatchObject({ nbApplications: 2, couverture: 'redondante', time: 'migrate' })
    expect(n['CAP-31']).toMatchObject({ nbApplications: 1, couverture: 'partielle', time: 'tolerate' })
    expect(n['CAP-32']).toMatchObject({ nbApplications: 0, couverture: 'sans_application', time: null, gapsOuverts: 2 })
    expect(n['CAP-33']).toMatchObject({ couverture: 'couverte', time: 'eliminate', criticite: 'haute' })
  })
  it('un îlot agrège ses capacités métier (applications distinctes, TIME le plus sévère, gaps) sans être dit redondant : la redondance est réservée à la capacité métier', async () => {
    const n = await noeuds()
    expect(n['CAP-20']).toMatchObject({ nbApplications: 3, couverture: 'couverte', time: 'migrate', gapsOuverts: 0 })
    expect(n['CAP-21']).toMatchObject({ nbApplications: 0, couverture: 'sans_application', gapsOuverts: 2 })
  })
  it('une application qui sert l\'îlot et sa capacité métier compte une fois, avec sa meilleure couverture', async () => {
    const n = await noeuds()
    expect(n['CAP-24']).toMatchObject({ nbApplications: 1, couverture: 'couverte', gapsOuverts: 1 })
  })
  it('un quartier et une zone agrègent tout ce qu\'ils contiennent', async () => {
    const n = await noeuds()
    expect(n['CAP-10']).toMatchObject({ nbApplications: 4, time: 'migrate', gapsOuverts: 2 })
    expect(n['CAP-01']).toMatchObject({ nbApplications: 4, time: 'migrate', gapsOuverts: 2 })
    expect(n['CAP-02']).toMatchObject({ nbApplications: 2, time: 'eliminate', gapsOuverts: 1 })
  })
  it('un îlot sans capacité métier porte ses propres liens', async () => {
    expect((await noeuds())['CAP-22']).toMatchObject({ nbApplications: 1, couverture: 'couverte', time: 'invest' })
  })
})

describe('CarteCapacites : alertes', () => {
  it('produit les trois alertes sur les capacités métier et sur les îlots sans capacité métier', async () => {
    expect((await carte()).alertes).toEqual({
      orphelines: [],
      sansApplication: [{ id: 'CAP-32', titre: 'Ouvrir un espace client', niveau: 'capacite_metier', gapsSansInitiative: ['G-01'] }],
      redondances: [{ id: 'CAP-30', titre: 'Qualifier un prospect', niveau: 'capacite_metier', nbApplications: 2 }],
      criticiteARisque: [{ id: 'CAP-33', titre: 'Liquider une rente', niveau: 'capacite_metier', applications: [{ id: 'APP-004', titre: 'Appli APP-004', time: 'eliminate' }] }],
    })
  })
  it('un îlot sans capacité métier est signalé lui-même, pas ses îlots voisins qui en ont', async () => {
    const m = await scene()
    await m.poser(cap('CAP-27', 'ilot', 'CAP-10', 'Îlot vide', { criticite: 'haute' }), app('APP-008', [['CAP-27', 'totale']], { time: 'eliminate' }), cap('CAP-28', 'ilot', 'CAP-11', 'Îlot sans rien'))
    const a = (await carte(m)).alertes
    expect(a.sansApplication.map((x) => [x.id, x.niveau])).toEqual([['CAP-32', 'capacite_metier'], ['CAP-28', 'ilot']])
    expect(a.criticiteARisque.map((x) => [x.id, x.niveau])).toEqual([['CAP-27', 'ilot'], ['CAP-33', 'capacite_metier']])
  })
  it('une servante qui n\'est pas à éliminer lève l\'alerte de risque', async () => {
    const m = await scene()
    await m.poser(app('APP-009', [['CAP-33', 'partielle']], { time: 'invest' }))
    expect((await carte(m)).alertes.criticiteARisque).toEqual([])
  })
  it('un îlot ne double pas l\'alerte de ses capacités métier', async () => {
    const a = (await carte()).alertes
    expect([...a.sansApplication, ...a.redondances, ...a.criticiteARisque].some((x) => x.niveau === 'ilot')).toBe(false)
  })
})

describe('CarteCapacites : cas limites', () => {
  it('une carte vide reste valide', async () => {
    const r = await carteCapacites(monde().deps)()
    expect(r.ok && r.valeur).toEqual({ totaux: { zones: 0, quartiers: 0, ilots: 0, capacitesMetier: 0 }, zones: [], orphelines: [], alertes: { orphelines: [], sansApplication: [], redondances: [], criticiteARisque: [] } })
  })
  it('une zone sans quartier est affichée, vide', async () => {
    const m = monde()
    await m.poser(cap('CAP-01', 'zone', null, 'Seule'))
    expect((await carte(m)).zones).toMatchObject([{ id: 'CAP-01', quartiers: [], couverture: 'sans_application' }])
  })
  it('est ouverte à tout rôle reconnu', async () => {
    for (const role of ['lecteur', 'porteur', 'decideur'] as const) expect((await carteCapacites(monde([role]).deps)()).ok).toBe(true)
  })
})

describe('CarteCapacites : capacités orphelines', () => {
  const avecOrphelines = async () => {
    const m = await scene()
    await m.poser(
      cap('CAP-40', 'quartier', null, 'Quartier orphelin'),
      cap('CAP-41', 'ilot', 'CAP-40', 'Îlot du quartier orphelin'),
      cap('CAP-42', 'capacite_metier', 'CAP-41', 'Métier du quartier orphelin'),
      cap('CAP-43', 'ilot', null, 'Îlot orphelin', { criticite: 'haute' }),
      cap('CAP-44', 'capacite_metier', 'CAP-43', 'Métier de l’îlot orphelin'),
      cap('CAP-45', 'capacite_metier', null, 'Alpha métier orphelin'),
      cap('CAP-46', 'ilot', null, 'Îlot orphelin retiré', { statut: 'retiree' }),
      cap('CAP-47', 'quartier', null, 'Aaa quartier orphelin'),
      app('APP-010', [['CAP-44', 'totale']], { time: 'invest' }),
      objets.gap({ id: 'G-10', liens: [{ type: 'porte_sur', cible: 'CAP-44' }] }),
    )
    return m
  }

  it('liste les orphelines actives avec leur sous-arbre, triées par niveau puis titre', async () => {
    const c = await carte(await avecOrphelines())
    expect(c.orphelines.map((o) => [o.id, o.niveau])).toEqual([
      ['CAP-47', 'quartier'], ['CAP-40', 'quartier'], ['CAP-43', 'ilot'], ['CAP-45', 'capacite_metier'],
    ])
    const quartier = c.orphelines.find((o) => o.id === 'CAP-40')
    expect(quartier).toMatchObject({ titre: 'Quartier orphelin', statut: 'active', couverture: 'sans_application', enfants: [{ id: 'CAP-41', enfants: [{ id: 'CAP-42', enfants: [] }] }] })
    // Couverture agrégée du sous-arbre, comme ailleurs.
    const ilot = c.orphelines.find((o) => o.id === 'CAP-43')
    expect(ilot).toMatchObject({ nbApplications: 1, couverture: 'couverte', time: 'invest', gapsOuverts: 1, criticite: 'haute', enfants: [{ id: 'CAP-44', nbApplications: 1 }] })
  })

  it('ne compte pas les orphelines dans les agrégats des zones et garde la carte rattachée intacte', async () => {
    const avant = await carte()
    const apres = await carte(await avecOrphelines())
    expect(apres.zones).toEqual(avant.zones)
    expect(avant.orphelines).toEqual([])
  })

  it('les totaux comptent les orphelines et leurs descendants actifs', async () => {
    const avant = (await carte()).totaux
    const t = (await carte(await avecOrphelines())).totaux
    expect(t).toEqual({ zones: avant.zones, quartiers: avant.quartiers + 2, ilots: avant.ilots + 2, capacitesMetier: avant.capacitesMetier + 3 })
  })

  it('l’alerte « capacités orphelines » liste les racines (nombre = longueur), sans toucher aux autres alertes', async () => {
    const avant = await carte()
    const c = await carte(await avecOrphelines())
    expect(c.alertes.orphelines).toEqual([
      { id: 'CAP-47', titre: 'Aaa quartier orphelin', niveau: 'quartier' }, { id: 'CAP-40', titre: 'Quartier orphelin', niveau: 'quartier' },
      { id: 'CAP-43', titre: 'Îlot orphelin', niveau: 'ilot' }, { id: 'CAP-45', titre: 'Alpha métier orphelin', niveau: 'capacite_metier' },
    ])
    expect(c.alertes.sansApplication).toEqual(avant.alertes.sansApplication)
    expect(c.alertes.redondances).toEqual(avant.alertes.redondances)
    expect(c.alertes.criticiteARisque).toEqual(avant.alertes.criticiteARisque)
    expect(avant.alertes.orphelines).toEqual([])
  })

  it('un sous-arbre d’orpheline retirée, ou un enfant retiré, n’apparaît pas', async () => {
    const m = await avecOrphelines()
    await m.poser(cap('CAP-48', 'capacite_metier', 'CAP-43', 'Métier retiré', { statut: 'retiree' }))
    const c = await carte(m)
    expect(c.orphelines.map((o) => o.id)).not.toContain('CAP-46')
    expect(c.orphelines.find((o) => o.id === 'CAP-43')?.enfants.map((e) => e.id)).toEqual(['CAP-44'])
  })

  it('une zone sans parent n’est jamais orpheline', async () => {
    const c = await carte()
    expect(c.orphelines).toEqual([])
    expect(c.alertes.orphelines).toEqual([])
  })
})
