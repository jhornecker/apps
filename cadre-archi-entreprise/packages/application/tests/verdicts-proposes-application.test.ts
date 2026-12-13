import { describe, expect, it } from 'vitest'
import type { Application, ObjetId } from '@cadre/domaine'
import {
  AssistantFactice, ecarterVerdictProposeApplication, IdentiteMemoire, JournalIaMemoire, modifierGrapheApplication, noterAdequationTechnique, proposerVerdictsApplication,
  retenirVerdictsProposesApplication, validerGrapheApplication,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E19-F04 : verdicts proposés par l'assistant sur l'application. Données fictives ; l'horloge de test vaut le 29/11/2026.

const GRAPHE = {
  elements: [{ cle: 'front', type: 'conteneur', nom: 'Front' }, { cle: 'crm', type: 'systeme_externe', nom: 'CRM' }],
  echanges: [{ cle: 'e1', de: 'front', vers: 'crm', mode: 'batch', libelle: 'Export nocturne' }],
  contradictions: [],
}
const REGLES = [
  objets.regle({ id: 'REG-INT-01', famille: 'integration', niveau: 'principe', titre: 'Échanges par API' }),
  objets.regle({ id: 'REG-INT-02', famille: 'integration', niveau: 'standard_technique', titre: 'Pas de fichier plat' }),
  objets.regle({ id: 'REG-INT-03', famille: 'integration', niveau: 'standard_technique', titre: 'Journalisation' }),
]
const INITIATIVE = objets.initiative({
  id: 'INI-004', titre: 'Refonte du portail', statut: 'en_instruction', corps: 'Le portail n’a aucun test automatisé.',
  liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }],
})
const citation = { source: 'initiative_INI_004', repere: null, extrait: 'aucun test automatisé' }
const verdict = (x: object) => ({ regle: 'REG-INT-02', statut: 'ecart', gravite: 'moyenne', question: null, explication: 'Export par fichier.', preuve: null, appui: 'e1', ...x })

const preparer = async (reponses: string[], graphe = true) => {
  const m = monde(['architecte'])
  await m.poser(...REGLES, objets.application(), INITIATIVE)
  const assistant = new AssistantFactice(reponses)
  const traces = new JournalIaMemoire()
  const d = { ...m.deps, assistant, traces }
  if (graphe) {
    await modifierGrapheApplication(d)({ id: 'APP-001', graphe: GRAPHE })
    await validerGrapheApplication(d)({ id: 'APP-001' })
  }
  return { ...m, d, traces }
}
type Monde = Awaited<ReturnType<typeof preparer>>
const app = async (m: Monde): Promise<Application> => {
  const r = await m.depot.lire('APP-001' as ObjetId)
  if (!r.ok || r.valeur.type !== 'application') throw new Error('introuvable')
  return r.valeur
}

