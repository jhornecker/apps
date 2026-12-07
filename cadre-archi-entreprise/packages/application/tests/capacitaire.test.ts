import { describe, expect, it } from 'vitest'
import type { ScnId } from '@cadre/domaine'
import { lireCapacitaireRoadmap, lireCapacitaireSquads, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const ACTIVE = ['architecture', 'capacite'] as const
const SCN = 'SCN-001' as ScnId
const PARAM = new ParametragePortefeuillesMemoire({
  portefeuilles: [
    { code: 'digital', libelle: 'Digital', enveloppeSquads: 2, gabarits: [{ code: 'sq', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000, coutExtensionPersonneAn: 100000 }] },
    { code: 'finance', libelle: 'Finance', enveloppeSquads: 1, gabarits: [{ code: 'sq', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000, coutExtensionPersonneAn: 100000 }] },
  ],
  equipesTransverses: [{ code: 'archi', libelle: 'Architecture', capaciteJTrimestre: 110, mode: 'pourcentage', valeurs: { simple: 10, moyenne: 15, complexe: 20 } }],
})
const ini = (id: string, extra: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', statut: 'en_instruction', ...extra })
const avec = (m: Monde, extensions: readonly string[] = ACTIVE) => ({ ...m.deps, portefeuilles: PARAM, extensions: extensions as never })

const jeu = async (m: Monde) =>
  m.poser(
    ini('INI-001', { chargeJh: 880, complexite: 'complexe' }),
    ini('INI-002', { chargeJh: 440, liens: [{ type: 'depend_de', cible: 'INI-001' }] }),
    ini('INI-003', { chargeJh: 3000, priorite: 'p3' }),
    ini('INI-004', { chargeJh: null }),
    ini('INI-010', { portefeuille: 'finance', chargeJh: 440, dateSouhaitee: '2027-T1' }),
    objets.scenario({ id: 'SCN-001', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 4 }, { lot: 'INI-002', debut: '2027-T1', duree: 2 }, { lot: 'INI-003', debut: '2027-T1', duree: 4 }, { lot: 'INI-004', debut: '2027-T1', duree: 1 }] }),
  )

