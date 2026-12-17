import type { ObjetId, InstanceId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { CORPS_MAX, chercherReferences, desinscrireAdr, gererActionRevue, gererLien, inscrireAdrARevue, proposerOrdreDuJour, redigerCompteRendu } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const REV = 'REV-2026-12' as InstanceId
const A = { libelle: 'Rédiger la note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire' as const, release: null }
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
  it('ne propose que les ADR décidables (proposés, ou acceptés avec un écart à revoir) et les initiatives non closes', async () => {
    const m = monde()
    await m.poser(
      objets.adr({ id: 'ADR-001', statut: 'acceptee' }), objets.adr({ id: 'ADR-002', statut: 'soumise' }), objets.adr({ id: 'ADR-003', statut: 'brouillon' }),
      objets.adr({ id: 'ADR-004', statut: 'acceptee', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2026-12-01' }] }),
      objets.initiative({ id: 'INI-001' }), objets.initiative({ id: 'INI-002', statut: 'cloturee' }), objets.nc(), objets.regle(),
    )
    const r = await chercherReferences(m.deps)({ texte: '', types: ['decision', 'initiative'], pour: 'ordre_du_jour' })
    expect(r.ok && r.valeur.map((x) => x.id).sort()).toEqual(['ADR-002', 'ADR-004', 'INI-001'])
    expect(await chercherReferences(m.deps)({ texte: '', types: ['regle'], pour: 'ordre_du_jour' })).toMatchObject({ ok: false })
  })
  it('l\'ordre du jour proposé porte le libellé de chaque sujet', async () => {
    const m = monde(); await m.poser(objets.revue(), objets.adr({ statut: 'soumise', titre: 'Choix du SaaS' }))
    const r = await proposerOrdreDuJour(m.deps)({ revue: REV })
    expect(r.ok && r.valeur.sujets.map((s) => s.titre)).toEqual(['Choix du SaaS'])
  })
})

describe('RedigerCompteRendu', () => {
  it('écrit le compte rendu, même sur une revue close, et ne crée pas de version sans changement', async () => {
    const m = monde(); await m.poser(objets.revue({ statut: 'close' }))
    expect((await redigerCompteRendu(m.deps)({ revue: REV, compteRendu: '## Décisions\n- ok' })).ok).toBe(true)
    const avant = (await m.depot.versions(REV as unknown as ObjetId)).length
    expect((await redigerCompteRendu(m.deps)({ revue: REV, compteRendu: '## Décisions\n- ok' })).ok).toBe(true)
    expect((await m.depot.versions(REV as unknown as ObjetId)).length).toBe(avant)
    expect(((await m.depot.lire(REV as unknown as ObjetId)) as unknown as { valeur: { corps: string } }).valeur.corps).toBe('## Décisions\n- ok')
  })
  it('plafonné, et réservé à l\'architecte', async () => {
    const m = monde(); await m.poser(objets.revue())
    expect(await redigerCompteRendu(m.deps)({ revue: REV, compteRendu: 'x'.repeat(CORPS_MAX + 1) })).toMatchObject({ ok: false, erreur: { detail: 'trop_long' } })
    const p = monde(['porteur']); await p.poser(objets.revue())
    expect(await redigerCompteRendu(p.deps)({ revue: REV, compteRendu: 'x' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('inscription depuis la revue (le lien est porté par l\'ADR)', () => {
  it('inscrire puis désinscrire un ADR depuis la revue ; refus après une issue ou une fois la revue tenue', async () => {
    const m = monde(); await m.poser(objets.revue(), objets.adr({ statut: 'soumise' }))
    expect((await inscrireAdrARevue(m.deps)({ id: 'ADR-001' as never, revue: REV })).ok).toBe(true)
    expect((await desinscrireAdr(m.deps)({ id: 'ADR-001' as never, revue: REV })).ok).toBe(true)
    expect(await desinscrireAdr(m.deps)({ id: 'ADR-001' as never, revue: REV })).toMatchObject({ ok: false, erreur: { detail: 'lien_introuvable' } })
    const d = monde(); await d.poser(objets.revue({ statut: 'ordre_du_jour_valide' }), objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1, dureeMin: null, issue: 'reporte' }] }))
    expect(await desinscrireAdr(d.deps)({ id: 'ADR-001' as never, revue: REV })).toMatchObject({ ok: false, erreur: { detail: 'lien_decision_prise' } })
    const c = monde(); await c.poser(objets.revue({ statut: 'close' }), objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1, dureeMin: null, issue: null }] }))
    expect(await desinscrireAdr(c.deps)({ id: 'ADR-001' as never, revue: REV })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('la revue gère ses initiatives traitées (ajout, retrait) ; une initiative close est refusée', async () => {
    const m = monde(); await m.poser(objets.revue(), objets.initiative(), objets.initiative({ id: 'INI-002', statut: 'cloturee' }))
    const l = (action: 'ajouter' | 'retirer', cible: string) => gererLien(m.deps)({ id: REV as unknown as ObjetId, action, lien: { type: 'traite', cible, sujet: 'information' } as never })
    expect((await l('ajouter', 'INI-001')).ok).toBe(true)
    expect(await l('ajouter', 'INI-002')).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await l('retirer', 'INI-001')).ok).toBe(true)
  })
})
