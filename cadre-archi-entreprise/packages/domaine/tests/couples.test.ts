import { describe, expect, it } from 'vitest'
import { COUPLES, erreursLiens, liensDeclarablesPar, liensEntrants, Lien, SCHEMA_PAR_TYPE, TYPES_LIEN, TYPES_OBJET, verifierLien, type TypeObjet } from '../src/index.ts'
import { ADR, EXEMPLES, GAP, INITIATIVE } from './fixtures/exemples.ts'

/** Oracle indépendant : le tableau « Types de liens » de docs/spec.md, restreint aux huit types du MVP. */
const SPEC: ReadonlyArray<readonly [TypeObjet, string, TypeObjet]> = [
  ['gap', 'sert', 'enjeu'],
  ['gap', 'porte_sur', 'capacite'],
  ['enjeu', 'vise', 'capacite'],
  ['application', 'sert', 'capacite'],
  ['gap', 'porte_sur', 'application'],
  ['initiative', 'vise', 'gap'],
  ['initiative', 'touche', 'application'],
  ['initiative', 'evaluee_sur', 'regle'],
  ['decision', 'decide_pour', 'initiative'],
  ['decision', 'inscrit_a', 'instance'],
  ['decision', 'agit_sur', 'regle'],
  ['decision', 'modifie', 'application'],
  ['decision', 'accepte', 'nc'],
  ['decision', 'remplace', 'decision'],
  ['nc', 'viole', 'regle'],
  ['nc', 'concerne', 'initiative'],
  ['nc', 'concerne', 'application'],
  ['nc', 'remediee_par', 'gap'],
  ['instance', 'traite', 'initiative'],
  // L4-E08 : une décision de planification propose d'élire un scénario (ADR projet).
  ['decision', 'elit', 'scenario'],
  // L4-E10 : une décision de porte et un avis d'architecture portent sur une initiative (ADR projet).
  ['decision', 'franchit', 'initiative'],
  ['decision', 'avis_sur', 'initiative'],
  // L4-E02 : dépendances et dérogations (ADR projet « dépendances »).
  ['initiative', 'depend_de', 'initiative'],
  ['initiative', 'depend_de', 'decision'],
  ['decision', 'deroge', 'initiative'],
  // L4-E03 : qualification d'une adhérence (ADR projet « adhérences »).
  ['initiative', 'adherence', 'initiative'],
  // L4-E05 : une décision de priorisation propose priorité et rang d'une initiative (ADR projet « priorisation »).
  ['decision', 'priorise', 'initiative'],
  // UX-E10-F04 : une application utilise des versions de technologies.
  ['application', 'utilise', 'technologie'],
  // UX-E10-F07 : l'évaluation porte sur une application ; l'ADR des points à trancher la cite.
  ['evaluation', 'porte_sur', 'application'],
  ['decision', 'cite', 'evaluation'],
]

const ID_PAR_TYPE: Record<TypeObjet, string> = {
  regle: 'REG-SAAS-02', enjeu: 'ENJ-02', capacite: 'CAP-05', gap: 'G-03', application: 'APP-030', initiative: 'INI-009', decision: 'ADR-034', instance: 'REV-2026-12', nc: 'NC-014', scenario: 'SCN-DIG-B', exercice: 'EXE-2027', technologie: 'TEC-001', evaluation: 'EVA-001',
}

/** Attributs minimaux valides de chaque type de lien. */
const ATTRIBUTS: Record<string, Record<string, unknown>> = {
  sert: { couverture: 'totale' }, porte_sur: {}, vise: { niveau: 'reduit' }, touche: { nature: 'cree' }, evaluee_sur: { evaluation: 'ecart' },
  decide_pour: { bloquant: true }, inscrit_a: {}, agit_sur: { action: 'cree' }, modifie: { champ: 'time' },
  accepte: { dateRevue: '2027-06-01' }, franchit: { porte: 'a' }, avis_sur: {}, depend_de: {}, deroge: {}, adherence: { qualification: 'voisinage', score: 4, qualifiePar: 'a.durand', date: '2026-12-02' }, elit: {}, priorise: { priorite: 'p1', rang: 1 }, remplace: {}, viole: {}, concerne: {}, remediee_par: {}, traite: { sujet: 'information' }, utilise: { versions: ['22'] }, cite: {},
}

