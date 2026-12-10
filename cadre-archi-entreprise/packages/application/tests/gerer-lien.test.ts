import { LIENS_GERABLES, COUPLES, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { gererLien, lireFiche } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const lien = (m: Monde, id: string, action: 'ajouter' | 'retirer', l: Record<string, unknown>, empreinte?: string) =>
  gererLien(m.deps)({ id: id as ObjetId, action, lien: l as never, ...(empreinte === undefined ? {} : { empreinte }) })
const liens = async (m: Monde, id: string) => ((await m.depot.lire(id as ObjetId)) as { valeur: { liens: Record<string, unknown>[] } }).valeur.liens

describe('LIENS_GERABLES', () => {
  it('chaque lien gérable correspond à un couple autorisé', () => {
    for (const [source, liste] of Object.entries(LIENS_GERABLES))
      for (const { lien: l, cibles } of liste) for (const c of cibles) expect(COUPLES.some(([s, t, x]) => s === source && t === l && x === c), `${source} ${l} ${c}`).toBe(true)
  })
  it('les liens à effet de bord restent à leurs commandes dédiées', () => {
    const tous = Object.values(LIENS_GERABLES).flat().map((l) => l.lien as string)
    for (const l of ['remplace', 'remediee_par']) expect(tous).not.toContain(l)
  })
})

describe('GererLien', () => {
  it('ajoute un lien avec ses attributs, le met à jour, puis le retire', async () => {
    const m = monde(); await m.poser(objets.initiative(), objets.application())
    expect((await lien(m, 'INI-001', 'ajouter', { type: 'touche', cible: 'APP-001', nature: 'modifie' })).ok).toBe(true)
    expect(await liens(m, 'INI-001')).toContainEqual({ type: 'touche', cible: 'APP-001', nature: 'modifie' })
    await lien(m, 'INI-001', 'ajouter', { type: 'touche', cible: 'APP-001', nature: 'cree' })
    expect((await liens(m, 'INI-001')).filter((l) => l['cible'] === 'APP-001')).toEqual([{ type: 'touche', cible: 'APP-001', nature: 'cree' }])
    expect((await lien(m, 'INI-001', 'retirer', { type: 'touche', cible: 'APP-001', nature: 'cree' })).ok).toBe(true)
    expect(await liens(m, 'INI-001')).toEqual([])
  })

  it('refuse un lien non gérable (effet de bord) ou un couple interdit, sans rien écrire', async () => {
    const m = monde(); await m.poser(objets.adr(), objets.nc({ id: 'NC-002' }), objets.initiative())
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'remplace', cible: 'ADR-002' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'lien.type', detail: 'lien_non_gerable' } })
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'agit_sur', cible: 'INI-001', action: 'cree' })).toMatchObject({ ok: false, erreur: { detail: 'lien_non_gerable' } })
    expect(await liens(m, 'ADR-001')).toEqual([])
  })

  it('retirer un lien absent est refusé ; un lien vers soi-même aussi ; une cible inexistante aussi', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await lien(m, 'INI-001', 'retirer', { type: 'touche', cible: 'APP-001', nature: 'cree' })).toMatchObject({ ok: false, erreur: { detail: 'lien_introuvable' } })
    expect(await lien(m, 'INI-001', 'ajouter', { type: 'touche', cible: 'APP-009', nature: 'cree' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('NC : concerne vers une initiative ou une application, viole vers une règle', async () => {
    const m = monde(); await m.poser(objets.nc(), objets.application(), objets.initiative(), objets.regle(), objets.regle({ id: 'REG-SAAS-03' }))
    expect((await lien(m, 'NC-001', 'ajouter', { type: 'concerne', cible: 'APP-001' })).ok).toBe(true)
    expect((await lien(m, 'NC-001', 'ajouter', { type: 'viole', cible: 'REG-SAAS-03' })).ok).toBe(true)
    expect((await lien(m, 'NC-001', 'retirer', { type: 'viole', cible: 'REG-SAAS-02' })).ok).toBe(true)
  })

  it('ADR : liens gérables tant qu\'il n\'est pas décidé, plus ensuite', async () => {
    for (const statut of ['brouillon', 'soumise']) {
      const m = monde(); await m.poser(objets.adr({ statut }), objets.regle())
      expect((await lien(m, 'ADR-001', 'ajouter', { type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' })).ok, statut).toBe(true)
    }
    for (const statut of ['acceptee', 'rejetee', 'remplacee', 'depreciee']) {
      const m = monde(); await m.poser(objets.adr({ statut }), objets.regle())
      expect(await lien(m, 'ADR-001', 'ajouter', { type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }), statut).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    }
  })

  it('ADR : une inscription à une revue ne se pose que sur une revue planifiée, sans issue ; une issue posée interdit la désinscription', async () => {
    const m = monde(); await m.poser(objets.adr({ statut: 'soumise' }), objets.revue(), objets.revue({ id: 'REV-2026-11', statut: 'ordre_du_jour_valide' }))
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'inscrit_a', cible: 'REV-2026-11' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'inscrit_a', cible: 'REV-2026-12', issue: 'accepte' })).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
    expect((await lien(m, 'ADR-001', 'ajouter', { type: 'inscrit_a', cible: 'REV-2026-12', ordre: 2 })).ok).toBe(true)
    expect((await lien(m, 'ADR-001', 'retirer', { type: 'inscrit_a', cible: 'REV-2026-12' })).ok).toBe(true)
    const d = monde(); await d.poser(objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1, dureeMin: null, issue: 'reporte' }] }), objets.revue())
    expect(await lien(d, 'ADR-001', 'retirer', { type: 'inscrit_a', cible: 'REV-2026-12' })).toMatchObject({ ok: false, erreur: { detail: 'lien_decision_prise' } })
  })

  it('les règles de cohérence s\'appliquent : un ADR bloquant proposé ne peut être lié à une initiative déjà décidée', async () => {
    const m = monde(); await m.poser(objets.adr({ statut: 'soumise' }), objets.initiative({ statut: 'decidee' }))
    const r = await lien(m, 'ADR-001', 'ajouter', { type: 'decide_pour', cible: 'INI-001', bloquant: true, requisAvant: 'fin_instruction' })
    expect((await lien(m, 'ADR-001', 'ajouter', { type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null })).ok).toBe(true)
    expect(r).toMatchObject({ ok: false, erreur: { code: 'adr_bloquant_non_tranche' } })
  })

  it('porteur : ses initiatives en phase d\'instruction seulement ; ADR et initiative d\'un autre refusés, refus journalisé', async () => {
    const m = monde(['porteur'], 'm.martin')
    await m.poser(objets.initiative({ porteur: 'm.martin' }), objets.initiative({ id: 'INI-002', porteur: 'k.leroy' }), objets.initiative({ id: 'INI-003', porteur: 'm.martin', statut: 'decidee' }), objets.application(), objets.adr())
    expect((await lien(m, 'INI-001', 'ajouter', { type: 'touche', cible: 'APP-001', nature: 'cree' })).ok).toBe(true)
    for (const id of ['INI-002', 'INI-003']) expect(await lien(m, id, 'ajouter', { type: 'touche', cible: 'APP-001', nature: 'cree' }), id).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'modifie', cible: 'APP-001', champ: 'time' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(m.journal.refus_).toContainEqual(expect.objectContaining({ usecase: 'gererLien', objet: 'INI-002', raison: 'role_insuffisant' }))
  })

  it('décideur et lecteur ne gèrent aucun lien', async () => {
    for (const role of ['decideur', 'lecteur'] as const) {
      const m = monde([role]); await m.poser(objets.initiative(), objets.application())
      expect(await lien(m, 'INI-001', 'ajouter', { type: 'touche', cible: 'APP-001', nature: 'cree' }), role).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })

  it('une empreinte périmée est refusée (conflit)', async () => {
    const m = monde(); await m.poser(objets.initiative(), objets.application())
    expect(await lien(m, 'INI-001', 'ajouter', { type: 'touche', cible: 'APP-001', nature: 'cree' }, 'perime')).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
  })

  it('sans changement réel, rien n\'est écrit (pas de version d\'historique)', async () => {
    const m = monde(); await m.poser(objets.initiative({ liens: [{ type: 'touche', cible: 'APP-001', nature: 'cree' }] }), objets.application())
    const avant = (await m.depot.versions('INI-001' as ObjetId)).length
    expect((await lien(m, 'INI-001', 'ajouter', { type: 'touche', cible: 'APP-001', nature: 'cree' })).ok).toBe(true)
    expect((await m.depot.versions('INI-001' as ObjetId)).length).toBe(avant)
  })
})

