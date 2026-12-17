import { describe, expect, it } from 'vitest'
import type { IniId, InstanceId, RelIniId, Role } from '@cadre/domaine'
import {
  ajouterRelease, deciderRelease, definirDocumentGouvernance, IdentiteMemoire, inscrireRelease, lireComiteMep, lireMisesEnProduction, marquerPointPassage, ouvrirNcComite,
  composerUseCases,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const INI = 'INI-001' as IniId
const R = (n: number) => `INI-001-R${n}` as RelIniId
const S1 = 'INS-01' as InstanceId
const comite = (id: string, surcharge: object = {}) => objets.revue({ id, typeInstance: 'comite_mep', organe: null, titre: `Comité ${id}`, ...surcharge })
const comme = (m: Monde, roles: readonly Role[], id: string) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles(id, ...roles) })
const RESERVE = { libelle: 'Fournir le formulaire de conformité', responsable: 'p.morel', echeance: '2027-01-23' }
const RESERVE2 = { libelle: "Nommer l'astreinte", responsable: { annuaire: 'u-claire' }, echeance: '2027-01-26' }

const pret = async () => {
  const m = monde(['architecte'], 'a.durand')
  await m.poser(objets.initiative({ statut: 'en_realisation', porteur: 'm.martin' }), comite(S1), comite('INS-02', { date: '2027-02-02' }))
  await ajouterRelease(m.deps)({ initiative: INI, version: 'v1.0', prevue: '2027-01-26' })
  await ajouterRelease(m.deps)({ initiative: INI, version: 'v1.1', prevue: '2027-02-26' })
  await inscrireRelease(m.deps)({ release: R(1), seance: S1 })
  return { m, prod: comme(m, ['responsable_production'], 'p.lambert') }
}
const passage = async (m: Monde, n = 1) => {
  const r = await m.depot.lire(INI)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error('absente')
  return r.valeur.releases[n - 1]?.passages[0]
}
const seance = async (m: Monde, id = S1) => {
  const r = await m.depot.lire(id)
  if (!r.ok || r.valeur.type !== 'instance') throw new Error('absente')
  return r.valeur
}

