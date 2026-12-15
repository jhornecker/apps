import { describe, expect, it } from 'vitest'
import { appliquerIssueRevue, instantane, motifAbandonRevue, refusBudgetRevue, syntheseCourante, validationApresRevue, type ContexteEffetRevue, type DateIso, type DecisionId, type EffetRevue, type IssueRevue, type RevueIniId } from '../src/index.ts'
import { CTX, initiativeRevues, revue } from './fixtures/revues.ts'

const CONTEXTE: ContexteEffetRevue = { budget: CTX, attendus: { aujourdhui: '2027-05-10' as DateIso, budgetActif: true } }
const SANS_BUDGET: ContexteEffetRevue = { budget: null, attendus: { aujourdhui: '2027-05-10' as DateIso, budgetActif: false } }
const DEC = 'DEC-031' as DecisionId
const effet = (issue: IssueRevue, extra: Partial<EffetRevue> = {}): EffetRevue => ({ decision: DEC, issue, date: '2027-02-02' as DateIso, ...extra })
const E1 = 'INI-009-E1' as RevueIniId

/** Une initiative avant la porte B avec sa revue B préparée (+40 k€, +1 trimestre). */
const avantB = (ecart: object = { montant: 40_000, dureeTrimestres: 1 }, surcharge: object = {}) =>
  initiativeRevues({
    validation: 'avant_projet', compteurRevues: 1, ...surcharge,
    revues: [revue({ id: E1, type: 'b', budgetPropose: { avantVu: { montant: 300_000, dureeTrimestres: 6 }, ecart } })],
  })
/** Un projet en réalisation avec une revue intermédiaire préparée. */
const enCours = (ecart: object, validation = 'en_realisation', surcharge: object = {}) =>
  initiativeRevues({
    validation, compteurRevues: 1, ...surcharge,
    revues: [revue({ id: E1, type: 'intermediaire', motif: 'budget', budgetPropose: { avantVu: { montant: 300_000, dureeTrimestres: 6 }, ecart } })],
  })
const appliquer = (i: ReturnType<typeof avantB>, e: EffetRevue, c: ContexteEffetRevue = CONTEXTE) => appliquerIssueRevue(i, E1, e, c)

