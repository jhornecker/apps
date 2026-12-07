import type { DecisionId, IniId, ObjetId } from '@cadre/domaine'
import { ParametragePortefeuilles } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  AssistantFactice, definirPriorite, deciderAdr, enregistrerBrouillonPriorisation, flash, IdentiteMemoire, JournalIaMemoire, lireAlertesDecision, lirePriorisation, noterWsjf, proposerClassement,
  redigerPriorisation, validerBrouillonPriorisation, type LecteurParametragePortefeuilles,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const I = (n: number): IniId => `INI-${String(n).padStart(3, '0')}` as IniId
const decideur = (m: Monde) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles('d.dsi', 'decideur') })
const parametrage = (brut: object): LecteurParametragePortefeuilles => ({ lire: async () => ({ parametrage: ParametragePortefeuilles.parse(brut), erreur: null, source: 'fichier' }) })
const ini = (n: number, extra: object = {}) => objets.initiative({ id: I(n), titre: `Initiative ${String(n)}`, portefeuille: 'digital', statut: 'en_instruction', ...extra })
const lire = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok) throw new Error(`absent : ${id}`)
  return r.valeur as unknown as { priorite: string; rang: number | null; statut: string; liens: { type: string; [k: string]: unknown }[]; corps: string; generePar: string | null; trace: unknown[] }
}
/** Digital : INI-001 rang 1, INI-002 rang 2, INI-003 P1 non classée, INI-004 P2 ; finance : INI-009 rang 1. */
const monter = async (m: Monde) =>
  m.poser(ini(1, { priorite: 'p1', rang: 1 }), ini(2, { priorite: 'p1', rang: 2 }), ini(3, { priorite: 'p1' }), ini(4, { priorite: 'p2' }), ini(9, { priorite: 'p1', rang: 1, portefeuille: 'finance' }))
const seance = (m: Monde) => m.poser(objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, portefeuille: 'digital', date: '2026-12-10', titre: 'Comité Digital' }))

