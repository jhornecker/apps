import { describe, expect, it } from 'vitest'
import {
  Application, avecPropositions, axeDuCritere, Evaluation, extraitPresent, propositionDejaEnPlace, PropositionsNotation, propositionsEnAttente, PropositionsVerdicts, sansNotationVide,
} from '../src/index.ts'

// UX-E10-F12, F13 (LLD docs/lld/UX-E10-F12.md) : données fictives de la maquette 06 (APP-002, transcription du 03/12/2026).
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const app = Application.parse({
  ...communs, id: 'APP-002', type: 'application', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute', titre: 'Portail distributeurs',
  criteres: { dette: { valeur: 'moyenne', provenance: 'saisi', par: 'a.durand', le: '2026-03-18' }, completude: { valeur: 'partielle', provenance: 'saisi', par: 'a.durand', le: '2026-03-18' } },
})
const citation = { source: 'transcription_REV-2026-12', repere: '00:21:40', extrait: 'aucun test dessus' }
const bloc = (propositions: unknown[]) => PropositionsNotation.parse({ demandeeLe: '2026-12-06', demandeePar: 'a.durand', modele: 'm', versionPrompt: '1', propositions })

describe('UX-E10-F12 : schéma des propositions', () => {
  it('valeur contrôlée par critère, critère unique, citation exigée', () => {
    expect(bloc([{ critere: 'dette', valeur: 'forte', motif: 'Pas de tests.', citations: [citation] }]).propositions[0]?.statut).toBe('propose')
    expect(() => bloc([{ critere: 'dette', valeur: 'bonne', motif: 'x', citations: [citation] }])).toThrow()
    expect(() => bloc([{ critere: 'architecture', valeur: 6, motif: 'x', citations: [citation] }])).toThrow()
    expect(() => bloc([{ critere: 'dette', valeur: 'forte', motif: 'x', citations: [] }])).toThrow()
    const deux = { critere: 'dette', valeur: 'forte', motif: 'x', citations: [citation] }
    expect(() => bloc([deux, deux])).toThrow()
  })

  it('axe du critère, attente, valeur déjà en place', () => {
    expect(axeDuCritere('architecture')).toBe('sante')
    expect(axeDuCritere('contournements')).toBe('adequation')
    const b = bloc([{ critere: 'dette', valeur: 'forte', motif: 'x', citations: [citation] }, { critere: 'completude', valeur: 'partielle', motif: 'x', citations: [citation], statut: 'ecartee' }])
    expect(propositionsEnAttente(b).map((p) => p.critere)).toEqual(['dette'])
    expect(propositionsEnAttente(null)).toEqual([])
    expect(propositionDejaEnPlace(app, { critere: 'completude', valeur: 'partielle' })).toBe(true)
    expect(propositionDejaEnPlace(app, { critere: 'dette', valeur: 'forte' })).toBe(false)
  })

  it('application en mémoire : provenance assistant, architecture au niveau 1, rien si inchangé', () => {
    const trace = { par: 'b.martin', le: '2026-12-06' }
    const a = avecPropositions(app, [{ critere: 'dette', valeur: 'forte', motif: 'm' }, { critere: 'architecture', valeur: 3, motif: 'Intégration directe.' }], trace)
    expect(a.criteres.dette).toEqual({ valeur: 'forte', provenance: 'assistant', par: 'b.martin', le: '2026-12-06' })
    expect(a.architecture.noteArchitecte).toMatchObject({ note: 3, commentaire: 'Intégration directe.', provenance: 'assistant' })
    expect(avecPropositions(app, [{ critere: 'completude', valeur: 'partielle', motif: 'm' }], trace)).toBe(app)
    expect(avecPropositions(app, [{ critere: 'stabilite', valeur: 'bonne', motif: 'm' }], trace, 'importe').criteres.stabilite?.provenance).toBe('importe')
  })

  it('extrait vérifié sans casse ni espaces, apostrophes unifiées', () => {
    expect(extraitPresent('Aucun  test dessus', "il n'y a aucun test dessus et")).toBe(true)
    expect(extraitPresent("n’y a", "il n'y a")).toBe(true)
    expect(extraitPresent('deux incidents', 'un incident')).toBe(false)
    expect(extraitPresent('  ', 'x')).toBe(false)
  })

  it('fichier : propositions omises tant que nulles, sans clés nulles sinon', () => {
    expect(sansNotationVide({ type: 'application', propositionsNotation: null, titre: 'x' })).toEqual({ type: 'application', titre: 'x' })
    const e = sansNotationVide({ type: 'application', propositionsNotation: { propositions: [{ critere: 'dette', citations: [{ source: 's', repere: null }] }] } })
    expect(e).toEqual({ type: 'application', propositionsNotation: { propositions: [{ critere: 'dette', citations: [{ source: 's' }] }] } })
  })
})

describe('UX-E10-F13 : verdicts proposés', () => {
  const v = (x: object) => PropositionsVerdicts.parse({ demandeeLe: '2026-12-06', demandeePar: 'a.durand', modele: 'm', versionPrompt: '1', propositions: [x] })
  it('écart avec gravité, question réservée à « à confirmer », règle unique', () => {
    expect(v({ regle: 'REG-EVT-02', statut: 'ecart', gravite: 'moyenne' }).propositions[0]?.etat).toBe('propose')
    expect(() => v({ regle: 'REG-EVT-02', statut: 'ecart' })).toThrow()
    expect(() => v({ regle: 'REG-EVT-02', statut: 'conforme', question: 'q ?' })).toThrow()
    expect(() => v({ regle: 'REG-EVT-02', statut: 'non_applicable' })).toThrow()
    expect(() => PropositionsVerdicts.parse({ demandeeLe: '2026-12-06', demandeePar: 'a', modele: 'm', versionPrompt: '1', propositions: [{ regle: 'REG-A-01', statut: 'conforme' }, { regle: 'REG-A-01', statut: 'conforme' }] })).toThrow()
  })
  it("l'évaluation porte le bloc, omis du fichier tant qu'il est nul", () => {
    const e = Evaluation.parse({ ...communs, id: 'EVA-001', type: 'evaluation', statut: 'brouillon', titre: 'É', liens: [{ type: 'porte_sur', cible: 'APP-002' }] })
    expect(e.propositionsVerdicts).toBeNull()
    expect(sansNotationVide({ ...e } as Record<string, unknown>)).not.toHaveProperty('propositionsVerdicts')
  })
})
