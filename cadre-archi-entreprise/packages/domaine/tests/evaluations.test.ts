import { describe, expect, it } from 'vitest'
import {
  ciblesAvis, comptesParFamille, compteursEvaluation, contradictionsOuvertes, derniereEvaluationValidee, disposer, echangesEnQuestion, Evaluation, grapheDepuisMarkdown,
  GrapheEvaluation, NotationArchitecture, noteArchitecture, noteDesAvis, noteProposee, pointsATrancher, sansNotationVide, schemasEvaluation, signauxRevueArchitecture,
  verdictEffectif, type Verdict,
} from '../src/index.ts'
import { EVALUATION } from './fixtures/exemples.ts'

// UX-E10-F06, F07 : données fictives de la maquette (APP-002, évaluation du 06/12/2026).

const par = { par: 'a.durand', le: '2026-12-06' }
const NOTE_VIDE = { dette: null, stabilite: null, completude: null, satisfaction: null, contournements: null }
const verdict = (regle: string, statut: Verdict['statut'], extra: object = {}): object => ({
  regle, statut, ...(statut === 'ecart' ? { gravite: 'moyenne' } : {}), ...(statut === 'non_applicable' ? { raison: 'Sans objet' } : {}), ...par, ...extra,
})
const regles = (prefixe: string, n: number): string[] => Array.from({ length: n }, (_, i) => `REG-${prefixe}-${String(i + 1).padStart(2, '0')}`)

/** 8 conformes, 3 écarts, 5 indéterminées, 4 non applicables (maquette 04). */
const VERDICTS_MAQUETTE = [
  ...regles('CON', 8).map((r) => verdict(r, 'conforme')),
  ...regles('ECA', 3).map((r) => verdict(r, 'ecart')),
  ...regles('IND', 5).map((r) => verdict(r, 'a_confirmer')),
  ...regles('NAP', 4).map((r) => verdict(r, 'non_applicable')),
]
const evaluation = (surcharge: object = {}): Evaluation => Evaluation.parse({ ...EVALUATION, verdicts: VERDICTS_MAQUETTE, ...surcharge })
const validee = (surcharge: object = {}): Evaluation => evaluation({ statut: 'validee', valideeLe: '2026-12-06', valideePar: 'a.durand', ...surcharge })
const architecture = (surcharge: object = {}): NotationArchitecture => NotationArchitecture.parse(surcharge)

