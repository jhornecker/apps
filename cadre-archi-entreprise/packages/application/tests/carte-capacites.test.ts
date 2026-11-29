import { describe, expect, it } from 'vitest'
import { carteCapacites } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const cap = (id: string, niveau: 'domaine' | 'capacite' | 'sous_capacite', parent: string | null, titre: string, surcharge: object = {}) =>
  objets.capacite({ id, niveau, parent, titre, ...surcharge })
const app = (id: string, caps: [string, 'totale' | 'partielle' | null][], surcharge: object = {}) =>
  objets.application({ id, titre: `Appli ${id}`, liens: caps.map(([cible, couverture]) => ({ type: 'sert', cible, couverture })), ...surcharge })

const scene = async () => {
  const m = monde()
  await m.poser(
    cap('CAP-01', 'domaine', null, 'Relation client'),
    cap('CAP-02', 'domaine', null, 'Distribution'),
    cap('CAP-03', 'domaine', null, 'Domaine retiré', { statut: 'retiree' }),
    cap('CAP-10', 'capacite', 'CAP-01', 'Connaissance client'),
    cap('CAP-11', 'capacite', 'CAP-01', 'Gestion des contacts'),
    cap('CAP-12', 'capacite', 'CAP-01', 'Espace libre-service'),
    cap('CAP-20', 'capacite', 'CAP-02', 'Gestion Rentes', { criticite: 'haute' }),
    cap('CAP-21', 'capacite', 'CAP-02', 'Souscription'),
    cap('CAP-30', 'capacite', 'CAP-03', 'Sous domaine retiré'),
    cap('CAP-40', 'sous_capacite', 'CAP-21', 'Tarification'),
    app('APP-001', [['CAP-10', 'totale']], { time: 'invest' }),
    app('APP-002', [['CAP-10', 'totale']], { time: 'migrate' }),
    app('APP-003', [['CAP-11', 'partielle']], { time: 'tolerate' }),
    app('APP-004', [['CAP-20', 'totale']], { time: 'eliminate' }),
    app('APP-005', [['CAP-40', 'totale']]),
    app('APP-006', [['CAP-10', 'totale']], { statut: 'decommissionnee' }),
    objets.gap({ id: 'G-01', liens: [{ type: 'porte_sur', cible: 'CAP-12' }] }),
    objets.gap({ id: 'G-02', liens: [{ type: 'porte_sur', cible: 'CAP-12' }] }),
    objets.gap({ id: 'G-03', liens: [{ type: 'porte_sur', cible: 'CAP-40' }] }),
    objets.gap({ id: 'G-04', statut: 'couvert', liens: [{ type: 'porte_sur', cible: 'CAP-12' }] }),
    objets.initiative({ liens: [{ type: 'vise', cible: 'G-02', niveau: 'reduit' }] }),
  )
  return m
}

describe('CarteCapacites', () => {
  it('groupe les capacités actives par domaine, sans domaine retiré ni ses capacités', async () => {
    const r = await carteCapacites((await scene()).deps)()
    expect(r.ok && r.valeur.domaines.map((d) => [d.id, d.capacites.map((c) => c.id)])).toEqual([
      ['CAP-01', ['CAP-10', 'CAP-11', 'CAP-12']],
      ['CAP-02', ['CAP-20', 'CAP-21']],
    ])
    expect(r.ok && r.valeur.total).toBe(5)
  })

  it('calcule couverture, nombre d’applications (décommissionnées exclues) et classement TIME le plus sévère', async () => {
    const r = await carteCapacites((await scene()).deps)()
    const cellules = Object.fromEntries((r.ok ? r.valeur.domaines : []).flatMap((d) => d.capacites).map((c) => [c.id, c]))
    expect(cellules['CAP-10']).toMatchObject({ nbApplications: 2, couverture: 'redondante', time: 'migrate' })
    expect(cellules['CAP-11']).toMatchObject({ nbApplications: 1, couverture: 'partielle', time: 'tolerate' })
    expect(cellules['CAP-12']).toMatchObject({ nbApplications: 0, couverture: 'sans_application', time: null })
    expect(cellules['CAP-20']).toMatchObject({ couverture: 'couverte', time: 'eliminate', criticite: 'haute' })
  })

  it('regroupe les sous-capacités dans leur capacité (applications et gaps)', async () => {
    const r = await carteCapacites((await scene()).deps)()
    const souscription = (r.ok ? r.valeur.domaines : []).flatMap((d) => d.capacites).find((c) => c.id === 'CAP-21')
    expect(souscription).toMatchObject({ nbSousCapacites: 1, nbApplications: 1, couverture: 'couverte', gapsOuverts: 1 })
  })

  it('compte les gaps ouverts seulement', async () => {
    const r = await carteCapacites((await scene()).deps)()
    const libre = (r.ok ? r.valeur.domaines : []).flatMap((d) => d.capacites).find((c) => c.id === 'CAP-12')
    expect(libre?.gapsOuverts).toBe(2)
  })

  it('produit les trois alertes', async () => {
    const r = await carteCapacites((await scene()).deps)()
    expect(r.ok && r.valeur.alertes).toEqual({
      sansApplication: [{ id: 'CAP-12', titre: 'Espace libre-service', gapsSansInitiative: ['G-01'] }],
      redondances: [{ id: 'CAP-10', titre: 'Connaissance client', nbApplications: 2 }],
      criticiteARisque: [{ id: 'CAP-20', titre: 'Gestion Rentes', applications: [{ id: 'APP-004', titre: 'Appli APP-004', time: 'eliminate' }] }],
    })
  })

  it('une servante qui n’est pas à éliminer lève l’alerte de risque', async () => {
    const m = await scene()
    await m.poser(app('APP-007', [['CAP-20', 'partielle']], { time: 'invest' }))
    const r = await carteCapacites(m.deps)()
    expect(r.ok && r.valeur.alertes.criticiteARisque).toEqual([])
  })

  it('une carte vide reste valide', async () => {
    const r = await carteCapacites(monde().deps)()
    expect(r.ok && r.valeur).toEqual({ total: 0, domaines: [], alertes: { sansApplication: [], redondances: [], criticiteARisque: [] } })
  })

  it('est ouverte à tout rôle reconnu', async () => {
    for (const role of ['lecteur', 'porteur', 'decideur'] as const) expect((await carteCapacites(monde([role]).deps)()).ok).toBe(true)
  })
})
