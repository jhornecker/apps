import { DecisionId, LotIniId, OptionId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { IdentiteMemoire } from '../src/index.ts'
import { preparerRevue } from '../src/commandes/revues-gestion.ts'
import { proposerDecisionRevue, rendreDecisionRevue } from '../src/commandes/revues-decision.ts'
import { definirDocumentDecision, definirOptionsDecision } from '../src/commandes/revues-options.ts'
import { objets } from './outils.ts'
import { commeAdmin, commeDecideur, INI, mondeRevues, PORTEUR, revuesDe, SEANCE } from './revues-outils.ts'
import { RevueIniId } from '@cadre/domaine'
import { soumettreDecision } from '../src/index.ts'

const E1 = RevueIniId.parse('INI-001-E1')
const L1 = LotIniId.parse('INI-001-L1')
const O1 = OptionId.parse('O1')
const O2 = OptionId.parse('O2')
const LIEN = { nature: 'lien' as const, url: 'https://documents.exemple.fr/revue/dossier-lancement.pdf', libelle: 'Dossier de lancement' }

/** Une décision de revue en brouillon sur un projet à deux lots (la demande du projet : tous les lots). */
const brouillon = async (roles: Parameters<typeof mondeRevues>[0] = ['architecte'], id = 'a.durand') => {
  const m = await mondeRevues(roles, id)
  const a = commeAdmin(m)
  await preparerRevue(a)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: { ecart: { dureeTrimestres: 3 } } })
  const d = await proposerDecisionRevue(a)({ revue: E1, issue: 'go' })
  if (!d.ok) throw new Error('décision refusée')
  return { m, id: d.valeur.id }
}
const O2_LOT = { titre: 'Socle seul', resume: 'Premier lot', demande: { perimetre: { portee: 'lots' as const, lots: [L1] }, ecart: { dureeTrimestres: 1 } } }

describe('definirOptionsDecision', () => {
  it('ajoute une option avec sa demande, garde O1 et son identifiant, et pose la recommandation', async () => {
    const { m, id } = await brouillon()
    const r = await definirOptionsDecision(m.deps)({ decision: id, options: [{ id: O1, titre: 'Demande du projet' }, { ...O2_LOT, recommandee: true }] })
    expect(r.ok && r.valeur.options.map((o) => [o.id, o.recommandee])).toEqual([['O1', false], ['O2', true]])
    expect(r.ok && r.valeur.compteurOptions).toBe(2)
    expect(r.ok && r.valeur.options[1]?.demande).toMatchObject({ perimetre: { portee: 'lots' }, ecart: { dureeTrimestres: 1 } })
  })

  it('l\'option retenue remplace le périmètre et la demande de la revue à la décision', async () => {
    const { m, id } = await brouillon()
    await definirOptionsDecision(m.deps)({ decision: id, options: [{ id: O1, titre: 'Demande du projet' }, O2_LOT] })
    await soumettreDecision(m.deps)({ id })
    const r = await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: O2, choix: 'valide' })
    expect(r.ok && r.valeur.optionRetenue).toBe('O2')
    const revue = (await revuesDe(m))?.revues[0]
    expect(revue).toMatchObject({ issue: 'go', perimetre: { portee: 'lots', lots: [L1] }, budgetPropose: { ecart: { dureeTrimestres: 1 } } })
  })

  it('refuse de retirer O1, une demande sur O1, un titre double, plus de huit options, deux recommandées', async () => {
    const { m, id } = await brouillon()
    const d = m.deps
    expect(await definirOptionsDecision(d)({ decision: id, options: [O2_LOT] })).toMatchObject({ ok: false })
    expect(await definirOptionsDecision(d)({ decision: id, options: [{ id: O1, titre: 'Demande du projet', demande: O2_LOT.demande }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await definirOptionsDecision(d)({ decision: id, options: [{ id: O1, titre: 'Demande du projet' }, { titre: 'demande du projet' }] })).toMatchObject({ ok: false })
    expect(await definirOptionsDecision(d)({ decision: id, options: Array.from({ length: 9 }, (_, n) => ({ titre: `Option ${n}` })) })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await definirOptionsDecision(d)({ decision: id, options: [{ id: O1, titre: 'Demande du projet', recommandee: true }, { ...O2_LOT, recommandee: true }] })).toMatchObject({ ok: false })
    const lue = await m.index.lire(id)
    expect(lue?.type === 'decision' && lue.options.map((o) => o.id)).toEqual(['O1'])
  })

  it('refuse une demande sur un lot inconnu et une demande sur une décision qui ne franchit aucune revue', async () => {
    const { m, id } = await brouillon()
    const hors = { ...O2_LOT, demande: { perimetre: { portee: 'lots' as const, lots: [LotIniId.parse('INI-001-L9')] }, ecart: { dureeTrimestres: 1 } } }
    expect(await definirOptionsDecision(m.deps)({ decision: id, options: [{ id: O1, titre: 'Demande du projet' }, hors] })).toMatchObject({ ok: false })
    await m.poser(objets.adr())
    const adr = DecisionId.parse('ADR-001' as string)
    expect(await definirOptionsDecision(m.deps)({ decision: adr, options: [{ titre: 'SaaS', demande: O2_LOT.demande }] })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'demande_hors_revue' } })
    expect((await definirOptionsDecision(m.deps)({ decision: adr, options: [{ titre: 'SaaS' }, { titre: 'Sur mesure' }] })).ok).toBe(true)
  })

  it('refuse une décision rendue (figée)', async () => {
    const { m, id } = await brouillon()
    await soumettreDecision(m.deps)({ id })
    await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: O1, choix: 'valide' })
    expect(await definirOptionsDecision(m.deps)({ decision: id, options: [{ id: O1, titre: 'Demande du projet' }, { titre: 'Autre' }] })).toMatchObject({ ok: false })
  })

  it('droits : le porteur de l\'initiative oui, un porteur étranger, le décideur et le lecteur non', async () => {
    const { m, id } = await brouillon(['porteur'], PORTEUR)
    const entree = { decision: id, options: [{ id: O1, titre: 'Demande du projet' }, { ...O2_LOT, titre: 'Variante' }] }
    expect((await definirOptionsDecision(m.deps)(entree)).ok).toBe(true)
    for (const [qui, role] of [['p.autre', 'porteur'], ['d.leroy', 'decideur'], ['l.lecteur', 'lecteur']] as const) {
      const autre = { ...m.deps, identite: IdentiteMemoire.avecRoles(qui, role) }
      expect(await definirOptionsDecision(autre)(entree)).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirOptionsDecision' } })
    }
  })
})

