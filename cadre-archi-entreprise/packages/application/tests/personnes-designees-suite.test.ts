import { Objet, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  exporterSlideDecisions, exporterSlideInstance, genererPackRevue, genererSlideDecision, lireFiche, listerObjets, mettreAJourApplication, modifierObjet, NomsPersonnesMemoire,
  planifierRevue, redigerBrouillonDecision, gererTacheAdr,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// L'annuaire partout, suite (LLD annuaire-partout-suite § 2.2) : décideur, tâche d'ADR, membres d'une instance, responsables d'une application. Données fictives.
const noms = new NomsPersonnesMemoire({
  'u-ines': { nom: 'Inès Roux', direction: null }, 'u-lea': { nom: 'Léa Moreau', direction: 'Magasins' }, 'u-cam': { nom: 'Camille Durand', direction: 'Architecture' },
})
const lire = async (m: ReturnType<typeof monde>, id: string) => (await m.depot.lire(id as ObjetId)) as { ok: true; valeur: Record<string, unknown> }

describe('écriture des deux formes', () => {
  it('modifierObjet : décideur d\'une décision et membres d\'une instance, texte libre ou annuaire', async () => {
    const m = monde()
    await m.poser(objets.adr(), objets.revue())
    expect((await modifierObjet(m.deps)({ id: 'ADR-001' as ObjetId, champs: { decideur: { annuaire: 'u-ines' } } })).ok).toBe(true)
    expect((await lire(m, 'ADR-001')).valeur['decideur']).toEqual({ annuaire: 'u-ines' })
    expect((await modifierObjet(m.deps)({ id: 'ADR-001' as ObjetId, champs: { decideur: 'Comité DSI' } })).ok).toBe(true)
    expect((await lire(m, 'ADR-001')).valeur['decideur']).toBe('Comité DSI')
    const membres = ['k.leroy', { annuaire: 'u-lea' }]
    expect((await modifierObjet(m.deps)({ id: 'REV-2026-12' as ObjetId, champs: { membres } })).ok).toBe(true)
    expect((await lire(m, 'REV-2026-12')).valeur['membres']).toEqual(membres)
    for (const refus of [{ decideur: { annuaire: 'u ines' } }, { decideur: '  ' }]) {
      expect((await modifierObjet(m.deps)({ id: 'ADR-001' as ObjetId, champs: refus })).ok, JSON.stringify(refus)).toBe(false)
    }
    expect((await modifierObjet(m.deps)({ id: 'REV-2026-12' as ObjetId, champs: { membres: [{ annuaire: '' }] } })).ok).toBe(false)
  })
  it('mettreAJourApplication : responsables métier et IT, texte libre ou annuaire', async () => {
    const m = monde()
    await m.poser(objets.application())
    const r = await mettreAJourApplication(m.deps)({ id: 'APP-001' as never, responsableMetier: { annuaire: 'u-ines' }, responsableIt: 'DSI' })
    expect(r.ok).toBe(true)
    expect(await lire(m, 'APP-001')).toMatchObject({ valeur: { responsableMetier: { annuaire: 'u-ines' }, responsableIt: 'DSI' } })
    expect((await mettreAJourApplication(m.deps)({ id: 'APP-001' as never, responsableIt: null })).ok).toBe(true)
    expect((await lire(m, 'APP-001')).valeur['responsableIt']).toBeNull()
  })
  it('création : décision rédigée, séance planifiée et tâche d\'ADR en forme annuaire', async () => {
    const m = monde()
    const decision = await redigerBrouillonDecision(m.deps)({ titre: 'Choix', decideur: { annuaire: 'u-cam' } })
    expect(decision.ok && decision.valeur.decideur).toEqual({ annuaire: 'u-cam' })
    const revue = await planifierRevue(m.deps)({ date: '2026-12-20', dureeMin: 60, membres: ['k.leroy', { annuaire: 'u-lea' }] })
    expect(revue.ok && revue.valeur.membres).toEqual(['k.leroy', { annuaire: 'u-lea' }])
    if (!decision.ok) throw new Error('attendu')
    const tache = await gererTacheAdr(m.deps)({ adr: decision.valeur.id, operation: 'ajouter', tache: { libelle: 'Compléter', responsable: { annuaire: 'u-ines' }, echeance: '2026-12-30' } })
    expect(tache.ok).toBe(true)
    expect(((await lire(m, decision.valeur.id)).valeur['taches'] as { responsable: unknown }[])[0]?.responsable).toEqual({ annuaire: 'u-ines' })
    const modif = await gererTacheAdr(m.deps)({ adr: decision.valeur.id, operation: 'modifier', id: 'T-01', tache: { responsable: 'k.leroy' } })
    expect(modif.ok).toBe(true)
    expect(((await lire(m, decision.valeur.id)).valeur['taches'] as { responsable: unknown }[])[0]?.responsable).toBe('k.leroy')
  })
})

describe('lecture : noms', () => {
  it('la fiche d\'une décision rend le nom du décideur et des responsables de tâche (noms), pas ceux d\'un texte libre', async () => {
    const m = monde()
    await m.poser(Objet.parse({
      ...objets.adr({ decideur: { annuaire: 'u-ines' } }),
      taches: [
        { id: 'T-01', libelle: 'A', responsable: { annuaire: 'u-lea' }, echeance: '2026-12-30', creeLe: '2026-12-01', creePar: 'a.durand' },
        { id: 'T-02', libelle: 'B', responsable: 'k.leroy', echeance: '2026-12-30', creeLe: '2026-12-01', creePar: 'a.durand' },
      ],
    }))
    const r = await lireFiche({ ...m.deps, nomsPersonnes: noms })({ id: 'ADR-001' as ObjetId })
    expect(r.ok && Object.keys(r.valeur.noms).toSorted()).toEqual(['u-ines', 'u-lea'])
  })
  it('la fiche d\'une instance rend le nom des membres, celle d\'une application le nom des responsables', async () => {
    const m = monde()
    await m.poser(objets.revue({ membres: ['k.leroy', { annuaire: 'u-lea' }] }), objets.application({ responsableMetier: { annuaire: 'u-ines' }, responsableIt: 'DSI' }))
    const deps = { ...m.deps, nomsPersonnes: noms }
    const revue = await lireFiche(deps)({ id: 'REV-2026-12' as ObjetId })
    expect(revue.ok && Object.keys(revue.valeur.noms)).toEqual(['u-lea'])
    const app = await lireFiche(deps)({ id: 'APP-001' as ObjetId })
    expect(app.ok && app.valeur.noms).toEqual({ 'u-ines': { nom: 'Inès Roux', direction: null } })
  })
  it('la liste des décisions rend le nom du décideur (tri, filtre) et son identifiant d\'annuaire à part', async () => {
    const m = monde()
    await m.poser(objets.adr({ id: 'ADR-001', decideur: { annuaire: 'u-ines' } }), objets.adr({ id: 'ADR-002', decideur: 'DSI' }), objets.adr({ id: 'ADR-003', decideur: { annuaire: 'u-cam' } }))
    const deps = { ...m.deps, nomsPersonnes: noms }
    const r = await listerObjets(deps)({ type: 'decision' })
    if (!r.ok) throw new Error('attendu')
    expect(r.valeur.toSorted((a, b) => a.id.localeCompare(b.id)).map((l) => l.extrait['decideur'])).toEqual(['Inès Roux', 'DSI', 'Camille Durand'])
    expect(r.valeur.find((l) => l.id === 'ADR-001')?.designees).toEqual({ decideur: 'u-ines' })
    expect(r.valeur.find((l) => l.id === 'ADR-002')?.designees).toEqual({})
    const filtre = await listerObjets(deps)({ type: 'decision', filtres: { decideur: 'Camille Durand' } })
    expect(filtre.ok && filtre.valeur.map((l) => l.id)).toEqual(['ADR-003'])
  })
})

describe('documents : nom en clair', () => {
  it('la slide d\'un ADR, le pack de revue et les slides Décisions et Instance rendent les noms, jamais { annuaire }', async () => {
    const m = monde()
    const inscrit = { type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1, dureeMin: 20, issue: null } as const
    await m.poser(objets.revue({ membres: ['k.leroy', { annuaire: 'u-lea' }] }), objets.adr({ statut: 'soumise', decideur: { annuaire: 'u-ines' }, liens: [inscrit] }))
    const deps = { ...m.deps, nomsPersonnes: noms, rendu: m.rendu }
    expect((await genererSlideDecision(deps)({ adr: 'ADR-001' as never })).ok).toBe(true)
    expect(m.rendu.slides[0]?.adr.decideur).toBe('Inès Roux')
    expect((await genererPackRevue(deps)({ revue: 'REV-2026-12' as never })).ok).toBe(true)
    expect(m.rendu.packs[0]?.revue.membres).toEqual(['K. Leroy', 'Léa Moreau'])
    expect(m.rendu.packs[0]?.sujets[0]?.decideur).toBe('Inès Roux')
    expect((await exporterSlideDecisions(deps)()).ok).toBe(true)
    expect(m.rendu.slidesObjet[0]?.contenu['cartes']).toMatchObject([{ decideur: 'Inès Roux' }])
    expect((await exporterSlideInstance(deps)({ revue: 'REV-2026-12' })).ok).toBe(true)
    expect(m.rendu.slidesObjet[1]?.contenu['sujets']).toMatchObject([{ porteur: 'Inès Roux' }])
    expect(JSON.stringify([m.rendu.slides, m.rendu.packs, m.rendu.slidesObjet])).not.toContain('annuaire')
  })
})
