import { describe, expect, it } from 'vitest'
import { COUPLES, erreursLiens, liensDeclarablesPar, liensEntrants, Lien, SCHEMA_PAR_TYPE, TYPES_LIEN, TYPES_OBJET, verifierLien, type TypeObjet } from '../src/index.ts'
import { ADR, EXEMPLES, GAP, INITIATIVE } from './fixtures/exemples.ts'

/** Oracle indépendant : le tableau « Types de liens » de docs/spec.md, restreint aux huit types du MVP. */
const SPEC: ReadonlyArray<readonly [TypeObjet, string, TypeObjet]> = [
  ['gap', 'sert', 'enjeu'],
  ['gap', 'porte_sur', 'application'],
  ['initiative', 'vise', 'gap'],
  ['initiative', 'touche', 'application'],
  ['initiative', 'evaluee_sur', 'regle'],
  ['adr', 'decide_pour', 'initiative'],
  ['adr', 'inscrit_a', 'revue'],
  ['adr', 'agit_sur', 'regle'],
  ['adr', 'modifie', 'application'],
  ['adr', 'accepte', 'nc'],
  ['adr', 'remplace', 'adr'],
  ['nc', 'viole', 'regle'],
  ['nc', 'concerne', 'initiative'],
  ['nc', 'concerne', 'application'],
  ['nc', 'remediee_par', 'gap'],
  ['revue', 'traite', 'initiative'],
]

const ID_PAR_TYPE: Record<TypeObjet, string> = {
  regle: 'REG-SAAS-02', enjeu: 'ENJ-02', gap: 'G-03', application: 'APP-030', initiative: 'INI-009', adr: 'ADR-034', revue: 'REV-2026-12', nc: 'NC-014',
}

/** Attributs minimaux valides de chaque type de lien. */
const ATTRIBUTS: Record<string, Record<string, unknown>> = {
  sert: {}, porte_sur: {}, vise: { niveau: 'reduit' }, touche: { nature: 'cree' }, evaluee_sur: { evaluation: 'ecart' },
  decide_pour: { bloquant: true }, inscrit_a: {}, agit_sur: { action: 'cree' }, modifie: { champ: 'time' },
  accepte: { dateRevue: '2027-06-01' }, remplace: {}, viole: {}, concerne: {}, remediee_par: {}, traite: { sujet: 'information' },
}

const lien = (type: string, cible: string): Lien => Lien.parse({ type, cible, ...ATTRIBUTS[type] })

describe('table des couples', () => {
  it('reprend exactement les 16 couples de la spec', () => {
    expect(COUPLES).toHaveLength(16)
    expect([...COUPLES].map((c) => c.join('|')).sort()).toEqual(SPEC.map((c) => c.join('|')).sort())
  })

  it('chaque type de lien du schéma figure dans la table', () => {
    for (const type of TYPES_LIEN) expect(COUPLES.some(([, l]) => l === type), type).toBe(true)
    expect(TYPES_LIEN).toHaveLength(15)
  })

  it('n’autorise que les couples de la spec : 8 sources × 15 liens × 8 cibles', () => {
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
    expect(autorises).toBe(16)
  })

  it('liste les liens qu’un type peut déclarer', () => {
    expect(liensDeclarablesPar('adr').map(([, l]) => l).sort()).toEqual(['accepte', 'agit_sur', 'decide_pour', 'inscrit_a', 'modifie', 'remplace'])
    expect(liensDeclarablesPar('regle')).toEqual([])
    expect(liensDeclarablesPar('enjeu')).toEqual([])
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
    const adr = SCHEMA_PAR_TYPE.adr.parse({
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
  const adr = SCHEMA_PAR_TYPE.adr.parse(ADR)

  it('se déduit des objets sources, jamais d’un second fichier', () => {
    const entrants = liensEntrants([gap, ini, adr], ini.id)
    expect(entrants.map((e) => `${e.source}:${e.lien.type}`)).toEqual(['ADR-034:decide_pour'])
    expect(entrants[0]?.sourceType).toBe('adr')
  })

  it('une cible sans lien entrant n’en a aucun', () => {
    expect(liensEntrants([gap, ini, adr], gap.id)).toEqual([{ source: 'INI-009', sourceType: 'initiative', lien: ini.liens[0] }])
    expect(liensEntrants([], gap.id)).toEqual([])
  })
})
