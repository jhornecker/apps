import { describe, expect, it } from 'vitest'
import {
  ID_OPTION_DEMANDE, budgetAChange, decisionDuVolet, demandeDeLOption, demandeDuProjet, issueDepuisChoix, lotsHorsDemande, recommandationDifferente, refusAccorde, refusOptionsRevue, retenirOption,
  revuesDuBudget, voletBudget, voletParOption, CHOIX_DECISION, type ErreurMetier, type LotIniId, type OptionDecision,
} from '../src/index.ts'
import { initiativeRevues, revue, revueTranchee } from './fixtures/revues.ts'

const SYN = { montant: 120_000, dureeTrimestres: 4 }
const b = (ecart: object, extra: object = {}) => revue({ type: 'b', budgetPropose: { avantVu: { montant: 120_000, dureeTrimestres: 4 }, ecart }, ...extra })
const L = (n: number) => `INI-009-L${n}` as LotIniId
const option = (id: string, demande: OptionDecision['demande'] = null, extra: object = {}): OptionDecision => ({ id, titre: `Option ${id}`, resume: '', recommandee: false, demande, ...extra }) as OptionDecision

describe('voletBudget : avant la séance', () => {
  it('aucun volet pour une revue A sans budget d\'études', () => {
    expect(voletBudget(revue({ type: 'a' }), SYN)).toBeNull()
    expect(voletBudget(revue({ type: 'a', budgetPropose: { ecart: { montant: 20_000 } } }), { montant: 0, dureeTrimestres: null })?.apres).toEqual({ montant: 20_000, dureeTrimestres: null })
  })
  it('en attente : avant, demande en écart, après = avant + demande, rien d\'accordé', () => {
    expect(voletBudget(b({ montant: 40_000, dureeTrimestres: 1 }), SYN)).toEqual({
      avant: { montant: 120_000, dureeTrimestres: 4 },
      demande: { ecart: { montant: 40_000, dureeTrimestres: 1 }, nature: 'initiale' },
      accorde: null,
      apres: { montant: 160_000, dureeTrimestres: 5 },
      inchange: false,
      decision: 'en_attente',
    })
  })
  it('T9 : une demande sans argent est « inchangée », jamais « + 0 k€ »', () => {
    const v = voletBudget(revue({ type: 'intermediaire', motif: 'arbitrage' }), SYN)
    expect(v).toMatchObject({ inchange: true, apres: SYN, demande: { nature: 'supplementaire' } })
  })
  it('sans l\'extension Budget, seule la durée existe', () => {
    expect(voletBudget(b({ dureeTrimestres: 2 }), { montant: null, dureeTrimestres: 4 })).toMatchObject({ avant: { montant: null }, apres: { montant: null, dureeTrimestres: 6 } })
  })
  it('aperçu d\'une issue : accordé plus bas (validé en partie), seulement s\'il diffère de la demande', () => {
    const r = b({ montant: 100_000, dureeTrimestres: 2 })
    expect(voletBudget(r, SYN, { issue: 'go_partiel', montant: 80_000 })).toMatchObject({ accorde: { ecart: { montant: 80_000, dureeTrimestres: 2 }, enTotalite: false }, apres: { montant: 200_000, dureeTrimestres: 6 }, decision: 'valide_en_partie' })
    expect(voletBudget(r, SYN, { issue: 'go' })).toMatchObject({ accorde: null, apres: { montant: 220_000, dureeTrimestres: 6 }, decision: 'valide' })
    expect(voletBudget(r, SYN, { issue: 'go', montant: 100_000 })?.accorde).toBeNull()
  })
  it('refus, ajournement, arrêt : le budget après est le budget avant', () => {
    const r = b({ montant: 100_000 })
    for (const [issue, decision] of [['no_go', 'refuse'], ['ajourne', 'reporte']] as const) expect(voletBudget(r, SYN, { issue })).toMatchObject({ apres: SYN, accorde: null, decision })
    const inter = revue({ type: 'intermediaire', motif: 'budget', budgetPropose: { ecart: { montant: 5000 } } })
    expect(voletBudget(inter, SYN, { issue: 'refuse' })).toMatchObject({ apres: SYN, decision: 'refuse' })
    expect(voletBudget(inter, SYN, { issue: 'arrete' })).toMatchObject({ apres: SYN, decision: 'arrete' })
  })
  it('suspendu : le budget après est le budget de l\'issue (total à la pause)', () => {
    const inter = revue({ type: 'intermediaire', motif: 'budget', budgetPropose: { ecart: { montant: 5000 } } })
    expect(voletBudget(inter, SYN, { issue: 'suspendu', montant: 90_000 })).toMatchObject({ apres: { montant: 90_000, dureeTrimestres: 4 }, decision: 'suspendu', accorde: null })
  })
  it('les décisions du volet : Validé, Validé en partie, Reporté, Refusé, Arrêté, Suspendu, En attente', () => {
    expect([null, 'go', 'go_reserves', 'confirme', 'go_partiel', 'reduit', 'ajourne', 'no_go', 'refuse', 'arrete', 'suspendu'].map((i) => decisionDuVolet(i as never)))
      .toEqual(['en_attente', 'valide', 'valide', 'valide', 'valide_en_partie', 'valide_en_partie', 'reporte', 'refuse', 'refuse', 'arrete', 'suspendu'])
  })
})

