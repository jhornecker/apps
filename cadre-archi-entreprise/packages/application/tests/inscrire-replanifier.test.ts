/* eslint-disable @typescript-eslint/no-explicit-any -- objets lus du dépôt, relus par propriétés dans les assertions */
import { DecisionId, InstanceId, RevueIniId, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { IdentiteMemoire, inscrireDecision, lireGesteDecision, lireSeanceGeste, replanifierPoint, soumettreDecision } from '../src/index.ts'
import { preparerRevue } from '../src/commandes/revues-gestion.ts'
import { proposerDecisionRevue, rendreDecisionRevue } from '../src/commandes/revues-decision.ts'
import { commeAdmin, commeDecideur, INI, mondeRevues, revuesDe, seance, SEANCE, SEANCE_2 } from './revues-outils.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E35-P2 : inscrire une décision (sans valider l'ordre du jour) et replanifier un point ; la séance de la revue d'une porte suit.

const E1 = RevueIniId.parse('INI-001-E1')
const ADR = DecisionId.parse('ADR-001')
const AUTRE = DecisionId.parse('ADR-002')
const SEANCE_AR = InstanceId.parse('INS-03')
const SEANCE_AR_2 = InstanceId.parse('INS-04')
const lu = async (m: Monde, id: string) => ((await m.depot.lire(id as ObjetId)) as unknown as { valeur: Record<string, any> }).valeur
const inscription = (cible: string, ordre: number | null = null, dureeMin: number | null = null) => ({ type: 'inscrit_a', cible, ordre, dureeMin, issue: null })

/** Séances de revue d'architecture, deux ADR dont l'un est déjà inscrit à INS-03 (en 1re place, 20 min). */
const mondeAdr = async (statutSeance: string = 'ordre_du_jour_valide', adr: object = {}) => {
  const m = monde(['architecte'], 'a.durand')
  await m.poser(
    objets.revue({ id: SEANCE_AR, statut: statutSeance, date: '2027-02-10', dureeMin: 60 }), objets.revue({ id: SEANCE_AR_2, date: '2027-03-10' }),
    objets.revue({ id: 'INS-05', date: '2027-03-11', typeInstance: 'comite_investissement', organe: null }),
    objets.adr({ id: AUTRE, statut: 'soumise', corps: 'x', liens: [inscription(SEANCE_AR, 1, 20)] }),
    objets.adr({ statut: 'soumise', corps: 'x', ...adr }),
  )
  return m
}

