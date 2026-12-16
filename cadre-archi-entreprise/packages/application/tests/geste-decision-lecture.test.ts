import type { DecisionId, InstanceId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { lireGesteDecision, lireSeanceGeste } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const ADR = 'ADR-001' as DecisionId
const REV = 'REV-2026-12' as InstanceId
const opt = (id: string, effet: object | null, extra: object = {}) => ({ id, titre: `Option ${id}`, recommandee: false, effet, ...extra })
const liens = [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }, { type: 'decide_pour', cible: 'INI-002', bloquant: false, requisAvant: null }, { type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 40, issue: null }]
const options = [opt('O1', { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 2 }, { recommandee: true, accepte: 'Un retard' }), opt('O2', { code: 'assumer', initiative: null, jours: null, trimestres: null })]

const prepare = async (roles: Parameters<typeof monde>[0] = ['decideur'], budget = false) => {
  const m = monde(roles, 'u.lecteur')
  await m.poser(
    objets.adr({ statut: 'soumise', corps: 'x', liens, options, compteurOptions: 2, arbitrage: { nature: 'dependance_non_tenue', ecartJours: 45, options: [] } }),
    objets.adr({ id: 'ADR-002', statut: 'acceptee', corps: 'x', liens: [liens[0], liens[1]], options, compteurOptions: 2, optionRetenue: 'O1', arbitrage: { nature: 'dependance_non_tenue', ecartJours: 30, options: [] } }),
    objets.revue({ statut: 'ordre_du_jour_valide', dureeMin: 30, animateur: 'u.lecteur' }),
    objets.initiative({ demarrage: '2027-T1', dureeTrimestres: 2 }),
    objets.initiative({ id: 'INI-002', demarrage: '2027-T2', dureeTrimestres: 2 }),
  )
  return budget ? { ...m.deps, extensions: ['architecture', 'budget'] as const } : m.deps
}

describe('lireGesteDecision (UX-E29)', () => {
  it('rend les options avec leurs effets calculés, le dossier et le droit de rendre', async () => {
    const r = await lireGesteDecision(await prepare())({ id: ADR })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    if (!r.ok) return
    const o1 = r.valeur.options.find((o) => o.id === 'O1')
    expect(o1?.lignes['calendrier_a']).toMatchObject({ code: 'decale', valeurs: { avant: '2027-T1', apres: '2027-T3', trimestres: 2 } })
    expect(o1?.automatiques).toContain('deplace_demarrage')
    expect(o1?.lignes['accepte']).toMatchObject({ code: 'texte' })
    expect(r.valeur.dossier).toMatchObject({ complet: true })
    expect(r.valeur.peutRendre).toEqual({ permis: true, raison: null, auNomDuDecideur: false })
    expect(r.valeur.aSavoir.comparable).toMatchObject({ decision: 'ADR-002', optionRetenue: 'O1' })
  })
  it('un architecte animateur peut rendre au nom du décideur ; sans ce rôle, refusé', async () => {
    const anim = await lireGesteDecision(await prepare(['architecte']))({ id: ADR })
    expect(anim.ok && anim.valeur.peutRendre).toEqual({ permis: true, raison: null, auNomDuDecideur: true })
    const lecteur = await lireGesteDecision(await prepare(['lecteur']))({ id: ADR })
    expect(lecteur.ok && lecteur.valeur.peutRendre).toMatchObject({ permis: false })
  })
  it('B1 : une porte se rend comme les autres décisions (décideur, ou animateur au nom du décideur)', async () => {
    const porte = (roles: Parameters<typeof monde>[0]) => async () => {
      const m = monde(roles, 'u.lecteur')
      await m.poser(
        objets.adr({ typeDecision: 'porte', statut: 'soumise', corps: 'x', liens, options, compteurOptions: 2 }),
        objets.revue({ statut: 'ordre_du_jour_valide', dureeMin: 30, animateur: 'u.lecteur' }),
        objets.initiative({ demarrage: '2027-T1', dureeTrimestres: 2 }), objets.initiative({ id: 'INI-002', demarrage: '2027-T2', dureeTrimestres: 2 }),
      )
      return m.deps
    }
    const decideur = await lireGesteDecision(await porte(['decideur'])())({ id: ADR })
    expect(decideur.ok && decideur.valeur.peutRendre).toEqual({ permis: true, raison: null, auNomDuDecideur: false })
    const anim = await lireGesteDecision(await porte(['architecte'])())({ id: ADR })
    expect(anim.ok && anim.valeur.peutRendre).toEqual({ permis: true, raison: null, auNomDuDecideur: true })
  })
  it('une décision inconnue est introuvable', async () => {
    expect(await lireGesteDecision(await prepare())({ id: 'ADR-099' as DecisionId })).toMatchObject({ ok: false })
  })
})

describe('lireGesteDecision : chacun ne voit que ses données (UX-E29)', () => {
  it('sans l\'extension Budget, ni montant ni charge ne sont servis', async () => {
    const r = await lireGesteDecision(await prepare(['decideur'], false))({ id: ADR })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.aSavoir.initiatives.every((i) => i.montantAnnee === null)).toBe(true)
    for (const o of r.valeur.options) {
      expect(['non_chiffre', undefined]).toContain(o.lignes['budget']?.code)
      expect(o.lignes['portefeuille']).toBeUndefined()
      expect(o.lignes['equipe']).toBeUndefined()
    }
  })
  it('extension Budget active mais aucun exercice ouvert : toujours aucun montant', async () => {
    const r = await lireGesteDecision(await prepare(['decideur'], true))({ id: ADR })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect(r.ok && r.valeur.aSavoir.initiatives.every((i) => i.montantAnnee === null)).toBe(true)
  })
  it('une initiative que le lecteur ne voit pas n\'est ni nommée, ni calculée, ni servie en empreinte', async () => {
    const m = monde(['decideur'], 'u.lecteur')
    await m.poser(
      objets.adr({ statut: 'soumise', corps: 'x', liens, options, compteurOptions: 2, arbitrage: { nature: 'dependance_non_tenue', ecartJours: 45, options: [] } }),
      objets.revue({ statut: 'ordre_du_jour_valide', animateur: 'u.lecteur' }),
      objets.initiative({ demarrage: '2027-T1', dureeTrimestres: 2 }),
    )
    const r = await lireGesteDecision(m.deps)({ id: ADR })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.aSavoir.initiatives.map((i) => i.initiative)).toEqual(['INI-001'])
    expect(Object.keys(r.valeur.empreintes).sort()).toEqual([ADR, 'INI-001'])
    expect(JSON.stringify(r.valeur)).not.toContain('INI-002"')
  })
})

describe('lireSeanceGeste (UX-E29)', () => {
  it('points dans l\'ordre, avancement et dépassement de la durée prévue', async () => {
    const r = await lireSeanceGeste(await prepare())({ id: REV })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    if (!r.ok) return
    expect(r.valeur.points[0]).toMatchObject({ decision: ADR, ordre: 1, dureeMin: 40 })
    expect(r.valeur.avancement).toEqual({ rendus: 0, total: 1 })
    expect(r.valeur.depassement).toBe(10)
    expect(r.valeur.peutRendre).toBe(true)
  })
})