describe('porte B : go écrit le budget proposé (D19)', () => {
  it('go : budget courant + écart devient le coût alloué, durée écrite, cycle en réalisation, revue figée', () => {
    const r = appliquer(avantB(), effet('go'))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.initiative).toMatchObject({ validation: 'en_realisation', coutTotalAlloue: 340_000, dureeTrimestres: 7 })
    expect(r.valeur.ecrit).toEqual({ coutTotalAlloue: 340_000, dureeTrimestres: 7 })
    expect(r.valeur.revue).toMatchObject({ issue: 'go', decision: DEC, trancheeLe: '2027-02-02' })
    expect(r.valeur.initiative.revues[0]).toBe(r.valeur.revue)
    expect(r.valeur.initiative.compteurRevues).toBe(1)
  })
  it('l\'instantané est figé : volet avant, demande, après ; maturité ferme ; attendus dérivés compris', () => {
    const r = appliquer(avantB(), effet('go', { optionRetenue: 'O1' as never }))
    const snap = r.ok ? r.valeur.revue.instantane : null
    expect(snap).toMatchObject({
      figeLe: '2027-02-02', maturite: 'fermee', decision: DEC, optionRetenue: 'O1', nature: 'initiale', perimetre: { portee: 'initiative' }, avis: null,
      volet: { avant: { montant: 300_000, dureeTrimestres: 6 }, demande: { ecart: { montant: 40_000, dureeTrimestres: 1 } }, accorde: null, apres: { montant: 340_000, dureeTrimestres: 7 }, decision: 'valide' },
    })
    expect(snap?.attendus.find((a) => a.code === 'chiffrage_ferme')).toEqual({ code: 'chiffrage_ferme', statut: 'fourni', auto: true, force: false })
    expect(snap?.attendus.some((a) => a.code === 'hld')).toBe(true)
  })
  it('go_reserves et go_partiel ont les effets d\'un go ; go_partiel écrit le montant accordé', () => {
    const reserves = appliquer(avantB(), effet('go_reserves'))
    expect(reserves.ok && reserves.valeur.initiative).toMatchObject({ validation: 'en_realisation', coutTotalAlloue: 340_000 })
    const partiel = appliquer(avantB(), effet('go_partiel', { montant: 20_000, dureeTrimestres: null }))
    expect(partiel.ok && partiel.valeur.initiative).toMatchObject({ validation: 'en_realisation', coutTotalAlloue: 320_000, dureeTrimestres: 7 })
    expect(partiel.ok && partiel.valeur.revue.instantane?.volet).toMatchObject({ decision: 'valide_en_partie', accorde: { ecart: { montant: 20_000 } }, apres: { montant: 320_000 } })
  })
  it('T3 : un montant égal au coût alloué courant n\'écrit rien et ne refuse pas', () => {
    const r = appliquer(avantB({ montant: 0, dureeTrimestres: 0 }), effet('go'))
    expect(r.ok && r.valeur.ecrit).toEqual({ coutTotalAlloue: null, dureeTrimestres: 6 })
    expect(r.ok && r.valeur.initiative.coutTotalAlloue).toBe(300_000)
    const sansEcart = appliquer(avantB({ montant: null, dureeTrimestres: 2 }), effet('go'))
    expect(sansEcart.ok && sansEcart.valeur.initiative).toMatchObject({ coutTotalAlloue: 300_000, dureeTrimestres: 8 })
  })
  it('ajourné et no-go : cycle de la porte, rien n\'est écrit ; l\'instantané garde budget après = budget avant (T8)', () => {
    const aj = appliquer(avantB(), effet('ajourne'))
    expect(aj.ok && aj.valeur.initiative).toMatchObject({ validation: 'ajournee', coutTotalAlloue: 300_000, dureeTrimestres: 6 })
    const ko = appliquer(avantB(), effet('no_go'))
    expect(ko.ok && ko.valeur.initiative.validation).toBe('abandonnee')
    expect(ko.ok && ko.valeur.revue.instantane?.volet).toMatchObject({ decision: 'refuse', apres: { montant: 300_000, dureeTrimestres: 6 } })
  })
  it('sans l\'extension Budget, seule la durée est écrite', () => {
    const r = appliquer(avantB(), effet('go'), SANS_BUDGET)
    expect(r.ok && r.valeur.initiative).toMatchObject({ coutTotalAlloue: 300_000, dureeTrimestres: 7 })
    expect(r.ok && r.valeur.ecrit).toEqual({ coutTotalAlloue: null, dureeTrimestres: 7 })
    expect(r.ok && r.valeur.revue.instantane?.volet?.avant.montant).toBeNull()
  })
  it('porte A : le budget d\'études (montant seul) est écrit comme les autres, le chiffrage reste macro', () => {
    const i = initiativeRevues({ validation: 'idee', compteurRevues: 1, revues: [revue({ id: E1, type: 'a', budgetPropose: { ecart: { montant: 20_000 } } })] })
    const r = appliquer(i, effet('go'))
    expect(r.ok && r.valeur.initiative).toMatchObject({ validation: 'avant_projet', coutTotalAlloue: 320_000, dureeTrimestres: 6 })
    expect(r.ok && r.valeur.revue.instantane?.maturite).toBe('macro')
    const sans = initiativeRevues({ validation: 'idee', compteurRevues: 1, revues: [revue({ id: E1, type: 'a' })] })
    expect(appliquer(sans, effet('go')).ok).toBe(true)
  })
})

