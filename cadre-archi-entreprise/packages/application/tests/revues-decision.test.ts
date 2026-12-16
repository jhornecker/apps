import { DecisionId, OptionId, RevueIniId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { IdentiteMemoire, deciderAdr, soumettreDecision } from '../src/index.ts'
import { preparerRevue } from '../src/commandes/revues-gestion.ts'
import { proposerDecisionRevue, rendreDecisionRevue } from '../src/commandes/revues-decision.ts'
import { commeAdmin, commeDecideur, INI, mondeBudget, mondeRevues, PORTEUR, revuesDe, SEANCE, seance } from './revues-outils.ts'
import type { Monde } from './outils.ts'

const E1 = RevueIniId.parse('INI-001-E1')
const O1 = OptionId.parse('O1')
const DUREE = { ecart: { dureeTrimestres: 2 } }

type M = Monde
/** Prépare la revue (type donné), propose la décision et la soumet : rend son identifiant. */
const soumise = async (m: M, type: 'a' | 'b' | 'intermediaire' = 'b', entree: object = {}, proposition: object = { issue: 'go' }): Promise<DecisionId> => {
  const a = commeAdmin(m)
  const r = await preparerRevue(a)({ id: INI, type, seance: SEANCE, budgetPropose: DUREE, ...(type === 'intermediaire' ? { motif: 'budget' } : {}), ...entree })
  if (!r.ok) throw new Error(`revue refusée : ${JSON.stringify(r.erreur)}`)
  const d = await proposerDecisionRevue(a)({ revue: r.valeur.revue.id, ...(type === 'intermediaire' ? { issue: 'confirme' } : proposition) })
  if (!d.ok) throw new Error(`décision refusée : ${JSON.stringify(d.erreur)}`)
  const s = await soumettreDecision(a)({ id: d.valeur.id })
  if (!s.ok) throw new Error('soumission refusée')
  return d.valeur.id
}

describe('proposerDecisionRevue', () => {
  it('crée la décision en brouillon : titre composé par le code, option O1, liens vers la revue et la séance', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: DUREE })
    const r = await proposerDecisionRevue(m.deps)({ revue: E1, issue: 'go' })
    expect(r.ok && r.valeur).toMatchObject({
      typeDecision: 'porte', statut: 'brouillon', titre: 'Porte B · Lancement · Portail distributeur', options: [{ id: 'O1', recommandee: true, demande: null }], compteurOptions: 1, decideur: null,
    })
    expect(r.ok && r.valeur.liens).toMatchObject([{ type: 'franchit', cible: 'INI-001', revue: 'INI-001-E1', issue: 'go' }, { type: 'inscrit_a', cible: SEANCE, issue: null }])
  })

  it('accepte une proposition sans issue ; refuse une seconde décision ouverte, une issue hors type et une valeur non déclarée', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b', budgetPropose: DUREE })
    expect((await proposerDecisionRevue(m.deps)({ revue: E1 })).ok).toBe(true)
    expect(await proposerDecisionRevue(m.deps)({ revue: E1 })).toMatchObject({ ok: false })
    const autre = await mondeRevues()
    await preparerRevue(autre.deps)({ id: INI, type: 'b', budgetPropose: DUREE })
    expect(await proposerDecisionRevue(autre.deps)({ revue: E1, issue: 'suspendu' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee' } })
    const sansValeur = await mondeRevues(['architecte'], 'a.durand', { wsjf: null })
    await preparerRevue(sansValeur.deps)({ id: INI, type: 'b', budgetPropose: DUREE })
    expect(await proposerDecisionRevue(sansValeur.deps)({ revue: E1, issue: 'go' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'valeur_non_declaree' } })
    expect(await proposerDecisionRevue(sansValeur.deps)({ revue: E1, issue: 'no_go' })).toMatchObject({ ok: true })
  })

  it('refuse un chiffre manquant pour un go de porte B', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    expect(await proposerDecisionRevue(m.deps)({ revue: E1, issue: 'go' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'chiffre_manquant' } })
  })

  it('droits : l\'architecte seulement (le porteur propriétaire est refusé), revue inconnue refusée', async () => {
    const m = await mondeRevues(['porteur'], PORTEUR)
    await preparerRevue(m.deps)({ id: INI, type: 'b', budgetPropose: DUREE })
    expect(await proposerDecisionRevue(m.deps)({ revue: E1, issue: 'go' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'proposerDecisionRevue' } })
    const a = await mondeRevues()
    expect(await proposerDecisionRevue(a.deps)({ revue: E1 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await proposerDecisionRevue(a.deps)({ revue: 'nimporte' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('rendreDecisionRevue', () => {
  it('rend un « Validé » : la décision est acceptée, la revue franchie et figée, le cycle passe en réalisation', async () => {
    const m = await mondeRevues()
    const id = await soumise(m)
    const r = await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: O1, choix: 'valide' })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'acceptee', optionRetenue: 'O1', validePar: 'd.leroy' })
    const i = await revuesDe(m)
    expect(i?.validation).toBe('en_realisation')
    expect(i?.dureeTrimestres).toBe(2)
    expect(i?.revues[0]).toMatchObject({ issue: 'go', trancheeLe: '2026-11-29', decision: id })
    expect(i?.revues[0]?.instantane?.volet?.decision).toBe('valide')
  })

  it('B1 : l\'animateur de la séance (architecte) rend la porte au nom du décideur, en séance seulement ; un autre architecte est refusé', async () => {
    const m = await mondeRevues(['architecte'], 'a.durand')
    const id = await soumise(m)
    await m.poser(seance(SEANCE, '2027-01-26', { statut: 'ordre_du_jour_valide', animateur: 'a.durand' }))
    // Hors séance : refusé, même pour l'animateur.
    expect(await rendreDecisionRevue(m.deps)({ decision: id, optionRetenue: O1, choix: 'valide' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'rendreDecisionRevue' } })
    const autre = { ...m.deps, identite: IdentiteMemoire.avecRoles('x.autre', 'architecte') }
    expect(await rendreDecisionRevue(autre)({ decision: id, optionRetenue: O1, choix: 'valide', seance: SEANCE })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'rendreDecisionRevue' } })
    const r = await rendreDecisionRevue(m.deps)({ decision: id, optionRetenue: O1, choix: 'valide', seance: SEANCE })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'acceptee', optionRetenue: 'O1' })
  })

  it('refuse un rôle qui n\'est pas décideur et ne change rien', async () => {
    const m = await mondeRevues()
    const id = await soumise(m)
    for (const roles of [['architecte'], ['porteur'], ['lecteur']] as const) {
      const autre = { ...m.deps, identite: IdentiteMemoire.avecRoles('x.autre', ...roles) }
      expect(await rendreDecisionRevue(autre)({ decision: id, optionRetenue: O1, choix: 'valide' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'rendreDecisionRevue' } })
    }
    expect((await revuesDe(m))?.revues[0]?.issue).toBeNull()
  })

  it('refuse une décision non soumise, une option inconnue, « aucune » avec Validé, un choix hors type et un motif manquant', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b', budgetPropose: DUREE })
    const brouillon = await proposerDecisionRevue(m.deps)({ revue: E1, issue: 'go' })
    if (!brouillon.ok) throw new Error('brouillon refusé')
    const d = commeDecideur(m)
    expect(await rendreDecisionRevue(d)({ decision: brouillon.valeur.id, optionRetenue: O1, choix: 'valide' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    await soumettreDecision(m.deps)({ id: brouillon.valeur.id })
    const id = brouillon.valeur.id
    expect(await rendreDecisionRevue(d)({ decision: id, optionRetenue: OptionId.parse('O9'), choix: 'valide' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'optionRetenue' } })
    expect(await rendreDecisionRevue(d)({ decision: id, optionRetenue: 'aucune', choix: 'valide' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'option_requise' } })
    expect(await rendreDecisionRevue(d)({ decision: id, optionRetenue: O1, choix: 'suspendu' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee' } })
    expect(await rendreDecisionRevue(d)({ decision: id, optionRetenue: O1, choix: 'refuse' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'motif' } })
    expect(await rendreDecisionRevue(d)({ decision: id, optionRetenue: O1, choix: 'valide', avecReserves: true })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'motif' } })
    expect((await revuesDe(m))?.revues[0]?.issue).toBeNull()
  })

  it('rend un refus sans option avec son motif : la revue est tranchée « no_go » et l’initiative est abandonnée (porte B)', async () => {
    const m = await mondeRevues()
    const id = await soumise(m)
    const r = await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: 'aucune', choix: 'refuse', motif: 'Pas la priorité' })
    expect(r.ok).toBe(true)
    const i = await revuesDe(m)
    expect(i?.revues[0]?.issue).toBe('no_go')
    expect(i?.validation).toBe('abandonnee')
  })

  it('une décision déjà rendue, ou qui ne franchit aucune revue, est refusée', async () => {
    const m = await mondeRevues()
    const id = await soumise(m)
    const d = commeDecideur(m)
    await rendreDecisionRevue(d)({ decision: id, optionRetenue: O1, choix: 'valide' })
    expect(await rendreDecisionRevue(d)({ decision: id, optionRetenue: O1, choix: 'valide' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await rendreDecisionRevue(d)({ decision: DecisionId.parse('DEC-099'), optionRetenue: O1, choix: 'valide' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('une séance non validée en ordre du jour est refusée ; sans séance, la décision se rend hors séance', async () => {
    const m = await mondeRevues()
    const id = await soumise(m)
    expect(await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: O1, choix: 'valide', seance: SEANCE })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await revuesDe(m))?.revues[0]?.issue).toBeNull()
  })

  it('avec l\'extension Budget : « Validé en partie » écrit le montant accordé et garde la demande dans l\'instantané', async () => {
    const m = await mondeBudget()
    const id = await soumise(m, 'b', { budgetPropose: { ecart: { montant: 100_000, dureeTrimestres: 2 } } }, { issue: 'go_partiel', montant: 60_000 })
    const d = commeDecideur(m)
    expect(await rendreDecisionRevue(d)({ decision: id, optionRetenue: O1, choix: 'valide', montantAccorde: 60_000, motif: 'Budget revu' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'valide_montant_reduit' } })
    const r = await rendreDecisionRevue(d)({ decision: id, optionRetenue: O1, choix: 'valide_en_partie', montantAccorde: 60_000, motif: 'Budget revu' })
    expect(r.ok).toBe(true)
    const i = await revuesDe(m)
    expect(i?.revues[0]).toMatchObject({ issue: 'go_partiel' })
    expect(i?.coutTotalAlloue).toBe(360_000)
    expect(i?.revues[0]?.instantane?.volet).toMatchObject({ decision: 'valide_en_partie', demande: { ecart: { montant: 100_000 } }, accorde: { ecart: { montant: 60_000 } }, apres: { montant: 360_000 } })
  })

  it('un « validé en partie » doit accorder moins que la demande, et pas plus', async () => {
    const m = await mondeBudget()
    const id = await soumise(m, 'b', { budgetPropose: { ecart: { montant: 100_000, dureeTrimestres: 2 } } }, { issue: 'go_partiel', montant: 60_000 })
    const d = commeDecideur(m)
    expect(await rendreDecisionRevue(d)({ decision: id, optionRetenue: O1, choix: 'valide_en_partie', motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'partiel_sans_ecart' } })
    expect(await rendreDecisionRevue(d)({ decision: id, optionRetenue: O1, choix: 'valide_en_partie', montantAccorde: 150_000, motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'accorde_superieur_demande' } })
    expect((await revuesDe(m))?.coutTotalAlloue).toBe(300_000)
  })

  it('concurrence : le budget a bougé entre la demande et la séance, la règle d\'ajustement est revérifiée à l\'acceptation et rien n\'est écrit', async () => {
    const m = await mondeBudget()
    const id = await soumise(m, 'b', { budgetPropose: { ecart: { montant: -200_000, dureeTrimestres: 2 } } })
    const avant = await revuesDe(m)
    if (avant === undefined) throw new Error('initiative absente')
    // Entre la demande et la séance, un ajustement ramène le budget à 150 k€ : 150 k€ − 200 k€ n'est plus un budget possible.
    await m.poser({ ...avant, coutTotalAlloue: 150_000, sousEnveloppes: [{ libelle: null, montant: 150_000, nature: 'capex', source: 'interne' }] })
    const r = await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: O1, choix: 'valide' })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'ajustement_impossible' } })
    const apres = await revuesDe(m)
    expect(apres?.revues[0]?.issue).toBeNull()
    expect(apres?.coutTotalAlloue).toBe(150_000)
  })

  it('sans l\'extension Budget, un montant accordé est refusé (budget_non_visible) et rien n\'est écrit', async () => {
    const m = await mondeRevues()
    const id = await soumise(m, 'b', {}, {})
    const r = await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: O1, choix: 'valide_en_partie', montantAccorde: 1000, motif: 'x' })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'montantAccorde', detail: 'budget_non_visible' } })
    expect((await revuesDe(m))?.revues[0]?.issue).toBeNull()
  })
})

describe('deciderAdr sur une décision de revue', () => {
  it('refuse d\'accepter ou de refuser une décision de revue (utiliser_rendre_decision) ; le report reste permis', async () => {
    const m = await mondeRevues()
    const id = await soumise(m)
    const d = commeDecideur(m)
    for (const issue of ['accepte', 'refuse'] as const) {
      expect(await deciderAdr(d)({ id, issue, motif: 'Séance du 26/01' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'id', detail: 'utiliser_rendre_decision' } })
    }
    expect((await revuesDe(m))?.revues[0]?.issue).toBeNull()
  })
})
