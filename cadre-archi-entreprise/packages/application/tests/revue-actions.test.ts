import type { ObjetId, RevId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { chercherReferences, gererActionRevue, proposerOrdreDuJour } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const REV = 'REV-2026-12' as RevId
const A = { libelle: 'Rédiger la note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire' as const }
const actionsDe = async (m: ReturnType<typeof monde>) => ((await m.depot.lire(REV as unknown as ObjetId)) as unknown as { valeur: { actions: unknown[] } }).valeur.actions

describe('GererActionRevue', () => {
  it('ajoute, modifie puis supprime une action, y compris sur une revue close ; l\'historique garde les versions', async () => {
    const m = monde(); await m.poser(objets.revue({ statut: 'close' }))
    expect((await gererActionRevue(m.deps)({ revue: REV, operation: 'ajouter', action: A })).ok).toBe(true)
    expect((await gererActionRevue(m.deps)({ revue: REV, operation: 'ajouter', action: { ...A, libelle: 'Autre' } })).ok).toBe(true)
    expect((await gererActionRevue(m.deps)({ revue: REV, operation: 'modifier', index: 0, action: { ...A, statut: 'fait' } })).ok).toBe(true)
    expect(await actionsDe(m)).toEqual([{ ...A, statut: 'fait' }, { ...A, libelle: 'Autre' }])
    expect((await gererActionRevue(m.deps)({ revue: REV, operation: 'retirer', index: 1 })).ok).toBe(true)
    expect(await actionsDe(m)).toEqual([{ ...A, statut: 'fait' }])
    expect((await m.depot.versions(REV as unknown as ObjetId)).length).toBeGreaterThanOrEqual(4)
  })
  it('refuse un rang inconnu et une action invalide, sans rien écrire', async () => {
    const m = monde(); await m.poser(objets.revue())
    expect(await gererActionRevue(m.deps)({ revue: REV, operation: 'retirer', index: 0 })).toMatchObject({ ok: false, erreur: { detail: 'action_introuvable' } })
    expect(await gererActionRevue(m.deps)({ revue: REV, operation: 'modifier', index: 3, action: A })).toMatchObject({ ok: false, erreur: { detail: 'action_introuvable' } })
    expect((await gererActionRevue(m.deps)({ revue: REV, operation: 'ajouter', action: { ...A, libelle: ' ' } })).ok).toBe(false)
    expect(await actionsDe(m)).toEqual([])
  })
  it('réservé à l\'architecte', async () => {
    const m = monde(['porteur']); await m.poser(objets.revue())
    expect(await gererActionRevue(m.deps)({ revue: REV, operation: 'ajouter', action: A })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('ChercherReferences › pour l\'ordre du jour', () => {
  it('ne propose que les ADR décidables (proposés, ou acceptés par dérogation) et les initiatives non closes', async () => {
    const m = monde()
    await m.poser(
      objets.adr({ id: 'ADR-001', statut: 'accepte' }), objets.adr({ id: 'ADR-002', statut: 'propose' }), objets.adr({ id: 'ADR-003', statut: 'brouillon' }),
      objets.adr({ id: 'ADR-004', statut: 'accepte', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2026-12-01' }] }),
      objets.initiative({ id: 'INI-001' }), objets.initiative({ id: 'INI-002', statut: 'cloturee' }), objets.nc(), objets.regle(),
    )
    const r = await chercherReferences(m.deps)({ texte: '', types: ['adr', 'initiative'], pour: 'ordre_du_jour' })
    expect(r.ok && r.valeur.map((x) => x.id).sort()).toEqual(['ADR-002', 'ADR-004', 'INI-001'])
    expect(await chercherReferences(m.deps)({ texte: '', types: ['regle'], pour: 'ordre_du_jour' })).toMatchObject({ ok: false })
  })
  it('l\'ordre du jour proposé porte le libellé de chaque sujet', async () => {
    const m = monde(); await m.poser(objets.revue(), objets.adr({ statut: 'propose', titre: 'Choix du SaaS' }))
    const r = await proposerOrdreDuJour(m.deps)({ revue: REV })
    expect(r.ok && r.valeur.sujets.map((s) => s.titre)).toEqual(['Choix du SaaS'])
  })
})
