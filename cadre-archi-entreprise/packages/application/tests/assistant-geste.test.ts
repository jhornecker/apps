import type { DecisionId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AssistantFactice } from '../src/index.ts'
import { lireActionDecision, comprendreOptionDecision, proposerOptionsDecision, proposerSuitesDecision } from '../src/commandes/assistant-geste.ts'
import { monde, objets } from './outils.ts'

const ADR = 'ADR-001' as DecisionId
const liens = [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }, { type: 'decide_pour', cible: 'INI-002', bloquant: false, requisAvant: null }]
const options = [{ id: 'O1', titre: 'Option O1', recommandee: false, effet: null }]

const prepare = async (assistant: AssistantFactice) => {
  const m = monde(['decideur'], 'd.dsi')
  await m.poser(
    objets.adr({ statut: 'soumise', corps: 'x', liens, options, compteurOptions: 1, decideur: 'Marie Martin', arbitrage: { nature: 'dependance_non_tenue', ecartJours: 45, options: [] } }),
    objets.initiative({ demarrage: '2027-T1', dureeTrimestres: 2 }), objets.initiative({ id: 'INI-002', demarrage: '2027-T2', dureeTrimestres: 2 }),
  )
  return { ...m.deps, assistant }
}

describe('assistant du geste de décision (UX-E29)', () => {
  it('sans assistant : texte seul, options calculées par le code', async () => {
    const deps = await prepare(new AssistantFactice([], false))
    expect(await comprendreOptionDecision(deps)({ id: ADR, phrase: 'On décale de deux trimestres' })).toMatchObject({ ok: true, valeur: { effet: null, degrade: true, origine: 'personne' } })
    const o = await proposerOptionsDecision(deps)({ id: ADR })
    expect(o.ok && o.valeur.degrade).toBe(true)
    expect(o.ok && o.valeur.options.map((x) => x.effet.code)).toContain('assumer')
    expect(await proposerSuitesDecision(deps)({ id: ADR, option: 'O1' })).toMatchObject({ ok: true, valeur: { actions: [], degrade: true } })
  })
  it('l\'effet lu par le modèle n\'est gardé que s\'il vise une initiative liée', async () => {
    const bon = await prepare(new AssistantFactice([JSON.stringify({ effet: { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 2 }, accepte: 'Un retard' })]))
    expect(await comprendreOptionDecision(bon)({ id: ADR, phrase: 'Décaler INI-001 de deux trimestres' })).toMatchObject({ ok: true, valeur: { effet: { code: 'decaler', initiative: 'INI-001', trimestres: 2 }, origine: 'assistant', accepte: 'Un retard' } })
    const mauvais = await prepare(new AssistantFactice([JSON.stringify({ effet: { code: 'abandonner', initiative: 'INI-099', jours: null, trimestres: null }, accepte: '' })]))
    expect(await comprendreOptionDecision(mauvais)({ id: ADR, phrase: 'Abandonner INI-099' })).toMatchObject({ ok: true, valeur: { effet: null } })
  })
  it('une sortie invalide est rejetée ; le responsable hors décideur et séance est retiré', async () => {
    const invalide = await prepare(new AssistantFactice(['pas du json']))
    expect(await comprendreOptionDecision(invalide)({ id: ADR, phrase: 'x' })).toMatchObject({ ok: false })
    const suites = await prepare(new AssistantFactice([JSON.stringify({ actions: [{ libelle: 'Informer', responsable: 'Marie Martin', delaiJours: 7 }, { libelle: 'Chiffrer', responsable: 'Inconnu', delaiJours: null }] })]))
    const r = await proposerSuitesDecision(suites)({ id: ADR, option: 'O1' })
    expect(r.ok && r.valeur.actions).toEqual([{ libelle: 'Informer', responsable: 'Marie Martin', delaiJours: 7 }, { libelle: 'Chiffrer', responsable: null, delaiJours: null }])
  })
  it('les options de l\'assistant ne changent ni le nombre ni les effets calculés', async () => {
    const calc = await proposerOptionsDecision(await prepare(new AssistantFactice([], false)))({ id: ADR })
    const n = calc.ok ? calc.valeur.options.length : 0
    const deps = await prepare(new AssistantFactice([JSON.stringify({ options: [{ rang: 1, resume: 'Court', accepte: 'Rien' }, { rang: 20, resume: 'Fantôme', accepte: '' }] })]))
    const r = await proposerOptionsDecision(deps)({ id: ADR })
    expect(r.ok && r.valeur.options).toHaveLength(n)
    expect(r.ok && r.valeur.options[0]).toMatchObject({ resume: 'Court', origine: 'assistant' })
  })
  it('lit une phrase d\'action : qui et pour quand, sans assistant', async () => {
    const r = await lireActionDecision(await prepare(new AssistantFactice([], false)))({ id: ADR, phrase: 'Prévenir Marie avant le 15/01/2027' })
    expect(r).toMatchObject({ ok: true, valeur: { responsable: 'Marie Martin', echeance: '2027-01-15' } })
  })
})