describe('voletBudget : après la séance, figé', () => {
  it('une revue tranchée rend son instantané, quelle que soit la synthèse', () => {
    const volet = voletBudget(b({ montant: 40_000 }), SYN, { issue: 'go' })
    const figee = revueTranchee({ type: 'b', instantane: { figeLe: '2027-02-02', attendus: [], volet, perimetre: { portee: 'initiative' }, maturite: 'fermee', avis: null, decision: 'DEC-031', decideur: null, optionRetenue: 'O1', nature: 'initiale' } })
    expect(voletBudget(figee, { montant: 999, dureeTrimestres: 9 }, { issue: 'no_go' })).toEqual(volet)
  })
  it('le budget a changé depuis la demande (T4) : seulement avant la séance', () => {
    const r = b({ montant: 40_000 })
    expect(budgetAChange(r, SYN)).toBe(false)
    expect(budgetAChange(r, { montant: 130_000, dureeTrimestres: 4 })).toBe(true)
    expect(budgetAChange({ ...r, issue: 'go' }, { montant: 130_000, dureeTrimestres: 4 })).toBe(false)
    expect(budgetAChange(revue(), SYN)).toBe(false)
  })
  it('revuesDuBudget : les revues qui ont changé le budget, pour la provenance', () => {
    const volet = voletBudget(b({ montant: 40_000 }), SYN, { issue: 'go' })
    const ecrit = revueTranchee({ id: 'INI-009-E1', type: 'b', instantane: { figeLe: '2027-02-02', attendus: [], volet, perimetre: { portee: 'initiative' }, maturite: 'fermee', avis: null, decision: 'DEC-031', decideur: null, optionRetenue: null, nature: 'initiale' } })
    expect(revuesDuBudget({ revues: [ecrit, revueTranchee({ id: 'INI-009-E2', type: 'a' })] }).map((r) => r.id)).toEqual(['INI-009-E1'])
  })
})

describe('hors de cette demande', () => {
  it('les lots ni couverts ni demandés, hors abandonnés', () => {
    const lots = [1, 2, 3, 4].map((n) => ({ id: `INI-009-L${n}`, titre: `Lot ${n}`, statut: n === 4 ? 'abandonne' : 'a_planifier' }))
    const i = initiativeRevues({ validation: 'avant_projet', lots })
    expect(lotsHorsDemande(i, { portee: 'lots', lots: [L(1), L(2)] })).toEqual([L(3)])
    expect(lotsHorsDemande(i, { portee: 'initiative' })).toEqual([])
    const couvert = initiativeRevues({ validation: 'avant_projet', lots, revues: [revueTranchee({ id: 'INI-009-E1', type: 'b', perimetre: { portee: 'lots', lots: [L(3)] } })] })
    expect(lotsHorsDemande(couvert, { portee: 'lots', lots: [L(1)] })).toEqual([L(2)])
  })
})