describe('revue intermédiaire : effets par issue (§ 2.4)', () => {
  it('confirmé : budget proposé écrit, cycle inchangé, périmètre ajouté aux lots couverts', () => {
    const i = initiativeRevues({
      validation: 'en_realisation', compteurRevues: 1,
      revues: [revue({ id: E1, type: 'intermediaire', motif: 'perimetre', perimetre: { portee: 'lots', lots: ['INI-009-L3' as never] }, budgetPropose: { ecart: { montant: 60_000 } } })],
    })
    const r = appliquerIssueRevue(i, E1, effet('confirme'), CONTEXTE)
    expect(r.ok && r.valeur.initiative).toMatchObject({ validation: 'en_realisation', coutTotalAlloue: 360_000, dureeTrimestres: 6 })
    expect(r.ok && r.valeur.initiative.revues[0]?.instantane?.perimetre).toEqual({ portee: 'lots', lots: ['INI-009-L3'] })
  })
  it('confirmé sur une initiative suspendue : remise en réalisation', () => {
    const r = appliquerIssueRevue(enCours({ montant: 10_000 }, 'suspendue'), E1, effet('confirme'), CONTEXTE)
    expect(r.ok && r.valeur.initiative.validation).toBe('en_realisation')
  })
  it('réduit : le montant accordé plus bas est écrit, reprise comprise', () => {
    const r = appliquerIssueRevue(enCours({ montant: 100_000 }, 'suspendue'), E1, effet('reduit', { montant: 70_000 }), CONTEXTE)
    expect(r.ok && r.valeur.initiative).toMatchObject({ validation: 'en_realisation', coutTotalAlloue: 370_000 })
    expect(r.ok && r.valeur.revue.instantane?.volet).toMatchObject({ decision: 'valide_en_partie', accorde: { ecart: { montant: 70_000 } } })
  })
  it('refusé : la demande est refusée, le projet continue (cycle, budget, durée inchangés)', () => {
    const r = appliquerIssueRevue(enCours({ montant: 100_000, dureeTrimestres: 2 }), E1, effet('refuse'), CONTEXTE)
    expect(r.ok && r.valeur.initiative).toMatchObject({ validation: 'en_realisation', coutTotalAlloue: 300_000, dureeTrimestres: 6 })
    expect(r.ok && r.valeur.revue.instantane?.volet).toMatchObject({ decision: 'refuse', apres: { montant: 300_000 } })
  })
  it('suspendu : état suspendue, budget de l\'issue écrit, campagne retirée, lots inchangés', () => {
    const i = enCours({ montant: null }, 'en_realisation', { campagneRetenue: 'EXE-2027-T2', lots: [{ id: 'INI-009-L1', titre: 'a', statut: 'en_cours' }] })
    const r = appliquerIssueRevue(i, E1, effet('suspendu', { montant: 250_000, dureeTrimestres: 4 }), CONTEXTE)
    expect(r.ok && r.valeur.initiative).toMatchObject({ validation: 'suspendue', coutTotalAlloue: 250_000, dureeTrimestres: 4, campagneRetenue: null })
    expect(r.ok && r.valeur.initiative.lots[0]?.statut).toBe('en_cours')
    expect(r.ok && r.valeur.revue.instantane?.volet).toMatchObject({ decision: 'suspendu', apres: { montant: 250_000, dureeTrimestres: 4 } })
  })
  it('arrêté : abandon, motif composé par le code (ID seulement), budget inchangé', () => {
    const r = appliquerIssueRevue(enCours({ montant: 100_000 }), E1, effet('arrete'), CONTEXTE)
    expect(r.ok && r.valeur.initiative).toMatchObject({ validation: 'abandonnee', statut: 'abandonnee', motifAbandon: 'Arrêtée en revue INI-009-E1', dateAbandon: '2027-02-02', statutAvantAbandon: 'en_instruction', coutTotalAlloue: 300_000 })
    expect(motifAbandonRevue(E1)).toBe('Arrêtée en revue INI-009-E1')
  })
})

describe('refus', () => {
  it('RG-AJU-01 : un budget sous 1 € refuse avec le détail du refus de la règle d\'ajustement', () => {
    const r = appliquerIssueRevue(enCours({ montant: -300_000 }), E1, effet('confirme'), CONTEXTE)
    expect(r).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'ajustement_impossible', detail: 'cout_nul' } })
  })
  it('durée hors bornes', () => {
    expect(appliquer(avantB({ dureeTrimestres: 40 }), effet('go'))).toMatchObject({ ok: false, erreur: { raison: 'ajustement_impossible', detail: 'duree_hors_bornes' } })
  })
  it('revue inconnue, déjà tranchée, issue hors type, intermédiaire hors réalisation', () => {
    expect(appliquerIssueRevue(avantB(), 'INI-009-E9' as RevueIniId, effet('go'), CONTEXTE)).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const tranchee = appliquer(avantB(), effet('go'))
    expect(tranchee.ok && appliquerIssueRevue(tranchee.valeur.initiative, E1, effet('go'), CONTEXTE)).toMatchObject({ ok: false, erreur: { raison: 'revue_tranchee' } })
    expect(appliquer(avantB(), effet('confirme'))).toMatchObject({ ok: false, erreur: { raison: 'issue_hors_type' } })
    expect(appliquerIssueRevue(enCours({ montant: 1 }, 'avant_projet'), E1, effet('confirme'), CONTEXTE)).toMatchObject({ ok: false, erreur: { raison: 'revue_intermediaire_hors_realisation' } })
  })
  it('un refus n\'écrit rien (l\'initiative fournie reste intacte)', () => {
    const i = enCours({ montant: -300_000 })
    appliquerIssueRevue(i, E1, effet('confirme'), CONTEXTE)
    expect(i.coutTotalAlloue).toBe(300_000)
    expect(i.revues[0]?.issue).toBeNull()
  })
})