/** `null` : le schéma refuse déjà la cible (un lot ou une décision pour `depend_de`, une initiative pour `deroge`), donc le lien est refusé. */
const lien = (type: string, cible: string): Lien | null => { const r = Lien.safeParse({ type, cible, ...ATTRIBUTS[type] }); return r.success ? r.data : null }

describe('table des couples', () => {
  it('reprend exactement les 30 couples de la spec', () => {
    expect(COUPLES).toHaveLength(30)
    expect([...COUPLES].map((c) => c.join('|')).sort()).toEqual(SPEC.map((c) => c.join('|')).sort())
  })

  it('chaque type de lien du schéma figure dans la table', () => {
    for (const type of TYPES_LIEN) expect(COUPLES.some(([, l]) => l === type), type).toBe(true)
    expect(TYPES_LIEN).toHaveLength(24)
  })

  it('n’autorise que les couples de la spec : 13 sources × 24 liens × 13 cibles', () => {
    let autorises = 0
    for (const source of TYPES_OBJET) {
      for (const type of TYPES_LIEN) {
        for (const cible of TYPES_OBJET) {
          const attendu = SPEC.some(([s, l, c]) => s === source && l === type && c === cible)
          const l = lien(type, ID_PAR_TYPE[cible])
          const verdict = l === null ? ({ ok: false } as const) : verifierLien(source, l)
          expect(verdict.ok, `${source} -${type}-> ${cible}`).toBe(attendu)
          if (verdict.ok) autorises += 1
          else if (l !== null && 'erreur' in verdict) {
            expect(verdict.erreur).toEqual({ code: 'lien_couple_interdit', source, lien: type, cible: ID_PAR_TYPE[cible] })
          }
        }
      }
    }
    expect(autorises).toBe(30)
  })

  it('liste les liens qu’un type peut déclarer', () => {
    expect(liensDeclarablesPar('decision').map(([, l]) => l).sort()).toEqual(['accepte', 'agit_sur', 'avis_sur', 'cite', 'decide_pour', 'deroge', 'elit', 'franchit', 'inscrit_a', 'modifie', 'priorise', 'remplace'])
    expect(liensDeclarablesPar('regle')).toEqual([])
    expect(liensDeclarablesPar('enjeu')).toEqual([['enjeu', 'vise', 'capacite']])
    expect(liensDeclarablesPar('capacite')).toEqual([])
  })
})

describe('liens d’un objet', () => {
  it('les exemples de la spec n’ont aucune violation de lien', () => {
    for (const type of TYPES_OBJET) {
      expect(erreursLiens(SCHEMA_PAR_TYPE[type].parse(EXEMPLES[type])), type).toEqual([])
    }
  })

  it('une règle ne peut déclarer aucun lien', () => {
    const regle = SCHEMA_PAR_TYPE.regle.parse({ ...EXEMPLES.regle, liens: [{ type: 'viole', cible: 'REG-SAAS-02' }] })
    expect(erreursLiens(regle)).toContainEqual({ code: 'lien_couple_interdit', source: 'regle', lien: 'viole', cible: 'REG-SAAS-02' })
  })

  it('refuse un lien dont le couple est interdit (initiative → enjeu)', () => {
    const ini = SCHEMA_PAR_TYPE.initiative.parse({ ...INITIATIVE, liens: [{ type: 'sert', cible: 'ENJ-02' }] })
    expect(erreursLiens(ini)).toEqual([{ code: 'lien_couple_interdit', source: 'initiative', lien: 'sert', cible: 'ENJ-02' }])
  })

  it('refuse un lien vers soi-même et un lien en double', () => {
    const adr = SCHEMA_PAR_TYPE.decision.parse({
      ...ADR,
      liens: [
        { type: 'remplace', cible: 'ADR-034' },
        { type: 'remplace', cible: 'ADR-001' },
        { type: 'remplace', cible: 'ADR-001' },
      ],
    })
    expect(erreursLiens(adr)).toEqual([
      { code: 'lien_vers_soi_meme', lien: 'remplace', cible: 'ADR-034' },
      { code: 'lien_en_double', lien: 'remplace', cible: 'ADR-001' },
    ])
  })

  it('autorise deux liens de même type vers des cibles différentes, et deux types vers la même cible', () => {
    const nc = SCHEMA_PAR_TYPE.nc.parse({
      ...EXEMPLES.nc,
      liens: [{ type: 'concerne', cible: 'INI-009' }, { type: 'concerne', cible: 'APP-007' }, { type: 'viole', cible: 'REG-SAAS-02' }],
    })
    expect(erreursLiens(nc)).toEqual([])
  })
})