describe('definirPriorite et noterWsjf (F01)', () => {
  it('P2 et P3 se changent librement ; promouvoir en P1 ne donne aucun rang', async () => {
    const m = monde(); await m.poser(ini(1))
    expect(await definirPriorite(m.deps)({ id: I(1), priorite: 'p2' })).toMatchObject({ ok: true, valeur: { priorite: 'p2', rang: null } })
    expect(await definirPriorite(m.deps)({ id: I(1), priorite: 'p1' })).toMatchObject({ ok: true, valeur: { priorite: 'p1', rang: null } })
    expect((await lire(m, I(1))).rang).toBeNull()
  })
  it('une P1 qui porte un rang ne change de priorité que par une décision ; une P1 sans rang oui', async () => {
    const m = monde(); await monter(m)
    expect(await definirPriorite(m.deps)({ id: I(1), priorite: 'p2' })).toMatchObject({ ok: false, erreur: { detail: 'priorite_par_decision' } })
    expect((await lire(m, I(1))).priorite).toBe('p1')
    expect((await definirPriorite(m.deps)({ id: I(3), priorite: 'p3' })).ok).toBe(true)
    expect((await definirPriorite(m.deps)({ id: I(1), priorite: 'p1' })).ok).toBe(true)
  })
  it('valeur inconnue, initiative finale, porteur d\'une autre initiative : refus', async () => {
    const m = monde(); await m.poser(ini(1), ini(2, { statut: 'cloturee' }))
    expect(await definirPriorite(m.deps)({ id: I(1), priorite: 'p0' as never })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await definirPriorite(m.deps)({ id: I(2), priorite: 'p2' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const autre = monde(['porteur']); await autre.poser(ini(1, { porteur: 'x.autre', creePar: 'x.autre' }))
    expect(await definirPriorite(autre.deps)({ id: I(1), priorite: 'p2' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('notes du WSJF : échelles validées (1 à 5, taille 1, 2, 3, 5, 8), effacement par null', async () => {
    const m = monde(); await m.poser(ini(1))
    expect(await noterWsjf(m.deps)({ id: I(1), wsjf: { valeurMetier: 5, urgence: 3, reductionRisque: 2, taille: 3 } })).toMatchObject({ ok: true, valeur: { wsjf: { valeurMetier: 5, taille: 3 } } })
    expect(await noterWsjf(m.deps)({ id: I(1), wsjf: { valeurMetier: 8 } as never })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await noterWsjf(m.deps)({ id: I(1), wsjf: { taille: 4 } as never })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await noterWsjf(m.deps)({ id: I(1), wsjf: null })).toMatchObject({ ok: true, valeur: { wsjf: null } })
  })
})

describe('lirePriorisation (F01, F02) : écran d\'arbitrage', () => {
  it('liste les P1 par rang puis non classées, le plafond (alerte au-delà, sans blocage) et les chiffres calculés', async () => {
    const m = monde(); await monter(m)
    await m.poser(ini(1, { priorite: 'p1', rang: 1, wsjf: { valeurMetier: 5, urgence: 4, reductionRisque: 3, taille: 5 }, valeur: { nature: ['gain_financier'], valeurAttendue: '2 M€' } }))
    const deps = { ...m.deps, portefeuilles: parametrage({ plafondP1: 2 }) }
    const r = await lirePriorisation(deps)({ portefeuille: 'digital' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.classees.map((l) => [l.id, l.rang])).toEqual([[I(1), 1], [I(2), 2]])
    expect(r.valeur.nonClassees.map((l) => l.id)).toEqual([I(3)])
    expect(r.valeur.autres.map((l) => l.id)).toEqual([I(4)])
    expect(r.valeur.plafond).toEqual({ portefeuille: 'digital', plafond: 2, nombre: 3, depasse: true, excedent: 1 })
    expect(r.valeur.classees[0]?.wsjf).toMatchObject({ coutDuRetard: 12, score: 2.4 })
    expect(r.valeur.classees[0]?.valeur).toEqual({ nature: ['gain_financier'], valeurAttendue: '2 M€' })
    expect(r.valeur.ordreWsjf[0]).toBe(I(1))
    expect(r.valeur.assistantActif).toBe(false)
    expect(r.valeur.portefeuilles.find((p) => p.code === 'finance')).toMatchObject({ nombreP1: 1, depasse: false })
  })
  it('le plafond par défaut est de 10 ; un portefeuille peut avoir le sien', async () => {
    const m = monde(); await monter(m)
    expect(await lirePriorisation(m.deps)({ portefeuille: 'digital' })).toMatchObject({ ok: true, valeur: { plafond: { plafond: 10, depasse: false } } })
    const deps = { ...m.deps, portefeuilles: parametrage({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 1 }] }) }
    expect(await lirePriorisation(deps)({ portefeuille: 'digital' })).toMatchObject({ ok: true, valeur: { plafond: { plafond: 1, depasse: true, excedent: 2 } } })
  })
  it('compte dépendances reçues et émises, score d\'adhérence et décisions bloquantes ; alerte une initiative classée avant son prérequis', async () => {
    const m = monde()
    await m.poser(
      ini(1, { priorite: 'p1', rang: 1, liens: [{ type: 'depend_de', cible: I(2), nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null }] }),
      ini(2, { priorite: 'p1', rang: 2 }),
      objets.adr({ id: 'ADR-001', statut: 'soumise', liens: [{ type: 'decide_pour', cible: I(2), bloquant: true, requisAvant: null }] }),
    )
    const r = await lirePriorisation(m.deps)({ portefeuille: 'digital' })
    expect(r.ok && r.valeur.classees.map((l) => [l.id, l.dependances, l.decisionsBloquantes])).toEqual([[I(1), { recues: 0, emises: 1 }, 0], [I(2), { recues: 1, emises: 0 }, 1]])
    expect(r.ok && r.valeur.evaluation.alertes).toEqual([{ code: 'classee_avant_prerequis', id: I(1), avec: I(2) }])
    // Le classement de travail évalué sans rien écrire.
    const travail = await lirePriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(2), I(1)] })
    expect(travail.ok && travail.valeur.evaluation.alertes).toEqual([])
    expect(travail.ok && travail.valeur.evaluation.changements.map((c) => [c.id, c.nature])).toEqual([[I(2), 'monte'], [I(1), 'descend']])
    expect((await lire(m, I(1))).rang).toBe(1)
  })
  it('alerte un rang partagé ou porté par une non-P1 ; entrée invalide refusée', async () => {
    const m = monde(); await m.poser(ini(1, { priorite: 'p1', rang: 1 }), ini(2, { priorite: 'p1', rang: 1 }), ini(3, { priorite: 'p2', rang: 4 }))
    const r = await lirePriorisation(m.deps)({ portefeuille: 'digital' })
    expect(r.ok && r.valeur.classees.map((l) => l.alertes)).toEqual([['rang_en_double'], ['rang_en_double']])
    expect(r.ok && r.valeur.autres[0]?.alertes).toEqual(['rang_hors_p1'])
    expect(await lirePriorisation(m.deps)({ portefeuille: 'Pas un code' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('le Flash porte l\'alerte permanente de plafond, jamais un refus', async () => {
    const m = monde(); await monter(m)
    const r = await flash({ ...m.deps, portefeuilles: parametrage({ plafondP1: 2 }) })()
    expect(r.ok && r.valeur.plafondsP1).toEqual([{ portefeuille: 'digital', plafond: 2, nombre: 3, depasse: true, excedent: 1 }])
    expect((await flash(m.deps)()).ok && (await flash(m.deps)().then((x) => x.ok && x.valeur.plafondsP1))).toEqual([])
  })
})

describe('brouillon et décision de priorisation (F02, F03)', () => {
  it('enregistre un brouillon sans effet sur les rangs en vigueur (RG-PRI-03) ; le corps est posé par le code', async () => {
    const m = monde(); await monter(m)
    const r = await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(2), I(3), I(1)] })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'DEC-001', typeDecision: 'priorisation', statut: 'brouillon', portefeuille: 'digital', decideur: 'comite_portefeuille', generePar: null } })
    const d = await lire(m, 'DEC-001')
    expect(d.liens).toEqual([
      { type: 'priorise', cible: I(2), priorite: 'p1', rang: 1, prioriteAvant: 'p1', rangAvant: 2 },
      { type: 'priorise', cible: I(3), priorite: 'p1', rang: 2, prioriteAvant: 'p1', rangAvant: null },
      { type: 'priorise', cible: I(1), priorite: 'p1', rang: 3, prioriteAvant: 'p1', rangAvant: 1 },
    ])
    expect(d.corps).toContain('## Classement précédent (digital)')
    expect(d.corps).toContain('INI-002 · Initiative 2 : monte du rang 2 au rang 1')
    expect(d.corps).toContain('INI-003 · Initiative 3 : classée au rang 2')
    expect([(await lire(m, I(1))).rang, (await lire(m, I(2))).rang, (await lire(m, I(3))).rang]).toEqual([1, 2, null])
    // Le brouillon est repris par l'écran.
    const vue = await lirePriorisation(m.deps)({ portefeuille: 'digital' })
    expect(vue.ok && vue.valeur.brouillon).toMatchObject({ id: 'DEC-001', ordre: [I(2), I(3), I(1)] })
    expect(vue.ok && vue.valeur.evaluation.depuisBrouillon).toBe(true)
  })
  it('un nouvel enregistrement remplace le brouillon du portefeuille (un seul) ; un déclassement passe par la même décision', async () => {
    const m = monde(); await monter(m)
    await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(2), I(1)] })
    const r = await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(1)], declasses: [{ id: I(2), priorite: 'p2' }] })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'DEC-001' } })
    expect((await m.depot.lister('decision')).length).toBe(1)
    const d = await lire(m, 'DEC-001')
    expect(d.liens.filter((l) => l.type === 'priorise').map((l) => [l.cible, l.priorite, l.rang])).toEqual([[I(1), 'p1', 1], [I(2), 'p2', null]])
    expect(d.corps).toContain('INI-002 · Initiative 2 : déclassée de P1 (rang 2) en P2')
  })
  it('refuse un classement invalide : initiative inconnue, d\'un autre portefeuille, en double ; rôle ; rien n\'est écrit', async () => {
    const m = monde(); await monter(m)
    expect(await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(77)] })).toMatchObject({ ok: false, erreur: { detail: 'initiative_inconnue' } })
    expect(await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(9)] })).toMatchObject({ ok: false, erreur: { detail: 'portefeuille_different' } })
    expect(await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(1), I(1)] })).toMatchObject({ ok: false, erreur: { detail: 'initiative_en_double' } })
    expect(await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await m.depot.lister('decision')).toHaveLength(0)
    const p = monde(['porteur']); await monter(p)
    expect(await enregistrerBrouillonPriorisation(p.deps)({ portefeuille: 'digital', ordre: [I(1)] })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('valider soumet la décision à la prochaine séance du comité ; les rangs ne changent qu\'à l\'acceptation', async () => {
    const m = monde(); await monter(m); await seance(m)
    await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(3), I(2), I(1)], declasses: [] })
    const v = await validerBrouillonPriorisation(m.deps)({ id: 'DEC-001' })
    expect(v).toMatchObject({ ok: true, valeur: { statut: 'soumise', liens: expect.arrayContaining([expect.objectContaining({ type: 'inscrit_a', cible: 'INS-01' })]) } })
    expect([(await lire(m, I(1))).rang, (await lire(m, I(2))).rang, (await lire(m, I(3))).rang]).toEqual([1, 2, null])
    const a = await deciderAdr(decideur(m))({ id: 'DEC-001' as DecisionId, issue: 'accepte', motif: 'Classement validé en comité' })
    expect(a.ok).toBe(true)
    expect([(await lire(m, I(1))).rang, (await lire(m, I(2))).rang, (await lire(m, I(3))).rang]).toEqual([3, 2, 1])
    expect((await lire(m, I(4))).priorite).toBe('p2')
    const alertes = await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect(alertes.ok && alertes.valeur.alertes).not.toContain('priorisation_sans_effet')
  })
  it('sans séance prévue, la validation réussit et l\'alerte le dit (rien ne bloque)', async () => {
    const m = monde(); await monter(m)
    await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(1)] })
    expect(await validerBrouillonPriorisation(m.deps)({ id: 'DEC-001' })).toMatchObject({ ok: true, valeur: { statut: 'soumise' } })
    const a = await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect(a.ok && a.valeur.alertes).toContain('aucune_seance_prevue')
  })
  it('l\'acceptation d\'un déclassement P1 vers P2 efface le rang ; un refus ne change rien', async () => {
    const m = monde(); await monter(m)
    await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(1)], declasses: [{ id: I(2), priorite: 'p2' }] })
    await validerBrouillonPriorisation(m.deps)({ id: 'DEC-001' })
    expect((await deciderAdr(decideur(m))({ id: 'DEC-001' as DecisionId, issue: 'refuse', motif: 'Pas maintenant' })).ok).toBe(true)
    expect((await lire(m, I(2))).priorite).toBe('p1')
    const m2 = monde(); await monter(m2)
    await enregistrerBrouillonPriorisation(m2.deps)({ portefeuille: 'digital', ordre: [I(1)], declasses: [{ id: I(2), priorite: 'p2' }] })
    await validerBrouillonPriorisation(m2.deps)({ id: 'DEC-001' })
    await deciderAdr(decideur(m2))({ id: 'DEC-001' as DecisionId, issue: 'accepte', motif: 'Oui' })
    expect(await lire(m2, I(2))).toMatchObject({ priorite: 'p2', rang: null })
  })
  it('une cible disparue ou changée de portefeuille n\'empêche pas la décision : alerte priorisation_sans_effet', async () => {
    const m = monde(); await monter(m)
    await enregistrerBrouillonPriorisation(m.deps)({ portefeuille: 'digital', ordre: [I(2), I(1)] })
    await validerBrouillonPriorisation(m.deps)({ id: 'DEC-001' })
    await m.poser(ini(2, { priorite: 'p1', rang: 2, portefeuille: 'finance' }))
    expect((await deciderAdr(decideur(m))({ id: 'DEC-001' as DecisionId, issue: 'accepte', motif: 'Oui' })).ok).toBe(true)
    expect((await lire(m, I(1))).rang).toBe(2)
    const a = await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect(a.ok && a.valeur.alertes).toContain('priorisation_sans_effet')
  })
  it('valider un objet qui n\'est pas un brouillon de priorisation : refus', async () => {
    const m = monde(); await monter(m); await m.poser(objets.adr({ id: 'DEC-005' }))
    expect(await validerBrouillonPriorisation(m.deps)({ id: 'DEC-005' })).toMatchObject({ ok: false, erreur: { detail: 'type_attendu_priorisation' } })
    expect(await validerBrouillonPriorisation(m.deps)({ id: 'pas un id' })).toMatchObject({ ok: false, erreur: { detail: 'id_invalide' } })
  })
})