describe('definirDocumentDecision', () => {
  it('pose un lien https, le remplace, puis le retire (null)', async () => {
    const { m, id } = await brouillon()
    const pose = await definirDocumentDecision(m.deps)({ decision: id, document: LIEN })
    expect(pose.ok && pose.valeur.document).toMatchObject({ nature: 'lien', url: LIEN.url, libelle: LIEN.libelle, par: 'a.durand', le: '2026-11-29' })
    const autre = await definirDocumentDecision(m.deps)({ decision: id, document: { ...LIEN, libelle: 'Version 2' } })
    expect(autre.ok && autre.valeur.document).toMatchObject({ libelle: 'Version 2' })
    const retire = await definirDocumentDecision(m.deps)({ decision: id, document: null })
    expect(retire.ok && retire.valeur.document).toBeNull()
  })

  it('refuse une adresse non https, une pièce non jointe et une décision rendue', async () => {
    const { m, id } = await brouillon()
    expect(await definirDocumentDecision(m.deps)({ decision: id, document: { ...LIEN, url: 'http://documents.exemple.fr/x.pdf' } })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await definirDocumentDecision(m.deps)({ decision: id, document: { nature: 'fichier', chemin: 'documents/absent.pdf' } })).toMatchObject({ ok: false })
    await definirDocumentDecision(m.deps)({ decision: id, document: LIEN })
    await soumettreDecision(m.deps)({ id })
    await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: O1, choix: 'valide' })
    expect(await definirDocumentDecision(m.deps)({ decision: id, document: { ...LIEN, libelle: 'Autre' } })).toMatchObject({ ok: false })
    expect(await definirDocumentDecision(m.deps)({ decision: id, document: null })).toMatchObject({ ok: false, erreur: { code: 'decision_figee' } })
  })

  it('droits : le porteur de l\'initiative oui, un porteur étranger et le décideur non', async () => {
    const { m, id } = await brouillon(['porteur'], PORTEUR)
    expect((await definirDocumentDecision(m.deps)({ decision: id, document: LIEN })).ok).toBe(true)
    for (const [qui, role] of [['p.autre', 'porteur'], ['d.leroy', 'decideur']] as const) {
      const autre = { ...m.deps, identite: IdentiteMemoire.avecRoles(qui, role) }
      expect(await definirDocumentDecision(autre)({ decision: id, document: null })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirDocumentDecision' } })
    }
  })
})
