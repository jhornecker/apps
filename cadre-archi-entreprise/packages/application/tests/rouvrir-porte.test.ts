import { DecisionId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { IdentiteMemoire, soumettreDecision } from '../src/index.ts'
import { preparerRevue } from '../src/commandes/revues-gestion.ts'
import { proposerDecisionRevue, rendreDecisionRevue } from '../src/commandes/revues-decision.ts'
import { rouvrirPorte } from '../src/commandes/rouvrir-porte.ts'
import { lireRevues } from '../src/requetes/revues-vue.ts'
import { commeAdmin, commeDecideur, INI, mondeBudget, mondeRevues, PORTEUR, revuesDe, SEANCE } from './revues-outils.ts'
import type { Monde } from './outils.ts'

const O1 = 'O1' as never
const DEMANDE = { ecart: { montant: 100_000, dureeTrimestres: 2 } }

const lue = async (m: Monde, id: DecisionId) => {
  const o = await m.index.lire(id)
  if (o?.type !== 'decision') throw new Error('décision absente')
  return o
}

/** Porte B tranchée « go » (400 k€ après la demande de 100 k€) : rend l'identifiant de la décision qui a tranché. */
const tranchee = async (m: Monde): Promise<DecisionId> => {
  const a = commeAdmin(m)
  const r = await preparerRevue(a)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: DEMANDE })
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  const d = await proposerDecisionRevue(a)({ revue: r.valeur.revue.id, issue: 'go', montant: 100_000 })
  if (!d.ok) throw new Error(JSON.stringify(d.erreur))
  await soumettreDecision(a)({ id: d.valeur.id })
  const rendue = await rendreDecisionRevue(commeDecideur(m))({ decision: d.valeur.id, optionRetenue: O1, choix: 'valide' })
  if (!rendue.ok) throw new Error(JSON.stringify(rendue.erreur))
  return d.valeur.id
}

