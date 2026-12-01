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
]

const ID_PAR_TYPE: Record<TypeObjet, string> = {
  regle: 'REG-SAAS-02', enjeu: 'ENJ-02', capacite: 'CAP-05', gap: 'G-03', application: 'APP-030', initiative: 'INI-009', decision: 'ADR-034', instance: 'REV-2026-12', nc: 'NC-014', scenario: 'SCN-DIG-B',
}

/** Attributs minimaux valides de chaque type de lien. */
const ATTRIBUTS: Record<string, Record<string, unknown>> = {
  sert: { couverture: 'totale' }, porte_sur: {}, vise: { niveau: 'reduit' }, touche: { nature: 'cree' }, evaluee_sur: { evaluation: 'ecart' },
  decide_pour: { bloquant: true }, inscrit_a: {}, agit_sur: { action: 'cree' }, modifie: { champ: 'time' },
  accepte: { dateRevue: '2027-06-01' }, franchit: { porte: 'a' }, avis_sur: {}, elit: {}, remplace: {}, viole: {}, concerne: {}, remediee_par: {}, traite: { sujet: 'information' },
}

const lien = (type: string, cible: string): Lien => Lien.parse({ type, cible, ...ATTRIBUTS[type] })

describe('table des couples', () => {
  it('reprend exactement les 22 couples de la spec', () => {
    expect(COUPLES).toHaveLength(22)
    expect([...COUPLES].map((c) => c.join('|')).sort()).toEqual(SPEC.map((c) => c.join('|')).sort())
  })

  it('chaque type de lien du schéma figure dans la table', () => {
    for (const type of TYPES_LIEN) expect(COUPLES.some(([, l]) => l === type), type).toBe(true)
    expect(TYPES_LIEN).toHaveLength(18)
  })

  it('n’autorise que les couples de la spec : 10 sources × 18 liens × 10 cibles', () => {
    let autorises = 0
    for (const source of TYPES_OBJET) {
      for (const type of TYPES_LIEN) {
        for (const cible of TYPES_OBJET) {
          const attendu = SPEC.some(([s, l, c]) => s === source && l === type && c === cible)
          const verdict = verifierLien(source, lien(type, ID_PAR_TYPE[cible]))
          expect(verdict.ok, `${source} -${type}-> ${cible}`).toBe(attendu)
          if (!verdict.ok) {
            expect(verdict.erreur).toEqual({ code: 'lien_couple_interdit', source, lien: type, cible: ID_PAR_TYPE[cible] })
          } else {
            autorises += 1
          }
        }
      }
    }
    expect(autorises).toBe(22)
  })

  it('liste les liens qu’un type peut déclarer', () => {
    expect(liensDeclarablesPar('decision').map(([, l]) => l).sort()).toEqual(['accepte', 'agit_sur', 'avis_sur', 'decide_pour', 'elit', 'franchit', 'inscrit_a', 'modifie', 'remplace'])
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
