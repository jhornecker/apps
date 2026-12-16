import { DecisionId, IniId, InstanceId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { IdentiteMemoire, deciderAdr } from '../src/index.ts'
import { demanderAvisArchitectureRevue, forcerAttendu, renseignerAttenduRevue } from '../src/commandes/revues-attendus.ts'
import { preparerRevue } from '../src/commandes/revues-gestion.ts'
import { INI, mondeRevues, mondeRevuesManuel, PORTEUR, revueBrute, revuesDe } from './revues-outils.ts'
import { RevueIniId } from '@cadre/domaine'

const E1 = RevueIniId.parse('INI-001-E1')
const AVIS = DecisionId.parse('DEC-050')
/** Initiative dont la porte A a reçu un avis « avec réserves » (rattaché à la revue). */
const AVEC_RESERVES = { revues: [revueBrute({ type: 'a', avisArchi: AVIS, avis: 'avec_reserves' })], compteurRevues: 1 }
const AUTRE = IniId.parse('INI-002')

describe('renseignerAttenduRevue', () => {
  it('déclare l\'attendu manuel « note_comite » avec sa note, puis le retire en le remettant à non démarré', async () => {
    const m = await mondeRevuesManuel(['architecte'], 'a.durand', { revues: [revueBrute()], compteurRevues: 1 })
    expect((await renseignerAttenduRevue(m.deps)({ id: INI, revue: E1, code: 'note_comite', statut: 'fourni', note: 'Dossier validé' })).ok).toBe(true)
    expect((await revuesDe(m))?.revues[0]?.attendus).toMatchObject([{ code: 'note_comite', statut: 'fourni', note: 'Dossier validé' }])
    await renseignerAttenduRevue(m.deps)({ id: INI, revue: E1, code: 'note_comite', statut: 'non_demarre' })
    expect((await revuesDe(m))?.revues[0]?.attendus).toEqual([])
  })

  it('refuse un attendu calculé, un code hors paramétrage et une revue tranchée', async () => {
    const m = await mondeRevuesManuel(['architecte'], 'a.durand', { revues: [revueBrute()], compteurRevues: 1 })
    expect(await renseignerAttenduRevue(m.deps)({ id: INI, revue: E1, code: 'hld', statut: 'fourni' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'attendu_derive' } })
    expect(await renseignerAttenduRevue(m.deps)({ id: INI, revue: E1, code: 'inconnu', statut: 'fourni' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'code' } })
    const t = await mondeRevues(['architecte'], 'a.durand', { revues: [revueBrute({ issue: 'go', trancheeLe: '2026-11-25' })], compteurRevues: 1 })
    expect(await renseignerAttenduRevue(t.deps)({ id: INI, revue: E1, code: 'note_comite', statut: 'fourni' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'revue_tranchee' } })
    expect((await revuesDe(m))?.revues[0]?.attendus).toEqual([])
  })

  it('refuse une revue d\'une autre initiative que celle du chemin, une note trop longue et une entrée hors schéma', async () => {
    const m = await mondeRevuesManuel(['architecte'], 'a.durand', { revues: [revueBrute()], compteurRevues: 1 })
    expect(await renseignerAttenduRevue(m.deps)({ id: AUTRE, revue: E1, code: 'note_comite', statut: 'fourni' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await renseignerAttenduRevue(m.deps)({ id: INI, revue: E1, code: 'note_comite', statut: 'fourni', note: 'x'.repeat(600) })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await renseignerAttenduRevue(m.deps)({ id: INI, revue: E1, code: 'note_comite', statut: 'bof' } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('droits : le porteur de l\'initiative oui, un porteur étranger et un lecteur non', async () => {
    const proprio = await mondeRevuesManuel(['porteur'], PORTEUR, { revues: [revueBrute()], compteurRevues: 1 })
    expect((await renseignerAttenduRevue(proprio.deps)({ id: INI, revue: E1, code: 'note_comite', statut: 'partiel' })).ok).toBe(true)
    const autre = { ...proprio.deps, identite: IdentiteMemoire.avecRoles('p.autre', 'porteur') }
    expect(await renseignerAttenduRevue(autre)({ id: INI, revue: E1, code: 'note_comite', statut: 'fourni' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'renseignerAttenduRevue' } })
    const lecteur = { ...proprio.deps, identite: IdentiteMemoire.avecRoles('l.lecteur', 'lecteur') }
    expect(await renseignerAttenduRevue(lecteur)({ id: INI, revue: E1, code: 'note_comite', statut: 'fourni' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'renseignerAttenduRevue' } })
  })
})

describe('forcerAttendu', () => {
  it('force « archi_simple » partiel à cause d\'un avis avec réserves, avec motif, auteur et date', async () => {
    const m = await mondeRevues(['architecte'], 'a.durand', AVEC_RESERVES)
    expect((await forcerAttendu(m.deps)({ id: INI, revue: E1, code: 'archi_simple', motif: 'Réserves levées en séance' })).ok).toBe(true)
    expect((await revuesDe(m))?.revues[0]?.attendus).toMatchObject([{ code: 'archi_simple', force: true, motif: 'Réserves levées en séance', par: 'a.durand', le: '2026-11-29' }])
  })

  it('refuse sans motif, sans cause (pas d\'avis avec réserves), pour un code non forçable, et sur une revue tranchée', async () => {
    const m = await mondeRevues(['architecte'], 'a.durand', AVEC_RESERVES)
    expect(await forcerAttendu(m.deps)({ id: INI, revue: E1, code: 'archi_simple', motif: '  ' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'forcage_sans_motif' } })
    expect(await forcerAttendu(m.deps)({ id: INI, revue: E1, code: 'macro_chiffrage', motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'forcage_interdit' } })
    const sans = await mondeRevues(['architecte'], 'a.durand', { revues: [revueBrute({ type: 'a' })], compteurRevues: 1 })
    expect(await forcerAttendu(sans.deps)({ id: INI, revue: E1, code: 'archi_simple', motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'forcage_sans_cause' } })
    const t = await mondeRevues(['architecte'], 'a.durand', { revues: [revueBrute({ type: 'a', avisArchi: AVIS, avis: 'avec_reserves', issue: 'go', trancheeLe: '2026-11-25' })], compteurRevues: 1 })
    expect(await forcerAttendu(t.deps)({ id: INI, revue: E1, code: 'archi_simple', motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'revue_tranchee' } })
    expect((await revuesDe(m))?.revues[0]?.attendus).toEqual([])
  })

  it('droits : architecte seulement (le porteur propriétaire est refusé)', async () => {
    const m = await mondeRevues(['porteur'], PORTEUR, AVEC_RESERVES)
    expect(await forcerAttendu(m.deps)({ id: INI, revue: E1, code: 'archi_simple', motif: 'x' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'forcerAttendu' } })
  })
})

describe('demanderAvisArchitectureRevue', () => {
  it('crée une demande d\'avis soumise, liée à la revue, et la refuse en double', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    const r = await demanderAvisArchitectureRevue(m.deps)({ id: INI, revue: E1 })
    // Le décideur est une personne, jamais un code d'instance (LLD § 8.8) : sans personne désignée, il est « à désigner ».
    expect(r.ok && r.valeur).toMatchObject({ typeDecision: 'avis_architecture', statut: 'soumise', decideur: null })
    expect(r.ok && r.valeur.liens.some((l) => l.type === 'avis_sur' && l.revue === E1)).toBe(true)
    expect(await demanderAvisArchitectureRevue(m.deps)({ id: INI, revue: E1 })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'avis' } })
  })

  it('refuse une séance choisie qui n\'existe pas, sans créer de demande', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    expect(await demanderAvisArchitectureRevue(m.deps)({ id: INI, revue: E1, seance: InstanceId.parse('INS-99') })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'seance' } })
    expect((await demanderAvisArchitectureRevue(m.deps)({ id: INI, revue: E1 })).ok).toBe(true)
  })

  it('l\'avis rendu par le décideur se rattache à la revue, même tranchée, sans toucher à son instantané', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    const demande = await demanderAvisArchitectureRevue(m.deps)({ id: INI, revue: E1 })
    if (!demande.ok) throw new Error('demande refusée')
    const decideur = { ...m.deps, identite: IdentiteMemoire.avecRoles('d.leroy', 'decideur') }
    expect((await deciderAdr(decideur)({ id: demande.valeur.id, issue: 'accepte', motif: 'Avis rendu', avis: 'avec_reserves' })).ok).toBe(true)
    const revue = (await revuesDe(m))?.revues[0]
    expect(revue).toMatchObject({ avis: 'avec_reserves', avisArchi: demande.valeur.id })
  })

  it('refuse une revue inconnue, et un porteur étranger', async () => {
    const m = await mondeRevues()
    expect(await demanderAvisArchitectureRevue(m.deps)({ id: INI, revue: E1 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    const autre = { ...m.deps, identite: IdentiteMemoire.avecRoles('p.autre', 'porteur') }
    expect(await demanderAvisArchitectureRevue(autre)({ id: INI, revue: E1 })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'demanderAvisArchitectureRevue' } })
  })
})