describe('sens inverse (liens entrants)', () => {
  const gap = SCHEMA_PAR_TYPE.gap.parse(GAP)
  const ini = SCHEMA_PAR_TYPE.initiative.parse(INITIATIVE)
  const adr = SCHEMA_PAR_TYPE.decision.parse(ADR)

  it('se déduit des objets sources, jamais d’un second fichier', () => {
    const entrants = liensEntrants([gap, ini, adr], ini.id)
    expect(entrants.map((e) => `${e.source}:${e.lien.type}`)).toEqual(['ADR-034:decide_pour'])
    expect(entrants[0]?.sourceType).toBe('decision')
  })

  it('une cible sans lien entrant n’en a aucun', () => {
    expect(liensEntrants([gap, ini, adr], gap.id)).toEqual([{ source: 'INI-009', sourceType: 'initiative', lien: ini.liens[0] }])
    expect(liensEntrants([], gap.id)).toEqual([])
  })
})

describe('liens des capacités : attributs par couple', () => {
  const objet = (type: 'application' | 'enjeu' | 'gap' | 'initiative', liens: unknown[]) =>
    SCHEMA_PAR_TYPE[type].parse({ ...EXEMPLES[type], liens })

  it('application sert capacité : la couverture est requise', () => {
    expect(erreursLiens(objet('application', [{ type: 'sert', cible: 'CAP-05', couverture: 'partielle' }]))).toEqual([])
    expect(erreursLiens(objet('application', [{ type: 'sert', cible: 'CAP-05' }]))).toEqual([{ code: 'validation', chemin: 'lien.couverture', detail: 'requis' }])
  })

  it('gap sert enjeu : la couverture est interdite, son absence reste valide', () => {
    expect(erreursLiens(objet('gap', [{ type: 'sert', cible: 'ENJ-02' }]))).toEqual([])
    expect(erreursLiens(objet('gap', [{ type: 'sert', cible: 'ENJ-02', couverture: 'totale' }]))).toEqual([{ code: 'validation', chemin: 'lien.couverture', detail: 'interdit' }])
  })

  it('enjeu vise capacité : pas de niveau ; initiative vise gap : niveau requis', () => {
    expect(erreursLiens(objet('enjeu', [{ type: 'vise', cible: 'CAP-05' }]))).toEqual([])
    expect(erreursLiens(objet('enjeu', [{ type: 'vise', cible: 'CAP-05', niveau: 'reduit' }]))).toEqual([{ code: 'validation', chemin: 'lien.niveau', detail: 'interdit' }])
    expect(erreursLiens(objet('initiative', [{ type: 'vise', cible: 'G-03' }]))).toEqual([{ code: 'validation', chemin: 'lien.niveau', detail: 'requis' }])
  })

  it('gap porte sur une capacité ; une initiative ne vise pas une capacité', () => {
    expect(erreursLiens(objet('gap', [{ type: 'porte_sur', cible: 'CAP-05' }]))).toEqual([])
    expect(erreursLiens(objet('initiative', [{ type: 'vise', cible: 'CAP-05', niveau: 'reduit' }]))).toEqual([
      { code: 'lien_couple_interdit', source: 'initiative', lien: 'vise', cible: 'CAP-05' },
    ])
  })

  it('les liens d’avant les capacités se relisent à l’identique', () => {
    expect(Lien.parse({ type: 'vise', cible: 'G-03', niveau: 'reduit' })).toEqual({ type: 'vise', cible: 'G-03', niveau: 'reduit' })
    expect(Lien.parse({ type: 'sert', cible: 'ENJ-02' })).toEqual({ type: 'sert', cible: 'ENJ-02', couverture: null })
  })
})

