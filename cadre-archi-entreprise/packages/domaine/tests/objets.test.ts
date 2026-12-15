import { describe, expect, it } from 'vitest'
import { Initiative, Lien, Objet, PieceJointe, SCHEMA_PAR_TYPE, schemaJsonDuType, TYPES_OBJET, type TypeObjet } from '../src/index.ts'
import { EXEMPLES, INITIATIVE } from './fixtures/exemples.ts'

const sans = <T extends Record<string, unknown>>(objet: T, cle: string): Record<string, unknown> =>
  Object.fromEntries(Object.entries(objet).filter(([nom]) => nom !== cle))

describe('exemples de la spec', () => {
  it.each(TYPES_OBJET)('%s : l’exemple de la spec est valide', (type) => {
    const resultat = SCHEMA_PAR_TYPE[type].safeParse(EXEMPLES[type])
    expect(resultat.error?.issues ?? []).toEqual([])
    expect(Objet.safeParse(EXEMPLES[type]).success).toBe(true)
  })

  it('l’union Objet route chaque exemple vers son type', () => {
    for (const type of TYPES_OBJET) {
      expect(Objet.parse(EXEMPLES[type]).type).toBe(type)
    }
  })

  it('un objet validé se re-valide à l’identique (idempotence)', () => {
    for (const type of TYPES_OBJET) {
      const une = SCHEMA_PAR_TYPE[type].parse(EXEMPLES[type])
      expect(SCHEMA_PAR_TYPE[type].parse(une)).toEqual(une)
    }
  })
})