describe('verdicts proposés sur l\'application', () => {
  it('proposer : preuve invérifiable → à confirmer sans preuve ; appel tracé ; bloc stocké sur l\'application', async () => {
    const m = await preparer([JSON.stringify({ verdicts: [
      verdict({ preuve: { source: 'initiative_INI_004', repere: null, extrait: 'texte inventé' } }),
      verdict({ regle: 'REG-INT-01', statut: 'conforme', gravite: null, appui: null, explication: null, preuve: citation }),
    ] })])
    expect(await proposerVerdictsApplication(m.d)({ id: 'APP-001' })).toEqual({ ok: true, valeur: { degrade: false, propositions: 2, sansPreuve: 1 } })
    const a = await app(m)
    expect(a.conformite.propositionsVerdicts?.propositions.map((p) => `${p.regle}:${p.statut}:${String(p.gravite)}`)).toEqual(['REG-INT-02:a_confirmer:null', 'REG-INT-01:conforme:null'])
    expect(m.traces.traces.at(-1)).toMatchObject({ usage: 'evaluer_regles', objet: 'APP-001', statut: 'ok' })
    expect(a.conformite.verdicts).toEqual([])
  })

  it('retenir : écart mineur → moyennement conforme, moyen → non conforme ; « à confirmer » reste en attente ; dates de revue et avis intacts', async () => {
    const m = await preparer([JSON.stringify({ verdicts: [
      verdict({ regle: 'REG-INT-01', statut: 'conforme', gravite: null, appui: null }),
      verdict({ regle: 'REG-INT-02', gravite: 'mineure' }),
      verdict({ regle: 'REG-INT-03', gravite: 'majeure' }),
    ] })])
    await proposerVerdictsApplication(m.d)({ id: 'APP-001' })
    const avant = await app(m)
    const r = await retenirVerdictsProposesApplication(m.d)({ id: 'APP-001' })
    expect(r.ok && r.valeur.retenues).toEqual(['REG-INT-01', 'REG-INT-02', 'REG-INT-03'])
    const a = await app(m)
    expect(a.conformite.verdicts.map((v) => `${v.regle}:${v.niveau}:${v.provenance}`)).toEqual(['REG-INT-01:conforme:assistant', 'REG-INT-02:moyennement_conforme:assistant', 'REG-INT-03:non_conforme:assistant'])
    expect(a.conformite.propositionsVerdicts?.propositions.every((p) => p.etat === 'retenue')).toBe(true)
    expect(a.revueTechniqueLe).toBe(avant.revueTechniqueLe)
    expect(a.avisTechnique).toBe(avant.avisTechnique)
    expect(await retenirVerdictsProposesApplication(m.d)({ id: 'APP-001' })).toMatchObject({ ok: false, erreur: { detail: 'aucune_proposition' } })
  })

  it('retenir : saute une règle déjà jugée ; « à confirmer » n\'est jamais retenu ; écarter', async () => {
    const m = await preparer([JSON.stringify({ verdicts: [
      verdict({ regle: 'REG-INT-01', statut: 'conforme', gravite: null, appui: null }),
      verdict({ regle: 'REG-INT-02', statut: 'a_confirmer', gravite: null, question: 'Export toujours en fichier ?' }),
    ] })])
    await proposerVerdictsApplication(m.d)({ id: 'APP-001' })
    await noterAdequationTechnique(m.d)({ id: 'APP-001', avis: 'Avis posé.', verdicts: [{ regle: 'REG-INT-01', niveau: 'non_conforme' }] })
    const r = await retenirVerdictsProposesApplication(m.d)({ id: 'APP-001' })
    expect(r.ok && { retenues: r.valeur.retenues, ignorees: r.valeur.ignorees }).toEqual({ retenues: [], ignorees: ['REG-INT-01'] })
    const a = await app(m)
    expect(a.conformite.verdicts.map((v) => `${v.regle}:${v.niveau}:${v.provenance}`)).toEqual(['REG-INT-01:non_conforme:saisi'])
    expect((await ecarterVerdictProposeApplication(m.d)({ id: 'APP-001', regle: 'REG-INT-02' })).ok).toBe(true)
    expect((await app(m)).conformite.propositionsVerdicts?.propositions.find((p) => p.regle === 'REG-INT-02')?.etat).toBe('ecartee')
    expect(await ecarterVerdictProposeApplication(m.d)({ id: 'APP-001', regle: 'REG-INT-02' })).toMatchObject({ ok: false, erreur: { detail: 'aucune_proposition' } })
  })

  it('retenir après un changement du graphe : l\'appui disparu n\'est pas repris', async () => {
    const m = await preparer([JSON.stringify({ verdicts: [verdict({ gravite: 'majeure' })] })])
    await proposerVerdictsApplication(m.d)({ id: 'APP-001' })
    await modifierGrapheApplication(m.d)({ id: 'APP-001', graphe: { ...GRAPHE, echanges: [] } })
    expect((await app(m)).conformite.graphe.valideLe).toBeNull()
    expect((await retenirVerdictsProposesApplication(m.d)({ id: 'APP-001' })).ok).toBe(true)
    expect((await app(m)).conformite.verdicts.map((v) => `${v.regle}:${v.niveau}:${String(v.appui)}`)).toEqual(['REG-INT-02:non_conforme:null'])
  })

  it('proposer : règle inconnue ou appui hors graphe rejettent la sortie ; graphe non validé ; dégradé ; hors rôle', async () => {
    const m = await preparer([JSON.stringify({ verdicts: [verdict({ regle: 'REG-SEC-01' })] }), JSON.stringify({ verdicts: [verdict({ appui: 'inconnu' })] })])
    expect(await proposerVerdictsApplication(m.d)({ id: 'APP-001' })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
    expect(await proposerVerdictsApplication(m.d)({ id: 'APP-001' })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
    expect((await app(m)).conformite.propositionsVerdicts).toBeNull()
    expect(m.traces.traces.map((t) => t.statut)).toEqual(['sortie_invalide', 'sortie_invalide'])
    expect(await proposerVerdictsApplication({ ...m.d, assistant: new AssistantFactice([], false) })({ id: 'APP-001' })).toEqual({ ok: true, valeur: { degrade: true, propositions: 0, sansPreuve: 0 } })
    const brouillon = await preparer([], false)
    expect(await proposerVerdictsApplication(brouillon.d)({ id: 'APP-001' })).toMatchObject({ ok: false, erreur: { detail: 'graphe_non_valide' } })
    expect(await proposerVerdictsApplication({ ...m.d, identite: IdentiteMemoire.avecRoles('p.porteur', 'porteur') })({ id: 'APP-001' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
