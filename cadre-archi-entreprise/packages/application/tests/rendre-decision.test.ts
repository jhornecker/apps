import type { DecisionId, InstanceId, ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { IdentiteMemoire, demarrerSeance, reglerPointSeance } from '../src/index.ts'
import { rendreDecision } from '../src/commandes/rendre-decision.ts'
import { monde, objets } from './outils.ts'

const ADR = 'ADR-001' as DecisionId
const REV = 'REV-2026-12' as InstanceId
const opt = (id: string, effet: object | null, extra: object = {}) => ({ id, titre: `Option ${id}`, recommandee: false, effet, ...extra })
const liens = [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }, { type: 'decide_pour', cible: 'INI-002', bloquant: false, requisAvant: null }, { type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 10, issue: null }]
const lu = async (m: ReturnType<typeof monde>, id: string) => ((await m.depot.lire(id as unknown as ObjetId)) as unknown as { valeur: Record<string, any> }).valeur

const prepare = async (options: object[], roles: Parameters<typeof monde>[0] = ['decideur'], revue: object = {}) => {
  const m = monde(roles, 'd.dsi')
  await m.poser(
    objets.adr({ statut: 'soumise', corps: 'x', liens, options, compteurOptions: options.length }),
    objets.revue({ statut: 'ordre_du_jour_valide', ...revue }),
    objets.initiative({ demarrage: '2027-T1', dureeTrimestres: 2 }),
    objets.initiative({ id: 'INI-002', demarrage: '2027-T2', dureeTrimestres: 2 }),
  )
  return m
}

describe('rendreDecision (UX-E29)', () => {
  it('décaler : l\'option retenue est appliquée, la décision acceptée et tracée', async () => {
    const m = await prepare([opt('O1', { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 1 }), opt('O2', null)])
    const r = await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'O1' })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect((await lu(m, 'INI-001')).demarrage).toBe('2027-T2')
    const d = await lu(m, ADR)
    expect(d).toMatchObject({ statut: 'acceptee', optionRetenue: 'O1', validePar: 'd.dsi' })
    expect(d.application.lignes).toMatchObject([{ cle: 'deplace_demarrage', objet: 'INI-001', avant: '2027-T1', apres: '2027-T2' }])
    expect(d.trace.at(-1)).toMatchObject({ nature: 'issue', issue: 'accepte', revue: REV, pour: null })
    expect(d.liens.find((l: any) => l.type === 'inscrit_a').issue).toBe('accepte')
  })
  it('une ligne décochée devient une tâche et n\'est pas appliquée', async () => {
    const m = await prepare([opt('O1', { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 1 }), opt('O2', null)])
    expect((await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'O1', retirees: ['deplace_demarrage'] })).ok).toBe(true)
    expect((await lu(m, 'INI-001')).demarrage).toBe('2027-T1')
    const d = await lu(m, ADR)
    expect(d.taches).toHaveLength(1)
    expect(d.application.retirees).toEqual(['deplace_demarrage'])
  })
  it('une ligne inconnue est refusée sans rien écrire', async () => {
    const m = await prepare([opt('O1', { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 1 }), opt('O2', null)])
    expect(await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'O1', retirees: ['abandonne_initiative'] })).toMatchObject({ ok: false })
    expect((await lu(m, ADR)).statut).toBe('soumise')
  })
  it('abandonner : motif requis, l\'initiative est abandonnée', async () => {
    const m = await prepare([opt('O1', { code: 'abandonner', initiative: 'INI-002', jours: null, trimestres: null }), opt('O2', null)])
    expect(await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis' } })
    expect((await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'O1', motif: 'Doublon' })).ok).toBe(true)
    expect(await lu(m, 'INI-002')).toMatchObject({ statut: 'abandonnee', statutAvantAbandon: 'brouillon' })
  })
  it('option inconnue refusée ; aucune → décision rejetée avec motif', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)])
    expect(await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'O7' as never })).toMatchObject({ ok: false, erreur: { chemin: 'optionRetenue' } })
    expect((await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'aucune', motif: 'Sans suite' })).ok).toBe(true)
    expect(await lu(m, ADR)).toMatchObject({ statut: 'rejetee', optionRetenue: 'aucune' })
  })
  it('l\'animateur de la séance rend au nom du décideur, tracé ; un autre architecte est refusé', async () => {
    const options = [opt('O1', null), opt('O2', null)]
    const refuse = await prepare(options, ['architecte'], { animateur: 'autre' })
    expect(await rendreDecision(refuse.deps)({ id: ADR, revue: REV, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const m = await prepare(options, ['architecte'], { animateur: 'd.dsi' })
    expect((await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'O1' })).ok).toBe(true)
    expect((await lu(m, ADR)).trace.at(-1)).toMatchObject({ pour: 'DSI', auteur: 'd.dsi' })
    const horsSeance = await prepare(options, ['architecte'], { animateur: 'd.dsi' })
    expect(await rendreDecision(horsSeance.deps)({ id: ADR, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('démarrer la séance et régler un point (UX-E29)', () => {
  it('démarrer pose la date et passe à tenue ; la séance tenue accepte la décision', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte', 'decideur'])
    const r = await demarrerSeance(m.deps)({ revue: REV })
    expect(r.ok && r.valeur.statut).toBe('tenue')
    expect((await lu(m, REV)).demarreeLe).toBe('2026-11-29')
    expect((await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'O1' })).ok).toBe(true)
  })
  it('régler la durée d\'un point', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte'])
    expect((await reglerPointSeance(m.deps)({ revue: REV, decision: ADR, dureeMin: 25 })).ok).toBe(true)
    expect((await lu(m, ADR)).liens.find((l: any) => l.type === 'inscrit_a').dureeMin).toBe(25)
  })
})
void IdentiteMemoire