describe('verdict : acceptée sous réserve', () => {
  it('exige au moins une réserve ; rien n\'est écrit sans elle', async () => {
    const { m, prod } = await pret()
    expect(await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee_sous_reserve' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'reserves', detail: 'reserve_obligatoire' } })
    expect(await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee_sous_reserve', reserves: [] })).toMatchObject({ ok: false, erreur: { detail: 'reserve_obligatoire' } })
    expect(await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee_sous_reserve', reserves: [{ ...RESERVE, libelle: 'x'.repeat(301) }] })).toMatchObject({ ok: false })
    expect(await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee_sous_reserve', reserves: [{ ...RESERVE, echeance: '2027-13-40' }] })).toMatchObject({ ok: false })
    expect((await passage(m))?.decision).toBeNull()
    expect((await seance(m)).actions).toEqual([])
  })
  it('refuse des réserves jointes à un autre verdict', async () => {
    const { prod } = await pret()
    expect(await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee', reserves: [RESERVE] })).toMatchObject({ ok: false, erreur: { detail: 'inattendues' } })
  })
  it('les réserves deviennent des actions de la séance (à faire, liées à la version) ; la fiche est figée', async () => {
    const { m, prod } = await pret()
    await marquerPointPassage(m.deps)({ release: R(1), seance: S1, point: 'perimetre_version', etat: 'fait', note: 'Commande en ligne' })
    const r = await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee_sous_reserve', reserves: [RESERVE, RESERVE2] })
    expect(r.ok).toBe(true)
    const s = await seance(m)
    expect(s.actions).toEqual([
      { libelle: RESERVE.libelle, responsable: 'p.morel', echeance: '2027-01-23', statut: 'a_faire', release: R(1) },
      { libelle: RESERVE2.libelle, responsable: { annuaire: 'u-claire' }, echeance: '2027-01-26', statut: 'a_faire', release: R(1) },
    ])
    const p = await passage(m)
    expect(p).toMatchObject({ decision: 'validee_sous_reserve', decidePar: 'p.lambert' })
    expect(p?.figee?.versionModele).toBe(1)
    expect(p?.figee?.lignes.find((l) => l.cle === 'perimetre_version')).toMatchObject({ etat: 'fait', note: 'Commande en ligne' })
    const vue = await lireComiteMep(m.deps)({ seance: S1 })
    const rel = vue.ok ? vue.valeur.releases[0] : undefined
    expect(rel).toMatchObject({ etat: 'validee_sous_reserve', decidable: true })
    expect(rel?.fiche?.figee).toBe(true)
    expect(rel?.fiche?.reserves.map((x) => x.libelle)).toEqual([RESERVE.libelle, RESERVE2.libelle])
  })
  it('la fiche figée ne suit plus le modèle ni les documents ; elle suit les marquages faits ensuite en séance (verdict refait)', async () => {
    const { m, prod } = await pret()
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'reportee' })
    await definirDocumentGouvernance(m.deps)({ initiative: INI, type: 'pv_recette', url: 'https://exemple.fr/pv' })
    const vue = await lireComiteMep(m.deps)({ seance: S1 })
    const lignes = vue.ok ? vue.valeur.releases[0]?.fiche?.lignes : []
    expect(lignes?.find((l) => l.cle === 'cadre_recette_validee')?.etat).toBe('manque')
  })
  it('modifier le verdict tant que la séance n\'est pas close : réserves retirées → abandonné, nouvelles ajoutées, identiques gardées', async () => {
    const { m, prod } = await pret()
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee_sous_reserve', reserves: [RESERVE, RESERVE2] })
    expect((await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee_sous_reserve', reserves: [RESERVE, { ...RESERVE2, libelle: 'Autre' }] })).ok).toBe(true)
    expect((await seance(m)).actions.map((a) => [a.libelle, a.statut])).toEqual([[RESERVE.libelle, 'a_faire'], [RESERVE2.libelle, 'abandonne'], ['Autre', 'a_faire']])
    expect((await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee' })).ok).toBe(true)
    expect((await seance(m)).actions.map((a) => a.statut)).toEqual(['abandonne', 'abandonne', 'abandonne'])
    expect((await passage(m))?.decision).toBe('validee')
    const lues = await lireComiteMep(m.deps)({ seance: S1 })
    expect(lues.ok && lues.valeur.releases[0]?.decidable).toBe(true)
  })
  it('un rejet puis un autre verdict : la NC n\'est jamais supprimée ; un rejet confirmé sans NC la garde', async () => {
    const { m, prod } = await pret()
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'rejetee', nc: { intitule: 'RGPD absent', bloquante: true } })
    expect((await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'rejetee' })).ok).toBe(true)
    expect((await m.depot.lister('nc'))).toHaveLength(1)
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'reportee' })
    expect((await m.depot.lister('nc'))).toHaveLength(1)
    expect((await passage(m))?.nc).toBe('NC-001')
  })
  it('séance close : le verdict est figé', async () => {
    const { m, prod } = await pret()
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee' })
    await m.poser(comite(S1, { statut: 'close' }))
    expect(await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'reportee' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await marquerPointPassage(m.deps)({ release: R(1), seance: S1, point: 'perimetre_version', etat: 'fait' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('si l\'écriture de l\'initiative échoue, les actions de la séance reviennent à leur état d\'avant', async () => {
    const { m, prod } = await pret()
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee_sous_reserve', reserves: [RESERVE] })
    const avant = (await seance(m)).actions
    const ecrire = m.depot.ecrire.bind(m.depot)
    const enPanne = (o: Parameters<typeof ecrire>[0], auteur: string, note?: Parameters<typeof ecrire>[2]) => (o.type === 'initiative' ? Promise.resolve({ ok: false as const, erreur: { code: 'fichier_invalide' as const, id: o.id, detail: 'panne' } }) : ecrire(o, auteur, note))
    const depot = new Proxy(m.depot, {
      get: (cible, cle) => {
        if (cle === 'ecrire') return enPanne
        const v: unknown = Reflect.get(cible, cle)
        return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(cible) : v
      },
    })
    expect(await deciderRelease({ ...prod, depot })({ release: R(1), seance: S1, decision: 'validee_sous_reserve', reserves: [RESERVE2] })).toMatchObject({ ok: false })
    expect((await seance(m)).actions).toEqual(avant)
  })
  it('l\'architecte et le responsable de la production rendent le verdict, le porteur et le décideur non', async () => {
    const { m } = await pret()
    for (const [roles, id] of [[['porteur'], 'm.martin'], [['decideur'], 'c.bernard']] as const) {
      expect(await deciderRelease(comme(m, roles, id))({ release: R(1), seance: S1, decision: 'validee' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })
})

describe('NC du comité depuis la version', () => {
  it('ouvrirNcComite prend la release de l\'initiative, à tout moment, quel que soit le verdict ; une autre release est refusée', async () => {
    const { m, prod } = await pret()
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee' })
    const r = await ouvrirNcComite(prod)({ initiative: INI, release: R(1), intitule: 'Supervision absente', bloquante: false })
    expect(r.ok && r.valeur).toMatchObject({ source: 'comite_mep', release: R(1), bloquante: false })
    expect(await ouvrirNcComite(prod)({ initiative: INI, release: 'INI-001-R9' as RelIniId, intitule: 'x', bloquante: true })).toMatchObject({ ok: false, erreur: { detail: 'release_inconnue' } })
    expect(await ouvrirNcComite(prod)({ initiative: INI, release: 'INI-002-R1' as RelIniId, intitule: 'x', bloquante: true })).toMatchObject({ ok: false })
    const vue = await lireComiteMep(m.deps)({ seance: S1 })
    expect(vue.ok && vue.valeur.releases[0]?.ncs.map((n) => [n.release, n.bloquante])).toEqual([[R(1), false]])
  })
})

describe('clôture d\'une séance du comité', () => {
  it('les versions sans verdict passent à reportée (qui clôt, aujourd\'hui, fiche figée) et deviennent inscriptibles ; les jugées restent', async () => {
    const { m, prod } = await pret()
    await inscrireRelease(m.deps)({ release: R(2), seance: S1 })
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee' })
    await m.poser(comite(S1, { statut: 'tenue' }))
    const cas = composerUseCases({ ...m.deps, identite: IdentiteMemoire.avecRoles('a.durand', 'architecte') })
    const r = await cas.cloreRevue({ revue: S1, actions: [] })
    expect(r.ok).toBe(true)
    expect((await seance(m)).statut).toBe('close')
    const p1 = await passage(m, 1)
    const p2 = await passage(m, 2)
    expect(p1).toMatchObject({ decision: 'validee', decidePar: 'p.lambert' })
    expect(p2).toMatchObject({ decision: 'reportee', decidePar: 'a.durand', decideLe: m.horloge.aujourdhui() })
    expect(p2?.figee).not.toBeNull()
    const vue = await lireMisesEnProduction(m.deps)({ initiative: INI })
    expect(vue.ok && vue.valeur.releases[1]).toMatchObject({ etat: 'reportee', inscriptible: true })
  })
  it('rien ne bloque la clôture, même sans aucune version ni ADR', async () => {
    const m = monde(['architecte'], 'a.durand')
    await m.poser(comite(S1, { statut: 'tenue' }))
    const cas = composerUseCases({ ...m.deps })
    expect((await cas.cloreRevue({ revue: S1, actions: [] })).ok).toBe(true)
  })
})