describe('note d\'architecture à trois niveaux (UX-E10-F06)', () => {
  it('niveau 1 seul : la note de l\'architecte', () => {
    const n = noteArchitecture(architecture({ noteArchitecte: { note: 3, ...par } }), null)
    expect(n).toMatchObject({ note: 3, niveau: 'architecte', familles: null, regles: null })
  })

  it('niveau 2 : (1 + 3 + 5) / 3 = 3, la note de l\'architecte reste visible', () => {
    const avis = [{ cible: 'integration', avis: 'ecart_majeur', ...par }, { cible: 'donnees', avis: 'ecarts_mineurs', ...par }, { cible: 'securite', avis: 'conforme', ...par }]
    const n = noteArchitecture(architecture({ noteArchitecte: { note: 4, ...par }, avisFamilles: avis }), null)
    expect(n).toMatchObject({ note: 3, niveau: 'familles', architecte: { note: 4 }, familles: { note: 3 } })
  })

  it('niveau 3 : 43 / 11 = 3,9 → 4, quel que soit le niveau 2 ; indéterminées et non applicables ignorées', () => {
    const avis = [{ cible: 'integration', avis: 'ecart_majeur', ...par }]
    const n = noteArchitecture(architecture({ avisFamilles: avis }), validee())
    expect(n).toMatchObject({ note: 4, niveau: 'regles', familles: { note: 1 }, regles: { note: 4, conformes: 8, ecarts: 3, comptees: 11, evaluation: 'EVA-001' } })
  })

  it('la plus fine compte même avec deux règles tranchées (N6-3)', () => {
    const n = noteArchitecture(architecture({ noteArchitecte: { note: 5, ...par } }), validee({ verdicts: [verdict('REG-A-01', 'ecart'), verdict('REG-A-02', 'ecart')] }))
    expect(n).toMatchObject({ note: 1, niveau: 'regles', regles: { comptees: 2 } })
  })

  it('une évaluation sans règle tranchée ne fait pas le niveau 3', () => {
    const n = noteArchitecture(architecture({ noteArchitecte: { note: 2, ...par } }), validee({ verdicts: [verdict('REG-A-01', 'a_confirmer')] }))
    expect(n).toMatchObject({ note: 2, niveau: 'architecte', regles: null })
  })

  it('aucune note : critère vide, ignoré dans la santé proposée', () => {
    const n = noteArchitecture(architecture(), null)
    expect(n).toEqual({ note: null, niveau: null, architecte: null, familles: null, regles: null })
    expect(noteProposee('sante', { criteres: NOTE_VIDE, finDeSupport: null, noteArchitecture: n.note }).note).toBeNull()
    expect(noteProposee('sante', { criteres: NOTE_VIDE, finDeSupport: null, noteArchitecture: 4 }).note).toBe(4)
  })

  it('arrondi demi vers le haut sur les avis', () => {
    expect(noteDesAvis([{ avis: 'conforme' }, { avis: 'ecarts_mineurs' }])).toBe(4)
    expect(noteDesAvis([{ avis: 'ecart_majeur' }, { avis: 'ecarts_mineurs' }])).toBe(2)
    expect(noteDesAvis([])).toBeNull()
  })

  it('un verdict appuyé sur un échange en question ne compte pas', () => {
    const graphe = { ...EVALUATION.graphe, contradictions: [{ cle: 'c1', sujet: 'Création', porteSur: 'e2', versions: [{ source: 'a' }, { source: 'b' }], issue: 'question', question: 'Direct ou par le bus ?' }] }
    const e = validee({ graphe, verdicts: [verdict('REG-A-01', 'ecart', { appui: 'e2' }), verdict('REG-A-02', 'conforme')] })
    expect(noteArchitecture(architecture(), e).regles).toMatchObject({ note: 5, comptees: 1 })
  })

  it('comptes par famille du niveau 3, calculés', () => {
    const e = evaluation({ verdicts: [verdict('REG-INT-01', 'ecart'), verdict('REG-INT-02', 'conforme'), verdict('REG-SEC-01', 'a_confirmer')] })
    const r = [{ id: 'REG-INT-01', famille: 'integration' }, { id: 'REG-INT-02', famille: 'integration' }, { id: 'REG-SEC-01', famille: 'securite' }] as const
    expect(comptesParFamille(e, r as never)).toEqual([
      { famille: 'integration', conformes: 1, ecarts: 1, aConfirmer: 0, nonApplicables: 0 },
      { famille: 'securite', conformes: 0, ecarts: 0, aConfirmer: 1, nonApplicables: 0 },
    ])
  })

  it('cibles proposées : familles du référentiel puis principes actifs (N6-2)', () => {
    const r = [{ id: 'REG-PRI-02', statut: 'active', niveau: 'principe' }, { id: 'REG-PRI-01', statut: 'active', niveau: 'principe' }, { id: 'REG-X-01', statut: 'active', niveau: 'standard_technique' }, { id: 'REG-PRI-03', statut: 'retiree', niveau: 'principe' }]
    expect(ciblesAvis(r as never)).toEqual(['donnees', 'integration', 'build', 'saas', 'code', 'securite', 'REG-PRI-01', 'REG-PRI-02'])
  })

  it('refuse une cible en double et une cible inconnue', () => {
    expect(NotationArchitecture.safeParse({ avisFamilles: [{ cible: 'code', avis: 'conforme', ...par }, { cible: 'code', avis: 'conforme', ...par }] }).success).toBe(false)
    expect(NotationArchitecture.safeParse({ avisFamilles: [{ cible: 'api', avis: 'conforme', ...par }] }).success).toBe(false)
  })
})