describe('IA : classement argumenté et argumentaire (brouillons)', () => {
  const sortie = (ids: string[]) => JSON.stringify({ classement: ids.map((id) => ({ id, argument: `Argument ${id}` })), synthese: 'Point de départ à valider.' })
  const avec = (assistant: AssistantFactice | undefined) => {
    const m = monde(); const traces = new JournalIaMemoire()
    return { m, traces, deps: { ...m.deps, assistant, traces } }
  }
  it('écrit le classement proposé en brouillon (generePar assistant), tracé, jamais soumis', async () => {
    const assistant = new AssistantFactice([sortie([I(3), I(1), I(2)])])
    const { m, deps, traces } = avec(assistant); await monter(m)
    const r = await proposerClassement(deps)({ portefeuille: 'digital' })
    expect(r).toMatchObject({ ok: true, valeur: { mode: 'propose', decision: { statut: 'brouillon', generePar: 'assistant' } } })
    const d = await lire(m, 'DEC-001')
    expect(d.liens.map((l) => [l.cible, l.rang])).toEqual([[I(3), 1], [I(1), 2], [I(2), 3]])
    expect(d.corps).toContain('## Argumentaire')
    expect(d.corps).toContain('INI-003 : Argument INI-003')
    expect(traces.traces[0]).toMatchObject({ usage: 'proposer_classement', statut: 'ok' })
    expect(assistant.demandes[0]?.donnees[0]?.contenu).toContain('INI-001 | Initiative 1')
    // Les rangs en vigueur ne bougent pas.
    expect((await lire(m, I(1))).rang).toBe(1)
  })
  it('rejette en entier une sortie qui cite une initiative inconnue, en double ou en oublie une ; rien n\'est écrit', async () => {
    for (const ids of [[I(1), I(2), I(77)], [I(1), I(1), I(2)], [I(1), I(2)]]) {
      const { m, deps } = avec(new AssistantFactice([sortie(ids)])); await monter(m)
      expect(await proposerClassement(deps)({ portefeuille: 'digital' })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
      expect(await m.depot.lister('decision')).toHaveLength(0)
    }
  })
  it('sans assistant ou en quota : mode dégradé, rien n\'est écrit', async () => {
    for (const assistant of [undefined, new AssistantFactice([{ code: 'quota_atteint' }])]) {
      const { m, deps } = avec(assistant); await monter(m)
      expect(await proposerClassement(deps)({ portefeuille: 'digital' })).toMatchObject({ ok: true, valeur: { decision: null, mode: 'indisponible' } })
      expect(await m.depot.lister('decision')).toHaveLength(0)
    }
  })
  it('rédige l\'argumentaire d\'un brouillon sans toucher au classement ; un classement modifié à la main l\'efface', async () => {
    const assistant = new AssistantFactice([JSON.stringify({ argumentaire: 'Le portail passe avant car il porte la valeur.' })])
    const { m, deps } = avec(assistant); await monter(m)
    await enregistrerBrouillonPriorisation(deps)({ portefeuille: 'digital', ordre: [I(2), I(1)] })
    const r = await redigerPriorisation(deps)({ id: 'DEC-001' })
    expect(r).toMatchObject({ ok: true, valeur: { mode: 'propose', decision: { generePar: 'assistant' } } })
    expect((await lire(m, 'DEC-001')).corps).toContain('Le portail passe avant car il porte la valeur.')
    await enregistrerBrouillonPriorisation(deps)({ portefeuille: 'digital', ordre: [I(2), I(1)] })
    expect(await lire(m, 'DEC-001')).toMatchObject({ generePar: 'assistant' })
    await enregistrerBrouillonPriorisation(deps)({ portefeuille: 'digital', ordre: [I(1), I(2)] })
    const d = await lire(m, 'DEC-001')
    expect(d.generePar).toBeNull()
    expect(d.corps).not.toContain('## Argumentaire')
  })
  it('sans assistant : mode dégradé pour l\'argumentaire ; une décision d\'un autre type est refusée', async () => {
    const { m, deps } = avec(undefined); await monter(m); await m.poser(objets.adr({ id: 'DEC-005' }))
    const brouillon = await enregistrerBrouillonPriorisation(deps)({ portefeuille: 'digital', ordre: [I(1)] })
    expect(await redigerPriorisation(deps)({ id: brouillon.ok ? brouillon.valeur.id : '' })).toMatchObject({ ok: true, valeur: { decision: null, mode: 'indisponible' } })
    expect(await redigerPriorisation(deps)({ id: 'DEC-005' })).toMatchObject({ ok: false, erreur: { detail: 'type_attendu_priorisation' } })
  })
})
