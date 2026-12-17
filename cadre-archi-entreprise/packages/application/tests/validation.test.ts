import type { DecisionId, IniId, ObjetId } from '@cadre/domaine'
import { ParametragePortefeuilles, RevueIniId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  AssistantFactice, deciderAdr, lireGestesDecision, IdentiteMemoire, JournalIaMemoire, lireAlertesDecision, lireLotsInitiative, lireValidation, marquerInitiativeLivree,
  proposerComplexite, validerComplexite, type LecteurParametragePortefeuilles,
} from '../src/index.ts'
import { demanderAvisArchitectureRevue } from '../src/commandes/revues-attendus.ts'
import { preparerRevue } from '../src/commandes/revues-gestion.ts'
import { monde, objets, type Monde } from './outils.ts'
import { mondeRevues, SEANCE } from './revues-outils.ts'

const INI = 'INI-001' as IniId
const E1 = RevueIniId.parse('INI-001-E1')
const decideur = (m: Monde) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles('d.dsi', 'decideur') })
const lire = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok) throw new Error(`absent : ${id}`)
  return r.valeur as unknown as Record<string, unknown> & { statut: string; validation: string; complexiteProposee: unknown }
}
const parametrage = (brut: object): LecteurParametragePortefeuilles => ({ lire: async () => ({ parametrage: ParametragePortefeuilles.parse(brut), erreur: null, source: 'fichier' }) })