describe('GererLien › accepte (non-conformités écarts acceptés par un ADR)', () => {
  it('un ADR en préparation liste les NC qu\'il accepte, avec la date de revue ; une NC levée est refusée ; un ADR décidé ne le peut plus', async () => {
    const m = monde(); await m.poser(objets.adr({ statut: 'soumise' }), objets.nc(), objets.nc({ id: 'NC-002', statut: 'levee' }), objets.regle(), objets.initiative())
    expect((await lien(m, 'ADR-001', 'ajouter', { type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-30' })).ok).toBe(true)
    expect(await liens(m, 'ADR-001')).toContainEqual({ type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-30' })
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'accepte', cible: 'NC-002', dateRevue: '2027-06-30' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await lien(m, 'ADR-001', 'retirer', { type: 'accepte', cible: 'NC-001' })).ok).toBe(true)
    const d = monde(); await d.poser(objets.adr({ statut: 'acceptee' }), objets.nc())
    expect(await lien(d, 'ADR-001', 'ajouter', { type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-30' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('seul un ADR accepte un écart : sur une autre décision (arbitrage), le lien est refusé (accepte_hors_adr) et rien n\'est écrit', async () => {
    const m = monde(); await m.poser(objets.adr({ statut: 'soumise', typeDecision: 'arbitrage' }), objets.nc(), objets.regle(), objets.initiative())
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-30' })).toMatchObject({ ok: false, erreur: { code: 'accepte_hors_adr', decision: 'ADR-001' } })
    expect((await liens(m, 'ADR-001')).some((l) => (l as { type: string }).type === 'accepte')).toBe(false)
  })
})

describe('GererLien › modifie', () => {
  it('un lien modifie porte la valeur fixée pour le champ ; sans valeur ou hors du champ, il est refusé', async () => {
    const m = monde(); await m.poser(objets.adr(), objets.application())
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'modifie', cible: 'APP-001', champ: 'time' })).toMatchObject({ ok: false, erreur: { chemin: 'lien.valeur', detail: 'requis' } })
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'modifie', cible: 'APP-001', champ: 'time', valeur: 'cible' })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await lien(m, 'ADR-001', 'ajouter', { type: 'modifie', cible: 'APP-001', champ: 'statut', valeur: 'migrate' })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect((await lien(m, 'ADR-001', 'ajouter', { type: 'modifie', cible: 'APP-001', champ: 'time', valeur: 'migrate' })).ok).toBe(true)
    expect(await liens(m, 'ADR-001')).toContainEqual({ type: 'modifie', cible: 'APP-001', champ: 'time', valeur: 'migrate' })
  })
})

describe('LireFiche › liensGerables', () => {
  it('rend les liens gérables selon le rôle et l\'état', async () => {
    const a = monde(); await a.poser(objets.initiative(), objets.adr({ statut: 'acceptee' }))
    const f = await lireFiche(a.deps)({ id: 'INI-001' as never })
    expect(f.ok && f.valeur.liensGerables.map((l) => l.lien)).toEqual(['vise', 'sert', 'touche', 'evaluee_sur'])
    const adrDecide = await lireFiche(a.deps)({ id: 'ADR-001' as never })
    expect(adrDecide.ok && adrDecide.valeur.liensGerables).toEqual([])
    const l = monde(['lecteur']); await l.poser(objets.initiative())
    const fl = await lireFiche(l.deps)({ id: 'INI-001' as never })
    expect(fl.ok && fl.valeur.liensGerables).toEqual([])
  })
})