describe('contrôles dès la préparation (RG-AJU-01) et cycle', () => {
  it('refusBudgetRevue : le refus de la règle d\'ajustement, jamais « aucun changement »', () => {
    const i = initiativeRevues()
    expect(refusBudgetRevue(i, CTX, 'INI-009-E1', 50_000)).toBeNull()
    expect(refusBudgetRevue(i, CTX, 'INI-009-E1', 0)).toBeNull()
    expect(refusBudgetRevue(i, CTX, 'INI-009-E1', null)).toBeNull()
    expect(refusBudgetRevue(i, null, 'INI-009-E1', -999_999)).toBeNull()
    expect(refusBudgetRevue(i, CTX, 'INI-009-E1', -300_000)).toMatchObject({ raison: 'ajustement_impossible', detail: 'cout_nul' })
  })
  it('syntheseCourante : le coût alloué (nul sans Budget) et la durée', () => {
    expect(syntheseCourante(initiativeRevues(), CTX)).toEqual({ montant: 300_000, dureeTrimestres: 6 })
    expect(syntheseCourante(initiativeRevues(), null)).toEqual({ montant: null, dureeTrimestres: 6 })
  })
  it('validationApresRevue', () => {
    expect(validationApresRevue('idee', 'a', 'go_partiel')).toBe('avant_projet')
    expect(validationApresRevue('avant_projet', 'b', 'go_partiel')).toBe('en_realisation')
    expect(validationApresRevue('en_realisation', 'intermediaire', 'suspendu')).toBe('suspendue')
    expect(validationApresRevue('suspendue', 'intermediaire', 'refuse')).toBe('suspendue')
    expect(validationApresRevue('livree', 'intermediaire', 'arrete')).toBe('livree')
  })
  it('instantane est exposé pour le dossier de porte', () => {
    const i = avantB()
    const r = i.revues[0]
    expect(r && instantane(i, i, r, effet('go'), CONTEXTE, syntheseCourante(i, CTX)).volet?.apres).toEqual({ montant: 340_000, dureeTrimestres: 7 })
  })
})

describe('re-tranchage d’une revue rouverte (UX-E35 § 2.4)', () => {
  const NOUVELLE = 'DEC-032' as DecisionId
  const rouverture = { decision: DEC, le: '2027-03-01' as DateIso, par: 'a.durand', motif: 'Fait nouveau sur le périmètre' }
  const tranchee = () => {
    const r = appliquer(avantB(), effet('go'))
    if (!r.ok) throw new Error('go refusé')
    return r.valeur.initiative
  }

  it('refuse de trancher une revue tranchée, sauf par la décision qui remplace celle qui l’a tranchée', () => {
    const i = tranchee()
    expect(appliquerIssueRevue(i, E1, effet('go'), CONTEXTE)).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'revue_tranchee' } })
    expect(appliquerIssueRevue(i, E1, { ...effet('go', { decision: NOUVELLE }), remplace: { ...rouverture, decision: 'DEC-099' as DecisionId } }, CONTEXTE)).toMatchObject({ ok: false, erreur: { raison: 'revue_tranchee' } })
    expect(appliquerIssueRevue(i, E1, { ...effet('go', { decision: NOUVELLE }), remplace: rouverture }, CONTEXTE).ok).toBe(true)
  })

  it('verse l’issue et l’instantané précédents dans les réouvertures, remplace l’issue, passe l’écart par la règle d’ajustement', () => {
    const i = tranchee()
    const avant = i.revues[0]
    const r = appliquerIssueRevue(i, E1, { ...effet('go_reserves', { decision: NOUVELLE, date: '2027-03-02' as DateIso, montant: 10_000 }), remplace: rouverture }, CONTEXTE)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.revue).toMatchObject({ issue: 'go_reserves', decision: NOUVELLE, trancheeLe: '2027-03-02' })
    expect(r.valeur.revue.reouvertures).toEqual([{ le: '2027-03-01', par: 'a.durand', motif: 'Fait nouveau sur le périmètre', ancienne: DEC, issue: 'go', instantane: avant?.instantane }])
    expect(r.valeur.revue.instantane).toMatchObject({ decision: NOUVELLE })
    // Q2 : la nouvelle décision remplace l'ancienne : budget d'avant la première décision + 10 k€, jamais cumulé avec l'écart remplacé.
    const base = avant?.instantane?.volet?.avant.montant ?? 0
    expect(r.valeur.initiative.coutTotalAlloue).toBe(base + 10_000)
    expect(r.valeur.revue.instantane?.volet?.avant.montant).toBe(base)
  })

  it('un refus de la règle d’ajustement bloque le re-tranchage', () => {
    const i = tranchee()
    const r = appliquerIssueRevue(i, E1, { ...effet('go', { decision: NOUVELLE, montant: -10_000_000 }), remplace: rouverture }, CONTEXTE)
    expect(r).toMatchObject({ ok: false, erreur: { raison: 'ajustement_impossible' } })
  })
})