describe('rouvrirPorte (UX-E35 § 4.7, Q2)', () => {
  it('crée la décision qui remplace l\'ancienne ; rien d\'autre ne bouge (décision en vigueur, budget, issue)', async () => {
    const m = await mondeBudget()
    const ancienne = await tranchee(m)
    const avant = await revuesDe(m)
    const r = await rouvrirPorte(commeAdmin(m))({ decision: ancienne, motif: '  Le périmètre a changé  ' })
    expect(r.ok && r.valeur).toMatchObject({
      typeDecision: 'porte', statut: 'brouillon', titre: (await lue(m, ancienne)).titre, options: [{ id: 'O1' }], compteurOptions: 1,
      liens: [{ type: 'franchit', cible: 'INI-001', revue: 'INI-001-E1', issue: null }, { type: 'remplace', cible: ancienne }],
      trace: [{ nature: 'transition', de: 'brouillon', vers: 'brouillon', motif: 'Le périmètre a changé', auteur: 'admin.setup' }],
    })
    expect(r.ok && r.valeur.optionRetenue).toBeNull()
    expect((await lue(m, ancienne)).statut).toBe('acceptee')
    expect(JSON.stringify(await revuesDe(m))).toBe(JSON.stringify(avant))
    const vue = await lireRevues(commeAdmin(m))({ id: INI })
    expect(vue.ok && vue.valeur.revues[0]).toMatchObject({ issue: 'go', decision: { statut: 'brouillon' }, gestes: { rouvrir: { permis: false, raison: 'decision_ouverte' } } })
  })

  it('geste « rouvrir » : permis sur une porte tranchée sans décision ouverte, refusé au porteur', async () => {
    const m = await mondeBudget()
    const ancienne = await tranchee(m)
    const vue = await lireRevues(commeAdmin(m))({ id: INI })
    expect(vue.ok && vue.valeur.revues[0]?.gestes.rouvrir).toMatchObject({ permis: true, decision: ancienne })
    const porteur = await lireRevues({ ...m.deps, identite: IdentiteMemoire.avecRoles(PORTEUR, 'porteur') })({ id: INI })
    expect(porteur.ok && porteur.valeur.revues[0]?.gestes.rouvrir.permis).toBe(false)
  })

  it('rendre la nouvelle décision : issue remplacée, historique versé, ancienne « remplacée », budget par la règle d\'ajustement', async () => {
    const m = await mondeBudget()
    const ancienne = await tranchee(m)
    expect((await revuesDe(m))?.coutTotalAlloue).toBe(400_000)
    const nouvelle = await rouvrirPorte(commeAdmin(m))({ decision: ancienne, motif: 'Réduction demandée' })
    if (!nouvelle.ok) throw new Error(JSON.stringify(nouvelle.erreur))
    await soumettreDecision(commeAdmin(m))({ id: nouvelle.valeur.id })
    const r = await rendreDecisionRevue(commeDecideur(m))({ decision: nouvelle.valeur.id, optionRetenue: O1, choix: 'valide_en_partie', montantAccorde: -50_000, motif: 'Réduit de 50 k€' })
    expect(r.ok).toBe(true)
    const i = await revuesDe(m)
    expect(i?.revues[0]).toMatchObject({ issue: 'go_partiel', decision: nouvelle.valeur.id })
    expect(i?.revues[0]?.reouvertures).toMatchObject([{ par: 'admin.setup', motif: 'Réduction demandée', ancienne, issue: 'go', instantane: { volet: { decision: 'valide' } } }])
    const vieille = await lue(m, ancienne)
    expect(vieille.statut).toBe('remplacee')
    expect(vieille.trace.at(-1)).toMatchObject({ nature: 'transition', de: 'acceptee', vers: 'remplacee', motif: `Remplacée par ${nouvelle.valeur.id}` })
    expect((await lue(m, nouvelle.valeur.id)).statut).toBe('acceptee')
    // Q2 : la nouvelle décision REMPLACE l'ancienne : budget d'avant la première décision (300 k€) − 50 k€, jamais cumulé avec les +100 k€ remplacés.
    expect(i?.coutTotalAlloue).toBe(250_000)
    expect(i?.revues[0]?.instantane?.volet?.avant.montant).toBe(300_000)
  })

  it('une porte rouverte refusée revient au budget d\'avant la décision remplacée', async () => {
    const m = await mondeBudget()
    const ancienne = await tranchee(m)
    const nouvelle = await rouvrirPorte(commeAdmin(m))({ decision: ancienne, motif: 'Revoir' })
    if (!nouvelle.ok) throw new Error(JSON.stringify(nouvelle.erreur))
    await soumettreDecision(commeAdmin(m))({ id: nouvelle.valeur.id })
    const r = await rendreDecisionRevue(commeDecideur(m))({ decision: nouvelle.valeur.id, optionRetenue: 'aucune', choix: 'refuse', motif: 'Finalement non' })
    expect(r.ok).toBe(true)
    expect((await revuesDe(m))?.coutTotalAlloue).toBe(300_000)
  })

  it('une revue tranchée ne l\'est pas de nouveau par une décision qui ne remplace pas celle qui l\'a tranchée', async () => {
    const m = await mondeRevues()
    const a = commeAdmin(m)
    const r = await preparerRevue(a)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: { ecart: { dureeTrimestres: 2 } } })
    if (!r.ok) throw new Error('revue')
    const d = await proposerDecisionRevue(a)({ revue: r.valeur.revue.id, issue: 'go' })
    if (!d.ok) throw new Error('décision')
    await soumettreDecision(a)({ id: d.valeur.id })
    await rendreDecisionRevue(commeDecideur(m))({ decision: d.valeur.id, optionRetenue: O1, choix: 'valide' })
    expect(await rendreDecisionRevue(commeDecideur(m))({ decision: d.valeur.id, optionRetenue: O1, choix: 'valide' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await proposerDecisionRevue(a)({ revue: r.valeur.revue.id, issue: 'go' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'revue_tranchee' } })
  })

  it('refus : motif manquant, deuxième réouverture tant qu\'une décision est ouverte, décision qui n\'a pas tranché, revue non tranchée, rôle', async () => {
    const m = await mondeBudget()
    const ancienne = await tranchee(m)
    const a = commeAdmin(m)
    expect(await rouvrirPorte(a)({ decision: ancienne, motif: '   ' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'motif' } })
    expect(await rouvrirPorte(a)({ decision: ancienne, motif: 'x'.repeat(4001) })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'motif' } })
    expect(await rouvrirPorte(commeDecideur(m))({ decision: ancienne, motif: 'Nouveau fait' })).toMatchObject({ ok: true })
    expect(await rouvrirPorte(a)({ decision: ancienne, motif: 'Encore' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'decision_deja_proposee' } })
    expect(await rouvrirPorte(a)({ decision: DecisionId.parse('DEC-099'), motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const porteur = { ...m.deps, identite: IdentiteMemoire.avecRoles(PORTEUR, 'porteur') }
    expect(await rouvrirPorte(porteur)({ decision: ancienne, motif: 'x' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'rouvrirPorte' } })
  })

  it('une décision de revue non rendue, ou une revue non tranchée, ne se rouvre pas', async () => {
    const m = await mondeRevues()
    const a = commeAdmin(m)
    const r = await preparerRevue(a)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: { ecart: { dureeTrimestres: 2 } } })
    if (!r.ok) throw new Error('revue')
    const d = await proposerDecisionRevue(a)({ revue: r.valeur.revue.id, issue: 'go' })
    if (!d.ok) throw new Error('décision')
    expect(await rouvrirPorte(a)({ decision: d.valeur.id, motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})