describe('§ 8.4 : choix à l\'écran → issue', () => {
  const issue = (type: 'a' | 'b' | 'intermediaire', choix: (typeof CHOIX_DECISION)[number], reserves = false) => {
    const r = issueDepuisChoix(type, choix, reserves)
    return r.ok ? r.valeur : r.erreur
  }
  it('portes', () => {
    expect(['a', 'b'].map((t) => [issue(t as 'a', 'valide'), issue(t as 'a', 'valide_en_partie'), issue(t as 'a', 'refuse'), issue(t as 'a', 'ajourne'), issue(t as 'a', 'valide', true)])).toEqual([
      ['go', 'go_partiel', 'no_go', 'ajourne', 'go_reserves'],
      ['go', 'go_partiel', 'no_go', 'ajourne', 'go_reserves'],
    ])
  })
  it('revue intermédiaire', () => {
    expect(CHOIX_DECISION.filter((c) => c !== 'ajourne').map((c) => issue('intermediaire', c))).toEqual(['confirme', 'reduit', 'refuse', 'suspendu', 'arrete'])
  })
  it('refus : suspendu ou arrêté pour une porte, ajourner pour l\'intermédiaire, réserves hors porte', () => {
    expect(issue('b', 'suspendu')).toMatchObject({ raison: 'choix_hors_type' })
    expect(issue('a', 'arrete')).toMatchObject({ raison: 'choix_hors_type' })
    expect(issue('intermediaire', 'ajourne')).toMatchObject({ raison: 'choix_hors_type' })
    expect(issue('intermediaire', 'valide', true)).toMatchObject({ raison: 'reserves_hors_porte' })
    expect(issue('b', 'refuse', true)).toMatchObject({ raison: 'reserves_hors_porte' })
  })
})

describe('RG-REV-39 : validé en partie', () => {
  const demande = { montant: 100_000, dureeTrimestres: 4 }
  const raison = (e: ErreurMetier | null) => (e?.code === 'revue_refusee' ? e.raison : null)
  it('validé en partie : un montant strictement inférieur, ou une durée plus courte', () => {
    expect(refusAccorde('go_partiel', demande, { montant: 80_000, dureeTrimestres: null })).toBeNull()
    expect(refusAccorde('reduit', demande, { montant: null, dureeTrimestres: 3 })).toBeNull()
    expect(raison(refusAccorde('go_partiel', demande, { montant: 100_000, dureeTrimestres: null }))).toBe('partiel_sans_ecart')
    expect(raison(refusAccorde('reduit', demande, { montant: null, dureeTrimestres: null }))).toBe('partiel_sans_ecart')
  })
  it('validé avec un montant plus bas : choisir Validé en partie', () => {
    for (const issue of ['go', 'go_reserves', 'confirme'] as const) expect(raison(refusAccorde(issue, demande, { montant: 90_000, dureeTrimestres: null }))).toBe('valide_montant_reduit')
    expect(refusAccorde('go', demande, { montant: 100_000, dureeTrimestres: 4 })).toBeNull()
    expect(refusAccorde('go', demande, { montant: null, dureeTrimestres: null })).toBeNull()
  })
  it('l\'accordé ne dépasse jamais la demande', () => {
    expect(raison(refusAccorde('go', demande, { montant: 120_000, dureeTrimestres: null }))).toBe('accorde_superieur_demande')
    expect(raison(refusAccorde('go_partiel', demande, { montant: null, dureeTrimestres: 5 }))).toBe('accorde_superieur_demande')
  })
  it('les issues qui n\'accordent rien ne sont pas contrôlées', () => {
    expect(refusAccorde('no_go', demande, { montant: 1_000_000, dureeTrimestres: null })).toBeNull()
  })
})