describe('lireCapacitaireSquads (L4-E04-F03)', () => {
  it('répartit les lots par squad, relais entre squads, hors capacité, non chiffrés, verdict du moteur et origines', async () => {
    const m = monde(['lecteur']); await jeu(m)
    const r = await lireCapacitaireSquads(avec(m))({ scenario: SCN })
    if (!r.ok) throw new Error('lecture attendue')
    const v = r.valeur
    expect(v.annee).toBe(2027)
    expect(v.repartition.lignes.map((l) => l.code)).toEqual(['S1', 'S2'])
    expect(v.repartition.lignes[0]?.blocs.map((b) => b.cle)).toEqual(['INI-001'])
    expect(v.repartition.lignes[1]?.blocs.map((b) => [b.cle, b.relais])).toEqual([['INI-002', ['INI-001']]])
    expect(v.repartition.horsCapacite.map((b) => b.cle)).toEqual(['INI-003'])
    expect(v.repartition.nonChiffres).toEqual(['INI-004'])
    expect(v.verdict).toBe('ne_rentre_pas')
    expect(v.origines['INI-001']).toBe('metier')
    expect(v.insights.map((i) => i.code)).toEqual(expect.arrayContaining(['hors_capacite', 'relais']))
    expect(v.enveloppe).toBe(2)
  })
  it('même verdict que lireCapacite : aucun second calcul du besoin', async () => {
    const m = monde(['lecteur']); await jeu(m)
    const { lireCapacite } = await import('../src/index.ts')
    const cap = await lireCapacite(avec(m))({ scenario: SCN })
    const r = await lireCapacitaireSquads(avec(m))({ scenario: SCN })
    expect(r.ok && cap.ok && r.valeur.verdict === cap.valeur.vue.verdict).toBe(true)
  })
  it('extension inactive : extension_inactive, aucune lecture ; scénario inconnu ; entrée invalide ; rôle inconnu', async () => {
    const m = monde(['lecteur']); await jeu(m)
    expect(await lireCapacitaireSquads(avec(m, ['architecture']))({ scenario: SCN })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'capacite' } })
    expect(await lireCapacitaireSquads(avec(m))({ scenario: 'SCN-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireCapacitaireSquads(avec(m))({ scenario: '../x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireCapacitaireSquads(avec(m))({ scenario: SCN, annee: 1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('squad du scénario : proposée tant que le scénario n’est pas élu', async () => {
    const m = monde(['lecteur']); await jeu(m)
    await m.poser(objets.scenario({ id: 'SCN-002', squads: [{ code: 'D3', debut: '2027-07', fin: '2028-06', gabarit: null, pretePar: null, decision: null }], placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 4 }] }))
    const r = await lireCapacitaireSquads(avec(m))({ scenario: 'SCN-002' as ScnId })
    expect(r.ok && r.valeur.repartition.lignes.map((l) => [l.code, l.etat])).toEqual([['S1', null], ['S2', null], ['D3', 'proposee']])
  })
})

describe('lireCapacitaireRoadmap (L4-E09-F03)', () => {
  it('une bande par portefeuille de la composition : dates des initiatives par défaut (UX-E12-F01), scénario ou dates souhaitées si choisis ; résumé et lecture calculés', async () => {
    const m = monde(['lecteur']); await jeu(m)
    const r = await lireCapacitaireRoadmap(avec(m))({})
    if (!r.ok) throw new Error('lecture attendue')
    const v = r.valeur
    expect(v.bandes.map((b) => [b.portefeuille, b.source.type])).toEqual([['digital', 'initiatives'], ['finance', 'initiatives']])
    expect(v.fenetre.trimestres).toHaveLength(8)
    expect(v.bandes[1]?.insights.map((i) => i.code)).not.toContain('capa_non_arbitre')
    const souhaite = await lireCapacitaireRoadmap(avec(m))({ selection: [{ portefeuille: 'finance', choix: 'souhaite' }] })
    expect(souhaite.ok && souhaite.valeur.bandes[1]?.source).toEqual({ type: 'souhaite' })
    expect(souhaite.ok && souhaite.valeur.bandes[1]?.insights.map((i) => i.code)).toContain('capa_non_arbitre')
    expect(v.resume.squads).toBe(3)
    expect(v.resume.coutTotal).toBe(v.bandes.reduce((s, b) => s + b.vue.cout.total.total, 0))
    expect(v.etat).toBe('non_arbitree')
  })
  it('sélection d’un scénario : sa capacité, verdict par trimestre, propositions nommées ; une seule ligne de besoin par trimestre', async () => {
    const m = monde(['lecteur']); await jeu(m)
    const r = await lireCapacitaireRoadmap(avec(m))({ selection: [{ portefeuille: 'digital', choix: SCN }] as never })
    if (!r.ok) throw new Error('lecture attendue')
    const digital = r.valeur.bandes.find((b) => b.portefeuille === 'digital')
    expect(digital?.source).toMatchObject({ type: 'scenario', id: SCN })
    expect(digital?.vue.verdict).toBe('ne_rentre_pas')
    expect(digital?.vue.trimestres).toHaveLength(8)
    expect(digital?.insights.map((i) => i.code)).toContain('capa_ne_rentre_pas')
    expect(r.valeur.etat).toBe('simulee')
  })
  it('même fenêtre et mêmes chiffres que lireCapacite pour le scénario affiché', async () => {
    const m = monde(['lecteur']); await jeu(m)
    const { lireCapacite } = await import('../src/index.ts')
    const cap = await lireCapacite(avec(m))({ scenario: SCN })
    const r = await lireCapacitaireRoadmap(avec(m))({ selection: [{ portefeuille: 'digital', choix: SCN }] as never })
    expect(r.ok && cap.ok && JSON.stringify(r.valeur.bandes.find((b) => b.portefeuille === 'digital')?.vue)).toBe(cap.ok ? JSON.stringify(cap.valeur.vue) : '')
  })
  it('transverse : besoin additionné des portefeuilles de la composition, par équipe et par trimestre', async () => {
    const m = monde(['lecteur']); await jeu(m)
    await m.poser(ini('INI-011', { portefeuille: 'finance', chargeJh: 880, complexite: 'complexe', dateSouhaitee: '2027-T1' }))
    const r = await lireCapacitaireRoadmap(avec(m))({ selection: [{ portefeuille: 'digital', choix: SCN }] as never })
    const archi = r.ok ? r.valeur.transverse.equipes.find((e) => e.code === 'archi') : undefined
    // INI-001 (digital, scénario) : 880 jh × 20 % sur 4 trimestres = 44 j ; INI-011 (finance, souhaité) : 880 jh sur ses placements souhaités
    expect(archi?.trimestres[0]?.besoin).toBeGreaterThanOrEqual(44)
    expect(r.ok && Object.keys(r.valeur.transverse.titres)).toContain('INI-011')
  })
  it('extension inactive, entrée invalide', async () => {
    const m = monde(['lecteur']); await jeu(m)
    expect(await lireCapacitaireRoadmap(avec(m, ['architecture']))({})).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'capacite' } })
    expect(await lireCapacitaireRoadmap(avec(m))({ annee: 12 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