describe('inscrireDecision (UX-E35 § 4.1)', () => {
  it('ajoute le point en dernier, garde les autres et ne change pas le statut de la séance', async () => {
    const m = await mondeAdr()
    const r = await inscrireDecision(m.deps)({ revue: SEANCE_AR, decision: ADR, dureeMin: 15 })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect((await lu(m, ADR)).liens).toContainEqual({ type: 'inscrit_a', cible: SEANCE_AR, ordre: 2, dureeMin: 15, issue: null })
    expect((await lu(m, AUTRE)).liens).toContainEqual(inscription(SEANCE_AR, 1, 20))
    expect((await lu(m, SEANCE_AR)).statut).toBe('ordre_du_jour_valide')
  })

  it('une séance seulement planifiée reste planifiée ; sans durée, la durée est nulle', async () => {
    const m = await mondeAdr('planifiee')
    expect((await inscrireDecision(m.deps)({ revue: SEANCE_AR, decision: ADR })).ok).toBe(true)
    expect((await lu(m, SEANCE_AR)).statut).toBe('planifiee')
    expect((await lu(m, ADR)).liens.find((l: any) => l.type === 'inscrit_a')).toMatchObject({ ordre: 2, dureeMin: null })
  })

  it('refuse une séance tenue ou close, une décision rendue, une décision déjà inscrite et une séance qui ne convient pas', async () => {
    for (const statut of ['tenue', 'close']) {
      const m = await mondeAdr(statut)
      expect(await inscrireDecision(m.deps)({ revue: SEANCE_AR, decision: ADR })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    }
    const rendue = await mondeAdr('planifiee', { statut: 'acceptee', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-01' }] })
    expect(await inscrireDecision(rendue.deps)({ revue: SEANCE_AR, decision: ADR })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const m = await mondeAdr('planifiee')
    expect(await inscrireDecision(m.deps)({ revue: SEANCE_AR, decision: AUTRE })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'deja_inscrite' } })
    expect(await inscrireDecision(m.deps)({ revue: InstanceId.parse('INS-05'), decision: AUTRE })).toMatchObject({ ok: false, erreur: { detail: 'deja_inscrite' } })
    expect(await inscrireDecision(m.deps)({ revue: InstanceId.parse('INS-05'), decision: ADR })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'seance_ne_convient_pas' } })
    expect((await lu(m, ADR)).liens.filter((l: any) => l.type === 'inscrit_a')).toHaveLength(0)
  })

  it('droits : l\'architecte seulement ; entrée invalide refusée', async () => {
    const m = await mondeAdr('planifiee')
    for (const roles of [['decideur'], ['porteur'], ['lecteur']] as const) {
      const autre = { ...m.deps, identite: IdentiteMemoire.avecRoles('x.autre', ...roles) }
      expect(await inscrireDecision(autre)({ revue: SEANCE_AR, decision: ADR })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'inscrireDecision' } })
    }
    expect(await inscrireDecision(m.deps)({ revue: SEANCE_AR, decision: ADR, dureeMin: 0 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await inscrireDecision(m.deps)({ revue: 'x' as never, decision: ADR })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

/** Porte B de INI-001 sans séance, sa décision en brouillon (non inscrite). */
const porteSansSeance = async () => {
  const m = await mondeRevues()
  const a = commeAdmin(m)
  const r = await preparerRevue(a)({ id: INI, type: 'b', budgetPropose: { ecart: { dureeTrimestres: 2 } } })
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  const d = await proposerDecisionRevue(a)({ revue: E1, issue: 'go' })
  if (!d.ok) throw new Error(JSON.stringify(d.erreur))
  return { m, a, id: d.valeur.id }
}

describe('inscrireDecision et replanifierPoint pour une porte (UX-E35 § 4.1 et 4.2)', () => {
  it('inscrire une porte change aussi la séance de sa revue, dans la même opération', async () => {
    const { m, id } = await porteSansSeance()
    expect((await revuesDe(m))?.revues[0]?.seance).toBeNull()
    expect((await inscrireDecision(m.deps)({ revue: SEANCE, decision: id })).ok).toBe(true)
    expect((await revuesDe(m))?.revues[0]?.seance).toBe(SEANCE)
    expect((await lu(m, id)).liens).toContainEqual({ type: 'inscrit_a', cible: SEANCE, ordre: 1, dureeMin: null, issue: null })
  })

  it('replanifier déplace le point (durée gardée, dernier rang), trace le déplacement et la revue suit', async () => {
    const { m, id } = await porteSansSeance()
    await inscrireDecision(m.deps)({ revue: SEANCE, decision: id, dureeMin: 25 })
    await m.poser(objets.adr({ id: AUTRE, typeInstance: 'comite_investissement', statut: 'soumise', corps: 'x', liens: [inscription(SEANCE_2, 3, 10)] }))
    const r = await replanifierPoint(m.deps)({ decision: id, de: SEANCE, vers: SEANCE_2 })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    const d = await lu(m, id)
    expect(d.liens.filter((l: any) => l.type === 'inscrit_a')).toEqual([{ type: 'inscrit_a', cible: SEANCE_2, ordre: 4, dureeMin: 25, issue: null }])
    expect(d.trace.at(-1)).toMatchObject({ nature: 'transition', motif: `Replanifiée de ${SEANCE} vers ${SEANCE_2}` })
    expect((await revuesDe(m))?.revues[0]?.seance).toBe(SEANCE_2)
  })

  it('refuse une séance qui ne convient pas à la revue (autre type d\'instance)', async () => {
    const { m, id } = await porteSansSeance()
    await m.poser(objets.revue({ id: SEANCE_AR, date: '2027-02-10' }))
    expect(await inscrireDecision(m.deps)({ revue: SEANCE_AR, decision: id })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'seance_ne_convient_pas' } })
    expect((await revuesDe(m))?.revues[0]?.seance).toBeNull()
  })
})

describe('replanifierPoint (UX-E35 § 4.2)', () => {
  it('déplace le point sans issue vers une autre séance à venir du même type : lien, durée, rang, trace', async () => {
    const m = await mondeAdr('planifiee')
    await m.poser(objets.adr({ id: 'ADR-003', statut: 'soumise', corps: 'x', liens: [inscription(SEANCE_AR_2, 2, 5)] }))
    const r = await replanifierPoint(m.deps)({ decision: AUTRE, de: SEANCE_AR, vers: SEANCE_AR_2 })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    const d = await lu(m, AUTRE)
    expect(d.liens.filter((l: any) => l.type === 'inscrit_a')).toEqual([{ type: 'inscrit_a', cible: SEANCE_AR_2, ordre: 3, dureeMin: 20, issue: null }])
    expect(d.trace.at(-1)).toMatchObject({ de: 'soumise', vers: 'soumise', motif: `Replanifiée de ${SEANCE_AR} vers ${SEANCE_AR_2}` })
    expect((await lu(m, 'ADR-003')).liens).toContainEqual(inscription(SEANCE_AR_2, 2, 5))
  })

  it('« requis avant » suit le point quand il désignait la séance de départ (D6)', async () => {
    const m = await mondeAdr('planifiee')
    await m.poser(objets.initiative({ id: 'INI-001', titre: 'Initiative' }), objets.adr({ id: 'ADR-004', statut: 'soumise', corps: 'x', liens: [inscription(SEANCE_AR, 2, 5), { type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: SEANCE_AR }] }))
    const rp = await replanifierPoint(m.deps)({ decision: 'ADR-004', de: SEANCE_AR, vers: SEANCE_AR_2 })
    expect(rp.ok, JSON.stringify(rp)).toBe(true)
    expect((await lu(m, 'ADR-004')).liens.find((l: any) => l.type === 'decide_pour').requisAvant).toBe(SEANCE_AR_2)
  })

  it('refuse : même séance, point absent, séance de départ ou d\'arrivée tenue ou close, arrivée passée, autre type d\'instance, décision rendue', async () => {
    const m = await mondeAdr('planifiee')
    const rep = (e: object) => replanifierPoint(m.deps)({ decision: AUTRE, de: SEANCE_AR, vers: SEANCE_AR_2, ...e })
    expect(await rep({ vers: SEANCE_AR })).toMatchObject({ ok: false, erreur: { detail: 'meme_seance' } })
    expect(await rep({ de: SEANCE_AR_2, vers: SEANCE_AR })).toMatchObject({ ok: false, erreur: { detail: 'point_introuvable' } })
    expect(await replanifierPoint(m.deps)({ decision: ADR, de: SEANCE_AR, vers: SEANCE_AR_2 })).toMatchObject({ ok: false, erreur: { detail: 'point_introuvable' } })
    expect(await rep({ vers: InstanceId.parse('INS-05') })).toMatchObject({ ok: false, erreur: { detail: 'seance_ne_convient_pas' } })
    await m.poser(objets.revue({ id: 'INS-06', date: '2026-11-01', statut: 'planifiee' }), objets.revue({ id: 'INS-07', date: '2027-04-01', statut: 'tenue' }), objets.revue({ id: 'INS-08', date: '2027-04-02', statut: 'close' }))
    expect(await rep({ vers: InstanceId.parse('INS-06') })).toMatchObject({ ok: false, erreur: { detail: 'seance_passee' } })
    for (const id of ['INS-07', 'INS-08']) expect(await rep({ vers: InstanceId.parse(id) })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const tenue = await mondeAdr('tenue')
    expect(await replanifierPoint(tenue.deps)({ decision: AUTRE, de: SEANCE_AR, vers: SEANCE_AR_2 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const rendue = await mondeAdr('planifiee')
    await rendue.poser(objets.adr({ id: AUTRE, statut: 'acceptee', corps: 'x', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-01' }, inscription(SEANCE_AR, 1, 20)] }))
    expect(await replanifierPoint(rendue.deps)({ decision: AUTRE, de: SEANCE_AR, vers: SEANCE_AR_2 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await lu(m, AUTRE)).liens).toContainEqual(inscription(SEANCE_AR, 1, 20))
  })

  it('droits : l\'architecte seulement', async () => {
    const m = await mondeAdr('planifiee')
    const autre = { ...m.deps, identite: IdentiteMemoire.avecRoles('x.autre', 'decideur') }
    expect(await replanifierPoint(autre)({ decision: AUTRE, de: SEANCE_AR, vers: SEANCE_AR_2 })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'replanifierPoint' } })
  })
})

describe('rendreDecisionRevue en séance démarrée (UX-E35 § 4.8)', () => {
  it('accepte une séance tenue ; refuse une séance close', async () => {
    for (const [statut, attendu] of [['tenue', true], ['close', false]] as const) {
      const { m, a, id } = await porteSansSeance()
      await inscrireDecision(m.deps)({ revue: SEANCE, decision: id })
      await soumettreDecision(a)({ id })
      await m.poser(seance(SEANCE, '2027-01-26', { statut }))
      const r = await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: 'O1' as never, choix: 'valide', seance: SEANCE })
      expect(r.ok, JSON.stringify(r)).toBe(attendu)
    }
  })
})

describe('lectures du geste et de la séance (UX-E35 § 2.1, 4.2, 4.9)', () => {
  it('chaque point de séance porte sa catégorie ; le titre n\'est jamais lu', async () => {
    const { m, id } = await porteSansSeance()
    await inscrireDecision(m.deps)({ revue: SEANCE, decision: id })
    await m.poser(
      objets.adr({ id: 'ADR-007', typeDecision: 'arbitrage', titre: 'Porte B pour le portail', typeInstance: 'comite_investissement', statut: 'soumise', corps: 'x', liens: [inscription(SEANCE, 2, null)] }),
      objets.adr({ id: 'ADR-008', typeDecision: 'avis_architecture', typeInstance: 'comite_investissement', statut: 'soumise', corps: 'x', liens: [inscription(SEANCE, 3, null)] }),
    )
    const r = await lireSeanceGeste(m.deps)({ id: SEANCE })
    expect(r.ok && r.valeur.points.map((p) => [p.decision, p.categorie])).toEqual([[id, 'porte_b'], ['ADR-007', 'autres'], ['ADR-008', 'design_authority']])
  })

  it('une porte A est rangée en porte_a', async () => {
    const m = await mondeRevues()
    const a = commeAdmin(m)
    const r = await preparerRevue(a)({ id: INI, type: 'a', seance: SEANCE })
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    const d = await proposerDecisionRevue(a)({ revue: RevueIniId.parse(r.valeur.revue.id), issue: 'go' })
    if (!d.ok) throw new Error(JSON.stringify(d.erreur))
    const s = await lireSeanceGeste(m.deps)({ id: SEANCE })
    expect(s.ok && s.valeur.points[0]?.categorie).toBe('porte_a')
  })

  it('le geste sert les séances possibles de toute décision (à venir, bon type, la courante toujours) et la séance courante', async () => {
    const m = await mondeAdr('ordre_du_jour_valide')
    await m.poser(objets.revue({ id: 'INS-06', date: '2026-11-01' }), objets.revue({ id: 'INS-07', date: '2027-04-01', statut: 'close' }))
    const r = await lireGesteDecision(m.deps)({ id: AUTRE })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.seance).toMatchObject({ id: SEANCE_AR, statut: 'ordre_du_jour_valide' })
    expect(r.valeur.seancesPossibles.map((s) => s.id)).toEqual([SEANCE_AR, SEANCE_AR_2])
    const libre = await lireGesteDecision(m.deps)({ id: ADR })
    expect(libre.ok && libre.valeur.seance).toBeNull()
    expect(libre.ok && libre.valeur.seancesPossibles.map((s) => s.id)).toEqual([SEANCE_AR, SEANCE_AR_2])
  })

  it('une décision rendue n\'a aucune séance possible', async () => {
    const m = await mondeAdr('planifiee', { statut: 'acceptee', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-01' }] })
    const r = await lireGesteDecision(m.deps)({ id: ADR })
    expect(r.ok && r.valeur.seancesPossibles).toEqual([])
  })
})