describe('RG-REV-33 et 34 : options d\'une décision de revue', () => {
  const r = b({ montant: 100_000, dureeTrimestres: 4 }, { perimetre: { portee: 'lots', lots: [L(1), L(2), L(3)] } })
  const ini = initiativeRevues({ validation: 'avant_projet' })
  const demande = (lots: LotIniId[], ecart: object) => ({ perimetre: { portee: 'lots' as const, lots }, ecart: { montant: null, dureeTrimestres: null, ...ecart } })
  it('O1 est la demande du projet, lue sur la revue', () => {
    expect(demandeDuProjet(r)).toEqual({ perimetre: r.perimetre, ecart: { montant: 100_000, dureeTrimestres: 4 } })
    expect(demandeDeLOption(r, option(ID_OPTION_DEMANDE))).toEqual(demandeDuProjet(r))
    expect(demandeDeLOption(r, option('O2', demande([L(1)], { montant: 60_000, dureeTrimestres: 2 })))?.ecart.montant).toBe(60_000)
  })
  it('O1 ne se retire pas', () => {
    expect(refusOptionsRevue(ini, r, [option('O1'), option('O2')], [option('O2', demande([L(1)], { montant: 1, dureeTrimestres: 1 }))], { budgetActif: true })).toMatchObject({ raison: 'option_demande_non_retirable' })
    expect(refusOptionsRevue(ini, r, [], [option('O2', demande([L(1)], { montant: 1, dureeTrimestres: 1 }))], { budgetActif: true })).toBeNull()
  })
  it('les autres options portent une demande complète : périmètre, montant, durée', () => {
    const verif = (o: OptionDecision, budgetActif = true) => refusOptionsRevue(ini, r, [option('O1')], [option('O1'), o], { budgetActif })
    expect(verif(option('O2', demande([L(1)], { montant: 60_000, dureeTrimestres: 2 })))).toBeNull()
    expect(verif(option('O2'))).toMatchObject({ raison: 'option_sans_demande' })
    expect(verif(option('O2', demande([L(1)], { dureeTrimestres: 2 })))).toMatchObject({ raison: 'chiffre_manquant' })
    expect(verif(option('O2', demande([L(1)], { montant: 5 })))).toMatchObject({ raison: 'chiffre_manquant' })
    expect(verif(option('O2', demande([L(1)], { dureeTrimestres: 2 })), false)).toBeNull()
    expect(verif(option('O2', demande([L(9)], { montant: 5, dureeTrimestres: 1 })))).toMatchObject({ raison: 'lot_inconnu' })
  })
  it('revue A : pas de durée requise, un montant d\'études est facultatif', () => {
    const a = revue({ type: 'a' })
    expect(refusOptionsRevue(ini, a, [], [option('O2', { perimetre: { portee: 'initiative' }, ecart: { montant: null, dureeTrimestres: null } })], { budgetActif: true })).toBeNull()
  })
  it('la recommandation est libre : l\'écart avec la demande du projet est signalé (Q14)', () => {
    expect(recommandationDifferente([option('O1', null, { recommandee: true }), option('O2')])).toBe(false)
    expect(recommandationDifferente([option('O1'), option('O2', null, { recommandee: true })])).toBe(true)
  })
  it('retenir une autre option remplace le périmètre et la demande de la revue', () => {
    const o2 = option('O2', demande([L(1), L(2)], { montant: 60_000, dureeTrimestres: 2 }))
    const retenue = retenirOption(r, o2)
    expect(retenue.ok && retenue.valeur.perimetre).toEqual({ portee: 'lots', lots: [L(1), L(2)] })
    expect(retenue.ok && retenue.valeur.budgetPropose).toEqual({ avantVu: { montant: 120_000, dureeTrimestres: 4 }, ecart: { montant: 60_000, dureeTrimestres: 2 }, trace: null })
    expect(retenirOption(r, option('O1'))).toEqual({ ok: true, valeur: r })
    expect(retenirOption(r, 'aucune')).toEqual({ ok: true, valeur: r })
    expect(retenirOption(r, option('O3'))).toMatchObject({ ok: false, erreur: { raison: 'option_sans_demande' } })
  })
  it('un volet par option : les chiffres de l\'option choisie, sans calcul côté front', () => {
    const o2 = option('O2', demande([L(1)], { montant: 60_000, dureeTrimestres: 2 }))
    const v = voletParOption(r, [option('O1'), o2], SYN)
    expect(v['O1']?.apres).toEqual({ montant: 220_000, dureeTrimestres: 8 })
    expect(v['O2']?.apres).toEqual({ montant: 180_000, dureeTrimestres: 6 })
  })
})
