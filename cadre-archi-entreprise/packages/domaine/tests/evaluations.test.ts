import { describe, expect, it } from 'vitest'
import {
  ciblesAvis, contradictionsOuvertes, disposer, echangesEnQuestion, grapheDepuisMarkdown,
  GrapheEvaluation, NotationArchitecture, noteArchitecture, noteDesAvis, noteProposee, sansNotationVide, schemasEvaluation,
  verdictEffectif,
} from '../src/index.ts'
import { EVALUATION } from './fixtures/exemples.ts'

// UX-E10-F06, F07 : données fictives de la maquette (APP-002, évaluation du 06/12/2026).

const par = { par: 'a.durand', le: '2026-12-06' }
const NOTE_VIDE = { dette: null, stabilite: null, completude: null, satisfaction: null, contournements: null }
const architecture = (surcharge: object = {}): NotationArchitecture => NotationArchitecture.parse(surcharge)

describe('note d\'architecture à trois niveaux (UX-E10-F06)', () => {
  it('niveau 1 seul : la note de l\'architecte', () => {
    const n = noteArchitecture(architecture({ noteArchitecte: { note: 3, ...par } }))
    expect(n).toMatchObject({ note: 3, niveau: 'architecte', familles: null })
  })

  it('niveau 2 : (1 + 3 + 5) / 3 = 3, la note de l\'architecte reste visible', () => {
    const avis = [{ cible: 'integration', avis: 'ecart_majeur', ...par }, { cible: 'donnees', avis: 'ecarts_mineurs', ...par }, { cible: 'securite', avis: 'conforme', ...par }]
    const n = noteArchitecture(architecture({ noteArchitecte: { note: 4, ...par }, avisFamilles: avis }))
    expect(n).toMatchObject({ note: 3, niveau: 'familles', architecte: { note: 4 }, familles: { note: 3 } })
  })

  it('aucune note : critère vide, ignoré dans la santé proposée', () => {
    const n = noteArchitecture(architecture())
    expect(n).toEqual({ note: null, niveau: null, architecte: null, familles: null })
    expect(noteProposee('sante', { criteres: NOTE_VIDE, finDeSupport: null, noteArchitecture: n.note }).note).toBeNull()
    expect(noteProposee('sante', { criteres: NOTE_VIDE, finDeSupport: null, noteArchitecture: 4 }).note).toBe(4)
  })

  it('arrondi demi vers le haut sur les avis', () => {
    expect(noteDesAvis([{ avis: 'conforme' }, { avis: 'ecarts_mineurs' }])).toBe(4)
    expect(noteDesAvis([{ avis: 'ecart_majeur' }, { avis: 'ecarts_mineurs' }])).toBe(2)
    expect(noteDesAvis([])).toBeNull()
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

  it('fichier : architecture vide omise', () => {
    expect(sansNotationVide({ type: 'application', architecture: { noteArchitecte: null, avisFamilles: [] } })).toEqual({ type: 'application' })
    expect(sansNotationVide({ type: 'application', architecture: { noteArchitecte: { note: 3, commentaire: null, ...par }, avisFamilles: [] } }))
      .toEqual({ type: 'application', architecture: { noteArchitecte: { note: 3, ...par }, avisFamilles: [] } })
  })
})