describe('évaluation d\'architecture datée (UX-E10-F07)', () => {
  it('schéma : clés uniques, échanges vers des éléments connus, application sur un système externe seulement', () => {
    const g = EVALUATION.graphe
    expect(GrapheEvaluation.safeParse(g).success).toBe(true)
    expect(GrapheEvaluation.safeParse({ ...g, elements: [...g.elements, { cle: 'api', type: 'acteur', nom: 'Doublon' }] }).success).toBe(false)
    expect(GrapheEvaluation.safeParse({ ...g, echanges: [{ cle: 'e9', de: 'api', vers: 'inconnu', mode: 'batch', libelle: 'x' }] }).success).toBe(false)
    expect(GrapheEvaluation.safeParse({ ...g, echanges: [{ cle: 'e9', de: 'api', vers: 'api', mode: 'batch', libelle: 'x' }] }).success).toBe(false)
    expect(GrapheEvaluation.safeParse({ ...g, elements: [{ cle: 'x', type: 'acteur', nom: 'X', application: 'APP-001' }] }).success).toBe(false)
  })

  it('schéma : issue de contradiction et verdict cohérents', () => {
    const c = { cle: 'c1', sujet: 'S', versions: [{ source: 'a' }, { source: 'b' }] }
    const avec = (x: object): boolean => GrapheEvaluation.safeParse({ contradictions: [{ ...c, ...x }] }).success
    expect(avec({})).toBe(true)
    expect(avec({ issue: 'retenue', retenue: 1 })).toBe(true)
    expect(avec({ issue: 'retenue', retenue: 2 })).toBe(false)
    expect(avec({ issue: 'question' })).toBe(false)
    expect(avec({ issue: 'ignoree', question: 'Q ?' })).toBe(false)
    expect(Evaluation.safeParse({ ...EVALUATION, verdicts: [{ regle: 'REG-A-01', statut: 'ecart', ...par }] }).success).toBe(false)
    expect(Evaluation.safeParse({ ...EVALUATION, verdicts: [{ regle: 'REG-A-01', statut: 'non_applicable', ...par }] }).success).toBe(false)
    expect(Evaluation.safeParse({ ...EVALUATION, verdicts: [verdict('REG-A-01', 'conforme'), verdict('REG-A-01', 'ecart')] }).success).toBe(false)
    expect(Evaluation.safeParse({ ...EVALUATION, grapheValideLe: null, grapheValidePar: null }).success).toBe(false)
    expect(Evaluation.safeParse({ ...EVALUATION, statut: 'validee' }).success).toBe(false)
  })

  it('contradictions ouvertes et échanges en question', () => {
    const versions = [{ source: 'a' }, { source: 'b' }]
    const g = GrapheEvaluation.parse({
      ...EVALUATION.graphe,
      contradictions: [{ cle: 'c1', sujet: 'S', porteSur: 'e2', versions }, { cle: 'c2', sujet: 'T', porteSur: 'e1', versions, issue: 'question', question: 'Q ?' }, { cle: 'c3', sujet: 'U', porteSur: 'api', versions, issue: 'question', question: 'Q ?' }],
    })
    expect(contradictionsOuvertes(g)).toEqual(['c1'])
    expect(echangesEnQuestion(g)).toEqual(['e1'])
    expect(verdictEffectif({ statut: 'conforme', appui: 'e1' }, ['e1'])).toBe('a_confirmer')
    expect(verdictEffectif({ statut: 'non_applicable', appui: 'e1' }, ['e1'])).toBe('non_applicable')
    expect(verdictEffectif({ statut: 'ecart', appui: 'e2' }, ['e1'])).toBe('ecart')
  })

  it('compteurs : règles actives et règles déjà évaluées, statuts effectifs', () => {
    const actives = [...regles('CON', 8), ...regles('NEV', 2)].map((id) => ({ id }))
    expect(compteursEvaluation(evaluation(), actives as never)).toEqual({ applicables: 18, conformes: 8, ecarts: 3, aConfirmer: 5, nonApplicables: 4, nonEvaluees: 2 })
  })

  it('C1 et C2 déterministes depuis le graphe', () => {
    const app = { id: 'APP-002', titre: 'Portail distributeurs' }
    const { c1, c2 } = schemasEvaluation(EVALUATION.graphe as never, app)
    expect(c1?.elements.map((e) => [e.cle, e.type, e.application])).toEqual([['systeme', 'systeme', 'APP-002'], ['distributeur', 'personne', null], ['erp', 'externe', 'APP-001']])
    expect(c1?.relations.map((r) => `${r.de}>${r.vers}:${r.libelle}`)).toEqual(['distributeur>systeme:Passe ses commandes', 'systeme>erp:Lire les tarifs'])
    expect(c2?.elements.map((e) => e.type)).toEqual(['personne', 'composant', 'externe'])
    expect(c2?.relations).toHaveLength(2)
    expect(schemasEvaluation(EVALUATION.graphe as never, app)).toEqual({ c1, c2 })
    expect(c1 === null ? null : disposer({ niveau: 'c1', ...c1 }).noeuds).toHaveLength(3)
  })

  it('C1 sans boucle ni doublon ; C2 sans conteneur et graphe vide : aucun aperçu', () => {
    const g = GrapheEvaluation.parse({
      elements: [{ cle: 'systeme', type: 'conteneur', nom: 'Front' }, { cle: 'api', type: 'conteneur', nom: 'API' }, { cle: 'erp', type: 'systeme_externe', nom: 'ERP' }],
      echanges: [{ cle: 'e1', de: 'systeme', vers: 'api', mode: 'api_synchrone', libelle: 'REST' }, { cle: 'e2', de: 'systeme', vers: 'erp', mode: 'batch', libelle: 'Export' }, { cle: 'e3', de: 'api', vers: 'erp', mode: 'batch', libelle: 'Export' }],
    })
    const { c1 } = schemasEvaluation(g, { id: 'APP-002', titre: 'Portail' })
    expect(c1?.elements[0]?.cle).toBe('systeme_')
    expect(c1?.relations).toEqual([{ de: 'systeme_', vers: 'erp', libelle: 'Export', technologie: '' }])
    expect(schemasEvaluation(GrapheEvaluation.parse({ elements: [{ cle: 'a', type: 'acteur', nom: 'A' }] }), { id: 'APP-002', titre: 'P' }).c2).toBeNull()
    expect(schemasEvaluation(GrapheEvaluation.parse({}), { id: 'APP-002', titre: 'P' })).toEqual({ c1: null, c2: null })
  })

  it('graphe rechargé d\'un .md : premier bloc json, validé', () => {
    const md = `# Graphe préparé ailleurs\n\n\`\`\`json\n${JSON.stringify(EVALUATION.graphe)}\n\`\`\`\n`
    expect(grapheDepuisMarkdown(md)?.elements).toHaveLength(3)
    expect(grapheDepuisMarkdown('# rien')).toBeNull()
    expect(grapheDepuisMarkdown('```json\n{ pas du json\n```')).toBeNull()
    expect(grapheDepuisMarkdown('```json\n{"elements":[{"cle":"A","type":"acteur","nom":"x"}]}\n```')).toBeNull()
  })

  it('dernière évaluation validée et signal revue_architecture', () => {
    const lien = [{ type: 'porte_sur', cible: 'APP-002' }]
    const evals = [
      { id: 'EVA-001', statut: 'validee', valideeLe: '2026-11-02', liens: lien },
      { id: 'EVA-003', statut: 'validee', valideeLe: '2026-12-06', liens: lien },
      { id: 'EVA-002', statut: 'validee', valideeLe: '2026-12-06', liens: lien },
      { id: 'EVA-004', statut: 'brouillon', valideeLe: null, liens: lien },
      { id: 'EVA-005', statut: 'validee', valideeLe: '2026-12-07', liens: [{ type: 'porte_sur', cible: 'APP-001' }] },
    ] as never[]
    expect((derniereEvaluationValidee(evals, 'APP-002') as { id: string } | null)?.id).toBe('EVA-003')
    expect(derniereEvaluationValidee(evals, 'APP-009')).toBeNull()
    // Départage par le numéro de l'ID, pas par le texte : EVA-1000 vient après EVA-999.
    const milliers = [{ id: 'EVA-1000', statut: 'validee', valideeLe: '2026-12-06', liens: lien }, { id: 'EVA-999', statut: 'validee', valideeLe: '2026-12-06', liens: lien }] as never[]
    expect((derniereEvaluationValidee(milliers, 'APP-002') as { id: string } | null)?.id).toBe('EVA-1000')
    expect((derniereEvaluationValidee([...milliers].reverse(), 'APP-002') as { id: string } | null)?.id).toBe('EVA-1000')
    expect(signauxRevueArchitecture('APP-002', evals).map((s) => s.ref)).toEqual(['EVA-001', 'EVA-003', 'EVA-002'])
    expect(signauxRevueArchitecture('APP-002', evals)[0]).toEqual({ motif: 'revue_architecture', ref: 'EVA-001', le: '2026-11-02' })
  })

  it('points à trancher : indéterminées (questions) et écarts', () => {
    const p = pointsATrancher(evaluation())
    expect(p.questions).toHaveLength(5)
    expect(p.ecarts).toHaveLength(3)
  })

  it('fichier : clés nulles omises, architecture vide omise', () => {
    const e = Evaluation.parse(EVALUATION)
    const entete = sansNotationVide({ ...e } as Record<string, unknown>)
    expect(entete).not.toHaveProperty('valideeLe')
    expect(entete['grapheValideLe']).toBe('2026-12-06')
    const [element] = (entete['graphe'] as { elements: Record<string, unknown>[] }).elements
    expect(element).toEqual({ cle: 'distributeur', type: 'acteur', nom: 'Distributeur', preuve: { source: 'architecture.pptx', repere: 'diapositive 2' }, confiance: 'haute' })
    expect((entete['verdicts'] as Record<string, unknown>[])[1]).toEqual({ regle: 'REG-SEC-01', statut: 'conforme', par: 'a.durand', le: '2026-12-06' })
    expect(Evaluation.parse(entete)).toEqual(e)
    expect(sansNotationVide({ type: 'application', architecture: { noteArchitecte: null, avisFamilles: [] } })).toEqual({ type: 'application' })
    expect(sansNotationVide({ type: 'application', architecture: { noteArchitecte: { note: 3, commentaire: null, ...par }, avisFamilles: [] } }))
      .toEqual({ type: 'application', architecture: { noteArchitecte: { note: 3, ...par }, avisFamilles: [] } })
  })
})
