import { describe, expect, it } from 'vitest'
import {
  contradictionsOuvertes, disposer, dispositionDe, echangesEnQuestion, grapheDepuisMarkdown,
  GrapheEvaluation, schemasEvaluation,
  verdictEffectif,
} from '../src/index.ts'
import { EVALUATION } from './fixtures/exemples.ts'

// UX-E10-F06, F07 : données fictives de la maquette (APP-002, évaluation du 06/12/2026).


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
    expect(c1?.relations).toEqual([{ de: 'systeme_', vers: 'erp', libelle: 'Export', technologie: '', mode: 'batch' }])
    expect(schemasEvaluation(GrapheEvaluation.parse({ elements: [{ cle: 'a', type: 'acteur', nom: 'A' }] }), { id: 'APP-002', titre: 'P' }).c2).toBeNull()
    expect(schemasEvaluation(GrapheEvaluation.parse({}), { id: 'APP-002', titre: 'P' })).toEqual({ c1: null, c2: null })
  })

  it('mode d\'échange repris sur le flux, stack des applications liées en technologies, application portée par la disposition (UX-E22-F06)', () => {
    const app = { id: 'APP-002', titre: 'Portail distributeurs' }
    const stacks = { 'APP-002': ['Nuxt', 'Node'], 'APP-001': ['SAP', 'Oracle', 'x'.repeat(90)] }
    const { c1, c2 } = schemasEvaluation(EVALUATION.graphe as never, app, stacks)
    expect(c1?.elements.map((e) => e.technologies)).toEqual(['Nuxt · Node', '', `SAP · Oracle · ${'x'.repeat(90)}`.slice(0, 80)])
    expect(c1?.relations.map((r) => r.mode)).toEqual(EVALUATION.graphe.echanges.slice(0, 2).map((x) => x.mode))
    expect(c2?.relations.every((r) => r.mode !== null)).toBe(true)
    expect(schemasEvaluation(EVALUATION.graphe as never, app).c1?.elements.every((e) => e.technologies === '')).toBe(true)
    const d = c1 === null ? null : dispositionDe({ niveau: 'c1', ...c1 })
    expect(d?.noeuds.map((n) => [n.cle, n.application])).toEqual(expect.arrayContaining([['systeme', 'APP-002'], ['distributeur', null], ['erp', 'APP-001']]))
    expect(d?.noeuds.find((n) => n.cle === 'systeme')?.technologies).toBe('Nuxt · Node')
    expect(d?.liens.map((l) => l.mode)).toEqual(c1?.relations.map((r) => r.mode))
  })

  it('graphe rechargé d\'un .md : premier bloc json, validé', () => {
    const md = `# Graphe préparé ailleurs\n\n\`\`\`json\n${JSON.stringify(EVALUATION.graphe)}\n\`\`\`\n`
    expect(grapheDepuisMarkdown(md)?.elements).toHaveLength(3)
    expect(grapheDepuisMarkdown('# rien')).toBeNull()
    expect(grapheDepuisMarkdown('```json\n{ pas du json\n```')).toBeNull()
    expect(grapheDepuisMarkdown('```json\n{"elements":[{"cle":"A","type":"acteur","nom":"x"}]}\n```')).toBeNull()
  })
})