describe('dépendances (L4-E02)', () => {
  const dependDe = (cible: string, surcharge: Record<string, unknown> = {}) => Lien.parse({ type: 'depend_de', cible, ...surcharge })
  it('une initiative dépend d\'une initiative, d\'un lot (compté comme son initiative) ou d\'une décision', () => {
    for (const cible of ['INI-041', 'INI-041-L2', 'DEC-004', 'ADR-004']) expect(verifierLien('initiative', dependDe(cible)).ok, cible).toBe(true)
  })
  it('seule une initiative déclare depend_de ; une décision déroge', () => {
    expect(verifierLien('gap', dependDe('INI-041')).ok).toBe(false)
    expect(verifierLien('decision', dependDe('INI-041')).ok).toBe(false)
    expect(verifierLien('decision', Lien.parse({ type: 'deroge', cible: 'INI-009-L1' })).ok).toBe(true)
    expect(verifierLien('initiative', Lien.parse({ type: 'deroge', cible: 'INI-009' })).ok).toBe(false)
  })
  it('refuse l\'auto-dépendance, y compris vers l\'un de ses lots, et exige le livrable', () => {
    const base = { id: 'INI-009' as never, type: 'initiative' as const }
    expect(erreursLiens({ ...base, liens: [dependDe('INI-009')] }).map((e) => e.code)).toContain('lien_vers_soi_meme')
    expect(erreursLiens({ ...base, liens: [dependDe('INI-009-L1')] }).map((e) => e.code)).toContain('lien_vers_soi_meme')
    expect(erreursLiens({ ...base, liens: [dependDe('INI-041', { nature: 'livrable' })] })).toEqual([{ code: 'validation', chemin: 'lien.livrableAttendu', detail: 'requis' }])
    expect(erreursLiens({ ...base, liens: [dependDe('INI-041', { nature: 'livrable', livrableAttendu: 'API' })] })).toEqual([])
  })
})

describe('lien adherence (L4-E03)', () => {
  const attrs = { qualification: 'conflit', signaux: ['meme_application'], score: 7, qualifiePar: 'a.durand', date: '2026-12-02' }
  it('se range dans l\'initiative de plus petit ID : l\'autre sens est refusé', () => {
    const bon = Lien.parse({ type: 'adherence', cible: 'INI-017', ...attrs })
    expect(erreursLiens({ id: 'INI-009' as never, type: 'initiative', liens: [bon] })).toEqual([])
    expect(erreursLiens({ id: 'INI-017' as never, type: 'initiative', liens: [Lien.parse({ type: 'adherence', cible: 'INI-009', ...attrs })] })).toEqual([{ code: 'validation', chemin: 'lien.cible', detail: 'adherence_sens_invalide' }])
    // L'ordre est numérique : INI-009 est avant INI-010.
    expect(erreursLiens({ id: 'INI-009' as never, type: 'initiative', liens: [Lien.parse({ type: 'adherence', cible: 'INI-010', ...attrs })] })).toEqual([])
  })
  it('refuse une cible qui n\'est pas une initiative, une qualification inconnue, un signal inconnu', () => {
    expect(Lien.safeParse({ type: 'adherence', cible: 'APP-001', ...attrs }).success).toBe(false)
    expect(Lien.safeParse({ type: 'adherence', cible: 'INI-017', ...attrs, qualification: 'amitie' }).success).toBe(false)
    expect(Lien.safeParse({ type: 'adherence', cible: 'INI-017', ...attrs, signaux: ['meme_couleur'] }).success).toBe(false)
  })
  it('prend aucun signal et aucune décision par défaut', () => {
    expect(Lien.parse({ type: 'adherence', cible: 'INI-017', qualification: 'voisinage', score: 0, qualifiePar: 'a.durand', date: '2026-12-02' })).toMatchObject({ signaux: [], decision: null })
  })
  it('un lien adherence ne vaut que pour initiative vers initiative', () => {
    expect(verifierLien('decision', Lien.parse({ type: 'adherence', cible: 'INI-017', ...attrs })).ok).toBe(false)
  })
})