describe('lireGestesDecision : l\'écran de décision suit le seul rôle (la décision d\'une revue se rend par rendreDecisionRevue)', () => {
  const gestes = async (m: Monde, id: string, roles: readonly string[] = ['decideur']) => {
    const r = await lireGestesDecision({ ...m.deps, identite: IdentiteMemoire.avecRoles('d.dsi', ...(roles as ['decideur'])) })({ id: id as ObjetId })
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    return Object.fromEntries(r.valeur.issues.map((i) => [i.issue, i.geste]))
  }
  it('décideur : tout permis ; lecteur : refusé (rôle) ; introuvable', async () => {
    const m = monde(); await m.poser(objets.initiative(), objets.adr())
    expect((await gestes(m, 'ADR-001')).accepte).toEqual({ permis: true, raison: null })
    expect((await gestes(m, 'ADR-001', ['lecteur'])).accepte).toEqual({ permis: false, raison: 'role' })
    expect(await lireGestesDecision(decideur(m))({ id: 'DEC-099' as ObjetId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('avis d\'architecture d\'une revue : acceptation et alerte « avis sans effet »', () => {
  it('l\'avis accepté se rattache à la revue ; sans teneur, erreur avant toute écriture ; porté, aucune alerte, retiré, l\'alerte le dit', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b', seance: SEANCE })
    const demande = await demanderAvisArchitectureRevue(m.deps)({ revue: E1 })
    if (!demande.ok) throw new Error(JSON.stringify(demande.erreur))
    const id = demande.valeur.id
    expect(demande.valeur.liens.find((l) => l.type === 'avis_sur')).toMatchObject({ cible: INI, revue: E1, avis: null })
    expect(await deciderAdr(decideur(m))({ id, issue: 'accepte', motif: 'Revue du 3 décembre' })).toMatchObject({ ok: false, erreur: { detail: 'avis_requis' } })
    expect((await deciderAdr(decideur(m))({ id, issue: 'accepte', motif: 'Revue du 3 décembre', avis: 'avec_reserves' })).ok).toBe(true)
    const ini = (await lire(m, INI)) as unknown as { revues: { id: string; avisArchi: string | null; avis: string | null }[] }
    expect(ini.revues[0]).toMatchObject({ avisArchi: id, avis: 'avec_reserves' })
    expect(await lireAlertesDecision(m.deps)({ id: id as DecisionId })).toMatchObject({ valeur: { alertes: [] } })
    await m.poser(objets.initiative({ ...ini, revues: [{ ...ini.revues[0], avisArchi: null, avis: null }] }))
    expect(await lireAlertesDecision(m.deps)({ id: id as DecisionId })).toMatchObject({ valeur: { alertes: ['avis_sans_effet'] } })
  })
})

describe('complexité proposée par l\'assistant, validée par un humain (RG-TRV-04)', () => {
  const sortie = JSON.stringify({ complexite: 'complexe', justification: 'Trois intégrations.' })
  const avec = (assistant: AssistantFactice | undefined, roles: Parameters<typeof monde>[0] = ['architecte']) => {
    const m = monde(roles); const traces = new JournalIaMemoire()
    return { m, traces, deps: { ...m.deps, assistant, traces } }
  }
  it('la proposition est un brouillon (non prise en compte) ; la validation humaine la retient avec son auteur', async () => {
    const assistant = new AssistantFactice([sortie])
    const { m, deps, traces } = avec(assistant); await m.poser(objets.initiative())
    expect(await proposerComplexite(deps)({ id: INI })).toEqual({ ok: true, valeur: { propose: 'complexe', justification: 'Trois intégrations.', mode: 'propose' } })
    expect(await lire(m, INI)).toMatchObject({ complexite: null, complexiteProposee: 'complexe', complexiteValidePar: null })
    expect(traces.traces[0]).toMatchObject({ usage: 'complexite', statut: 'ok' })
    expect(assistant.demandes[0]?.donnees[0]?.contenu).toContain('Complexités possibles : simple, moyenne, complexe')
    expect(await validerComplexite(m.deps)({ id: INI, complexite: 'moyenne' })).toMatchObject({ ok: true, valeur: { complexite: 'moyenne', complexiteValidePar: 'a.durand', complexiteProposee: 'complexe' } })
  })
  it('sans assistant, indisponible ou quota : mode dégradé, rien d\'écrit ; sortie invalide ou hors liste : rejetée, rien d\'écrit', async () => {
    for (const assistant of [undefined, new AssistantFactice([], false), new AssistantFactice([{ code: 'assistant_indisponible' }]), new AssistantFactice([{ code: 'quota_atteint' }])]) {
      const { m, deps } = avec(assistant); await m.poser(objets.initiative())
      expect(await proposerComplexite(deps)({ id: INI })).toEqual({ ok: true, valeur: { propose: null, justification: null, mode: 'indisponible' } })
      expect((await lire(m, INI)).complexiteProposee).toBeNull()
    }
    for (const mauvaise of ['{}', JSON.stringify({ complexite: 'enorme', justification: 'x' }), 'pas du json']) {
      const { m, deps } = avec(new AssistantFactice([mauvaise])); await m.poser(objets.initiative())
      expect(await proposerComplexite(deps)({ id: INI })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
      expect((await lire(m, INI)).complexiteProposee).toBeNull()
    }
  })
  it('la liste de complexités est paramétrable ; seules les réponses de qualification validées sont transmises', async () => {
    const assistant = new AssistantFactice([JSON.stringify({ complexite: 'xl', justification: 'x' })])
    const m = monde(); const deps = { ...m.deps, assistant, portefeuilles: parametrage({ complexites: ['s', 'xl'] }) }
    await m.poser(objets.initiative({ qualification: { enjeu: { reponse: 'Valide', valide: true }, sponsor: { reponse: 'Brouillon IA', valide: false } } }))
    expect(await proposerComplexite(deps)({ id: INI })).toMatchObject({ ok: true, valeur: { propose: 'xl' } })
    const envoye = assistant.demandes[0]?.donnees.map((d) => d.contenu).join('\n') ?? ''
    expect(envoye).toContain('Complexités possibles : s, xl')
    expect(envoye).toContain('enjeu : Valide')
    expect(envoye).not.toContain('Brouillon IA')
  })
  it('valider : un code hors liste est accepté (rien ne bloque), un code mal formé refusé ; lecteur refusé', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await validerComplexite(m.deps)({ id: INI, complexite: 'extreme' })).toMatchObject({ ok: true, valeur: { complexite: 'extreme' } })
    expect(await validerComplexite(m.deps)({ id: INI, complexite: 'Extrême !' })).toMatchObject({ ok: false, erreur: { detail: 'complexite_invalide' } })
    const l = monde(['lecteur']); await l.poser(objets.initiative())
    expect(await validerComplexite(l.deps)({ id: INI, complexite: 'simple' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})


describe('marquerInitiativeLivree', () => {
  it('seule la réalisation peut être livrée', async () => {
    const m = monde(); await m.poser(objets.initiative({ validation: 'en_realisation' }))
    expect(await marquerInitiativeLivree(m.deps)({ id: INI })).toMatchObject({ ok: true, valeur: { validation: 'livree' } })
    const n = monde(); await n.poser(objets.initiative({ validation: 'avant_projet' }))
    expect(await marquerInitiativeLivree(n.deps)({ id: INI })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('lireValidation : parcours, revues, météo, alertes', () => {
  const REVUE_A = { id: 'INI-001-E1', type: 'a', creeLe: '2026-09-01', creePar: 'a.durand', seance: 'INS-01', issue: 'go', trancheeLe: '2026-09-15', decision: 'DEC-031' }
  const complet = (surcharge: object = {}) => objets.initiative({
    portefeuille: 'digital', origine: 'metier', validation: 'avant_projet', complexite: 'complexe', complexiteProposee: 'complexe', complexiteValidePar: 'a.durand',
    valeur: { valeurAttendue: 'Gain estimé' }, revues: [REVUE_A], compteurRevues: 1, ...surcharge,
  })
  it('le parcours, les revues, la phrase de situation et les alertes sont calculés', async () => {
    const m = monde(); await m.poser(complet(), objets.revue({ id: 'INS-01', date: '2027-06-10', typeInstance: 'comite_investissement', organe: null }))
    const r = await lireValidation(m.deps)({ id: INI })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const v = r.valeur
    expect(v.validation).toBe('avant_projet')
    expect(v.parcours.map((e) => `${e.code}:${e.etat}`)).toEqual(['idee:fait', 'porte_a:fait', 'avant_projet:courant', 'porte_b:a_venir', 'construction:a_venir', 'livree:a_venir'])
    expect(v.complexite).toEqual({ valeur: 'complexe', proposee: 'complexe', validePar: 'a.durand', choix: ['simple', 'moyenne', 'complexe'] })
    expect(v.revues.map((x) => `${x.id}:${x.type}:${x.etat}`)).toEqual(['INI-001-E1:a:franchie'])
    expect(v.situation).toMatchObject({ code: 'avant_projet', revueEnCours: null, nombreRevues: 1 })
    expect(v).not.toHaveProperty('portes')
    expect(v.alertes).toEqual([])
    expect(v.modifiable).toBe(true)
  })
  it('une revue B à venir : météo calculée par le serveur (échéance de la revue), alerte rouge sans avis', async () => {
    const m = await mondeRevues()
    await m.poser(complet({ revues: [REVUE_A, { id: 'INI-001-E2', type: 'b', creeLe: '2026-11-20', creePar: 'a.durand', seance: SEANCE }], compteurRevues: 2 }))
    const r = await lireValidation(m.deps)({ id: INI })
    expect(r.ok && r.valeur.alertes.map((a) => a.code)).toContain('porte_b_sans_avis')
    expect(r.ok && r.valeur.gouvernance).toMatchObject({ etape: 'avant_projet', meteo: 'orage', raison: 'alerte_rouge', prochaine: { porte: 'b', date: '2027-01-26' } })
    expect(r.ok && r.valeur.prochaineAction).toMatchObject({ code: 'proposer_decision', revue: 'INI-001-E2' })
  })
  it('séance proche et attendus incomplets : alerte orange « attendus incomplets » ; séance lointaine : aucune', async () => {
    const revue = (seance: string) => ({ revues: [{ id: 'INI-001-E1', type: 'b', creeLe: '2026-11-20', creePar: 'a.durand', seance, avisArchi: 'DEC-040', avis: 'favorable' }], compteurRevues: 1 })
    const proche = await mondeRevues(['architecte'], 'a.durand', revue('INS-01'))
    await proche.poser(objets.revue({ id: 'INS-01', typeInstance: 'comite_investissement', organe: null, date: '2026-12-20' }))
    const a = await lireValidation(proche.deps)({ id: INI })
    expect(a.ok && a.valeur.alertes.map((x) => x.code)).toContain('attendus_incomplets_proche')
    const loin = await mondeRevues(['architecte'], 'a.durand', revue('INS-02'))
    const b = await lireValidation(loin.deps)({ id: INI })
    expect(b.ok && b.valeur.alertes.map((x) => x.code)).not.toContain('attendus_incomplets_proche')
  })
  it('lecture ouverte à tout rôle ; lecteur non modifiable ; initiative inconnue : introuvable', async () => {
    const l = monde(['lecteur']); await l.poser(complet())
    expect(await lireValidation(l.deps)({ id: INI })).toMatchObject({ ok: true, valeur: { modifiable: false } })
    expect(await lireValidation(l.deps)({ id: 'INI-099' as IniId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('lot en cours hors des lots couverts : alerte orange « lot hors périmètre » ; initiative suspendue : « lot en cours suspendue »', async () => {
    const m = monde()
    await m.poser(objets.initiative({ validation: 'avant_projet', lots: [{ id: 'INI-001-L1', titre: 'L1', statut: 'en_cours' }], compteurLots: 1 }))
    const r = await lireValidation(m.deps)({ id: INI })
    expect(r.ok && r.valeur.alertes.map((x) => x.code)).toContain('lot_hors_perimetre')
    expect(r.ok && r.valeur.alertes.find((x) => x.code === 'lot_hors_perimetre')?.cible).toBe('INI-001-L1')
    expect(r.ok && r.valeur.decisionsLiees).toEqual([])
    const s = monde()
    await s.poser(objets.initiative({ validation: 'suspendue', lots: [{ id: 'INI-001-L1', titre: 'L1', statut: 'en_cours' }], compteurLots: 1 }))
    const v = await lireValidation(s.deps)({ id: INI })
    expect(v.ok && v.valeur.alertes.map((x) => x.code)).toContain('lot_en_cours_suspendue')
  })
  it('consolidation et onglet Validation concordent : porte B franchie, chiffrage non fermé', async () => {
    const m = monde()
    const b = { id: 'INI-001-E2', type: 'b', creeLe: '2026-10-01', creePar: 'a.durand', issue: 'go', trancheeLe: '2026-11-01', decision: 'DEC-032', avisArchi: 'DEC-033', avis: 'favorable' }
    await m.poser(objets.initiative({ validation: 'en_realisation', revues: [REVUE_A, b], compteurRevues: 2, lots: [{ id: 'INI-001-L1', titre: 'L1', statut: 'en_cours' }], compteurLots: 1 }))
    expect((await lireLotsInitiative(m.deps)({ id: INI })).ok).toBe(true)
    const v = await lireValidation(m.deps)({ id: INI })
    expect(v.ok && v.valeur.alertes).toEqual([{ code: 'chiffrage_non_ferme', niveau: 'orange' }])
  })
})