describe('exemples volontairement faux', () => {
  const cas: ReadonlyArray<readonly [string, TypeObjet, Record<string, unknown>]> = [
    ['statut hors liste', 'decision', { ...EXEMPLES.decision, statut: 'valide' }],
    ['ID d’un autre type', 'decision', { ...EXEMPLES.decision, id: 'INI-009' }],
    ['ID avec remontée de répertoire', 'initiative', { ...INITIATIVE, id: 'INI-009/../x' }],
    ['type qui ne correspond pas au schéma', 'gap', { ...EXEMPLES.gap, type: 'decision' }],
    ['champ inconnu (faute de frappe)', 'nc', { ...EXEMPLES.nc, graviter: 'majeure' }],
    ['énumération inconnue', 'regle', { ...EXEMPLES.regle, famille: 'finance' }],
    ['date inexistante', 'instance', { ...EXEMPLES.instance, date: '2026-02-30' }],
    ['date au format français', 'nc', { ...EXEMPLES.nc, echeance: '01/06/2027' }],
    ['objet Date au lieu d’une chaîne', 'nc', { ...EXEMPLES.nc, echeance: new Date('2027-06-01') }],
    ['note TIME hors de 1 à 5', 'application', { ...EXEMPLES.application, santeTechnique: 6 }],
    ['note TIME décimale', 'application', { ...EXEMPLES.application, adequationFonctionnelle: 3.5 }],
    ['complétude au-dessus de 10', 'initiative', { ...INITIATIVE, completude: 11 }],
    ['montant négatif', 'initiative', { ...INITIATIVE, valeur: { ...INITIATIVE.valeur, cout: { build: -1, runAnnuel: 0, devise: 'EUR' } } }],
    ['devise en minuscules', 'initiative', { ...INITIATIVE, valeur: { ...INITIATIVE.valeur, cout: { build: 1, runAnnuel: 0, devise: 'eur' } } }],
    ['trimestre souhaité impossible', 'initiative', { ...INITIATIVE, dateSouhaitee: '2027-T5' }],
    ['échéance saisie (retirée, la fin est calculée)', 'initiative', { ...INITIATIVE, echeance: '2027-T3' }],
    ['réponse de qualification de source inconnue', 'initiative', { ...INITIATIVE, qualification: { ...INITIATIVE.qualification, enjeu: { reponse: 'x', source: 'rumeur', valide: true } } }],
    ['question de qualification inconnue', 'initiative', { ...INITIATIVE, qualification: { ...INITIATIVE.qualification, budget: { reponse: 'x' } } }],
    ['titre vide', 'gap', { ...EXEMPLES.gap, titre: '   ' }],
    ['lien vers un ID invalide', 'gap', { ...EXEMPLES.gap, liens: [{ type: 'sert', cible: 'ENJ-2' }] }],
    ['maturité de capacité hors de 1 à 5', 'capacite', { ...EXEMPLES.capacite, maturiteCible: 6 }],
    ['niveau de capacité inconnu', 'capacite', { ...EXEMPLES.capacite, niveau: 'groupe' }],
    ['parent de capacité qui n’est pas une capacité', 'capacite', { ...EXEMPLES.capacite, parent: 'ENJ-02' }],
    ['couverture hors totale ou partielle', 'application', { ...EXEMPLES.application, liens: [{ type: 'sert', cible: 'CAP-05', couverture: 'moitie' }] }],
    ['lien avec attribut d’un autre lien', 'initiative', { ...INITIATIVE, liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit', bloquant: true }] }],
    ['lien de type inconnu', 'initiative', { ...INITIATIVE, liens: [{ type: 'aime', cible: 'G-03' }] }],
    ['IA sans trace : generePar autre que assistant', 'decision', { ...EXEMPLES.decision, generePar: 'gpt' }],
    ['version de règle à 0', 'regle', { ...EXEMPLES.regle, version: 0 }],
    ['durée de revue nulle', 'instance', { ...EXEMPLES.instance, dureeMin: 0 }],
    ['action de revue sans échéance', 'instance', { ...EXEMPLES.instance, actions: [{ libelle: 'x', responsable: 'y', statut: 'fait' }] }],
  ]

  it.each(cas)('rejette : %s', (_nom, type, objet) => {
    expect(SCHEMA_PAR_TYPE[type].safeParse(objet).success).toBe(false)
  })

  it.each(TYPES_OBJET.flatMap((type) => ['id', 'type', 'titre', 'statut', 'creeLe', 'creePar'].map((cle) => [type, cle] as const)))(
    '%s : « %s » est obligatoire',
    (type, cle) => {
      expect(SCHEMA_PAR_TYPE[type].safeParse(sans(EXEMPLES[type], cle)).success).toBe(false)
    },
  )
})

describe('valeurs par défaut', () => {
  it('une initiative minimale reçoit les défauts de la spec', () => {
    const minimale = Initiative.parse({
      id: 'INI-100',
      type: 'initiative',
      titre: 'Brouillon',
      statut: 'brouillon',
      categorie: 'tactique',
      creeLe: '2026-11-29',
      creePar: 'a.durand',
      modifieLe: '2026-11-29',
      modifiePar: 'a.durand',
    })
    expect(minimale.tags).toEqual([])
    expect(minimale.liens).toEqual([])
    expect(minimale.commentaires).toEqual([])
    expect(minimale.piecesJointes).toEqual([])
    expect(minimale.corps).toBe('')
    expect(minimale.classement).toBeNull()
    expect(minimale.completude).toBe(0)
    expect(minimale.qualification.dureeDeVie).toEqual({ reponse: null, valide: false, trace: null, citation: null })
    expect(Object.keys(minimale.qualification)).toHaveLength(10)
    expect(minimale.valeur).toEqual({ cout: null, nature: [], valeurAttendue: null, horizonMois: null })
  })

  it('un lien decide_pour reçoit requisAvant null par défaut', () => {
    const lien = Lien.parse({ type: 'decide_pour', cible: 'INI-009', bloquant: false })
    expect(lien).toMatchObject({ requisAvant: null })
  })

  it('un enjeu peut ne pas avoir d’indicateur', () => {
    const enjeu = SCHEMA_PAR_TYPE.enjeu.parse(sans(sans(sans(EXEMPLES.enjeu, 'indicateur'), 'porteur'), 'horizon'))
    expect(enjeu).toMatchObject({ indicateur: null, porteur: null, horizon: null })
  })
})

describe('attributs de lien', () => {
  it('requisAvant accepte une revue, « fin_instruction » ou une date', () => {
    for (const requisAvant of ['REV-2026-12', 'fin_instruction', '2026-12-31']) {
      expect(Lien.safeParse({ type: 'decide_pour', cible: 'INI-009', bloquant: true, requisAvant }).success).toBe(true)
    }
    for (const requisAvant of ['bientôt', 'REV-26', '2026-12-32']) {
      expect(Lien.safeParse({ type: 'decide_pour', cible: 'INI-009', bloquant: true, requisAvant }).success).toBe(false)
    }
  })

  it('issue d’inscription : quatre valeurs ou null', () => {
    for (const issue of ['accepte', 'refuse', 'reporte', 'complement_demande', null]) {
      expect(Lien.safeParse({ type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1, dureeMin: 20, issue }).success).toBe(true)
    }
    expect(Lien.safeParse({ type: 'inscrit_a', cible: 'REV-2026-12', issue: 'peut-etre' }).success).toBe(false)
  })
})

describe('pièces jointes', () => {
  const base = { nom: 'EDB.docx', ajoutePar: 'a.durand', date: '2026-11-20' }
  it('accepte un chemin sous documents/', () => {
    expect(PieceJointe.safeParse({ ...base, chemin: 'documents/INI-009/edb.docx' }).success).toBe(true)
  })
  it.each(['/etc/passwd', '../secret', 'documents/../../etc/passwd', 'documents//x', 'documents/./x', 'autre/x.docx', 'documents\\x', 'C:\\x', 'documents/'])(
    'refuse le chemin « %s »',
    (chemin) => {
      expect(PieceJointe.safeParse({ ...base, chemin }).success).toBe(false)
    },
  )
})

describe('schémas JSON', () => {
  it.each(TYPES_OBJET)('%s : schéma JSON dérivé de zod', (type) => {
    const json = schemaJsonDuType(type) as { type?: string; properties?: Record<string, unknown>; required?: string[] }
    expect(json.type).toBe('object')
    expect(Object.keys(json.properties ?? {})).toEqual(expect.arrayContaining(['id', 'type', 'titre', 'statut']))
    expect(json.required).toEqual(expect.arrayContaining(['id', 'titre', 'statut']))
  })

  it('porte les énumérations en codes neutres', () => {
    const json = JSON.stringify(schemaJsonDuType('decision'))
    expect(json).toContain('"soumise"')
    expect(json).toContain('"depreciee"')
  })
})
