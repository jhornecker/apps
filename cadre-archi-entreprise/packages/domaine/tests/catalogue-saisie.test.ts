import { describe, expect, it } from 'vitest'
import {
  AMBIGUITES_SAISIE, CATALOGUE_SAISIE, champMassable, CHAMPS_GENERIQUES, CHAMPS_HORS_MASSE, champSaisie, champsRemplissables, CHAMPS_HORS_SOURCE, CHAMPS_VALEUR_QUALIFICATION, CHAMPS_CAPACITE, CHAMPS_MODIFIABLES, codeDepuisLibelle, COMMANDE_CREATION_PARAMETRE, COMMANDES_PREALABLES, COMMANDES_SAISIE, COMPLEMENTS_CREATION, ChampSaisie, CodeParametre,
  familleListe, ORDRE_COMMANDES, TYPES_SAISIE,
} from '../src/index.ts'

describe('catalogue des champs saisissables (UX-E13-L1, RG-MOD-01)', () => {
  it('chaque champ modifiable des types saisissables est au catalogue, avec la bonne commande', () => {
    for (const type of TYPES_SAISIE) {
      if (type === 'lot') continue
      const attendue = type === 'regle' ? 'modifierRegle' : type === 'application' ? 'mettreAJourApplication' : 'modifierObjet'
      for (const nom of CHAMPS_MODIFIABLES[type]) {
        // `valeur` de l'initiative passe par `noterValeur` ; `taille` (Capacité) cède son nom à la taille de la valeur (une clé, une commande).
        if (type === 'initiative' && (nom === 'valeur' || nom === 'taille')) continue
        expect(champSaisie(type, nom), `${type}.${nom}`).toMatchObject({ commande: attendue })
      }
    }
  })
  it('chaque champ a un genre valide ; un code a des valeurs ; un code paramétrable a un paramètre', () => {
    for (const type of TYPES_SAISIE) {
      expect(new Set(CATALOGUE_SAISIE[type].map((c) => c.champ)).size, `${type} : clés uniques`).toBe(CATALOGUE_SAISIE[type].length)
      for (const c of CATALOGUE_SAISIE[type]) {
        expect(ChampSaisie.safeParse(c).success, `${type}.${c.champ}`).toBe(true)
        if (c.genre === 'code') expect(c.valeurs?.length ?? 0, `${type}.${c.champ}`).toBeGreaterThan(0)
        else expect(c.valeurs, `${type}.${c.champ}`).toBeNull()
        expect(c.parametre !== null, `${type}.${c.champ}`).toBe(c.genre === 'code_parametre')
      }
    }
  })
  it('ORDRE_COMMANDES contient chaque commande une fois', () => {
    expect([...ORDRE_COMMANDES].sort()).toEqual([...COMMANDES_SAISIE].sort())
  })
  it('chaque commande du catalogue est servie par au moins un champ', () => {
    const utilisees = new Set(TYPES_SAISIE.flatMap((t) => CATALOGUE_SAISIE[t].map((c) => c.commande)))
    expect([...utilisees].sort()).toEqual([...COMMANDES_SAISIE].sort())
  })
  it('les champs de l\'extension Capacité (hors taille, voir plus haut) portent `capacite` ; le budget porte `budget`', () => {
    for (const nom of CHAMPS_CAPACITE.filter((n) => n !== 'taille')) expect(champSaisie('initiative', nom)?.extension).toBe('capacite')
    for (const nom of ['sousEnveloppes', 'run', 'statutBudget']) expect(champSaisie('initiative', nom)?.extension).toBe('budget')
    expect(champSaisie('initiative', 'demarrage')?.extension).toBeNull()
  })
  it('champs dédiés de l\'initiative et du lot', () => {
    expect(champSaisie('initiative', 'priorite')).toMatchObject({ commande: 'definirPriorite', genre: 'code', valeurs: ['p1', 'p2', 'p3'] })
    expect(champSaisie('initiative', 'valeur')).toBeUndefined()
    expect(champSaisie('initiative', 'portefeuille')).toMatchObject({ genre: 'code_parametre', parametre: 'portefeuilles' })
    expect(champSaisie('initiative', 'sousEnveloppes')?.ambiguites).toContain('ajout_ou_remplacement')
    expect(champSaisie('gap', 'priorite')).toMatchObject({ commande: 'modifierObjet', valeurs: ['basse', 'moyenne', 'haute'] })
    expect(champSaisie('lot', 'statut')).toMatchObject({ commande: 'changerStatutLot' })
    expect(champSaisie('lot', 'equipe')?.commande).toBe('modifierLot')
    expect(champSaisie('decision', 'statut')).toMatchObject({ commande: 'changerStatut', genre: 'statut', valeurs: null })
    expect(CATALOGUE_SAISIE.lot.some((c) => c.champ === 'statut' && c.genre === 'statut')).toBe(false)
  })
})

describe('valeurs sans correspondance (UX-E13-L2, F04)', () => {
  it('familleListe : portefeuille et origine paramétrables ; criticité et statut fixes ; titre nul', () => {
    expect(familleListe(champSaisie('initiative', 'portefeuille') as ChampSaisie)).toBe('parametrable')
    expect(familleListe(champSaisie('initiative', 'origine') as ChampSaisie)).toBe('parametrable')
    expect(familleListe(champSaisie('application', 'criticite') as ChampSaisie)).toBe('fixe')
    expect(familleListe(champSaisie('decision', 'statut') as ChampSaisie)).toBe('fixe')
    expect(familleListe(champSaisie('initiative', 'titre') as ChampSaisie)).toBeNull()
  })
  it('COMMANDE_CREATION_PARAMETRE : portefeuilles créables, origines sans commande ; les préalables sont des commandes', () => {
    expect(COMMANDE_CREATION_PARAMETRE).toEqual({ portefeuilles: 'creerPortefeuille', origines: null })
    expect(COMMANDES_PREALABLES).toContain('creerPortefeuille')
    for (const c of COMMANDES_PREALABLES) expect((COMMANDES_SAISIE as readonly string[]).includes(c)).toBe(false)
  })
  it('COMPLEMENTS_CREATION ne cite que des champs du catalogue de leur type, aucun de la liste blanche de création', () => {
    for (const [type, noms] of Object.entries(COMPLEMENTS_CREATION)) for (const n of noms ?? []) expect(champSaisie(type as 'initiative', n), `${type}.${n}`).toBeDefined()
    expect(COMPLEMENTS_CREATION.initiative).toEqual(['priorite', 'demarrage'])
  })
  it('codeDepuisLibelle : sans accents, mots joints, suffixe si pris, nul si aucun code valide', () => {
    const aucun = new Set<string>()
    expect(codeDepuisLibelle('Dépôts', aucun)).toBe('depots')
    expect(codeDepuisLibelle('Dépôts & crédits', aucun)).toBe('depots_credits')
    expect(codeDepuisLibelle('Digital', new Set(['digital']))).toBe('digital_2')
    expect(codeDepuisLibelle('Digital', new Set(['digital', 'digital_2']))).toBe('digital_3')
    expect(codeDepuisLibelle('2027', aucun)).toBeNull()
    expect(codeDepuisLibelle('& !', aucun)).toBeNull()
    const long = codeDepuisLibelle('a'.repeat(80), new Set(['a'.repeat(40)]))
    expect(long?.length).toBeLessThanOrEqual(40)
    expect(CodeParametre.safeParse(long).success).toBe(true)
  })
})

describe('champs remplissables depuis une source (UX-E13-L3, A2)', () => {
  const genres = ['texte_colle', 'document'] as const
  it('jamais le statut, la priorité ni le statut budget, pour aucun type ni aucun genre', () => {
    expect([...CHAMPS_HORS_SOURCE].sort()).toEqual(['priorite', 'statut', 'statutBudget'])
    for (const type of TYPES_SAISIE) for (const g of genres) for (const c of champsRemplissables(type, g)) expect(CHAMPS_HORS_SOURCE, `${type}.${c.champ}`).not.toContain(c.champ)
  })
  it('texte collé et document : tout le catalogue moins les champs hors source', () => {
    for (const type of TYPES_SAISIE) {
      const attendus = CATALOGUE_SAISIE[type].filter((c) => !CHAMPS_HORS_SOURCE.includes(c.champ)).map((c) => c.champ)
      for (const g of genres) expect(champsRemplissables(type, g).map((c) => c.champ)).toEqual(attendus)
    }
    expect(champsRemplissables('initiative', 'document').map((c) => c.champ)).toContain('demarrage')
  })
  it('la Qualification : exactement les champs de l\'onglet Valeur, tous au catalogue de l\'initiative', () => {
    expect(champsRemplissables('initiative', 'qualification').map((c) => c.champ).sort()).toEqual([...CHAMPS_VALEUR_QUALIFICATION].sort())
    for (const nom of CHAMPS_VALEUR_QUALIFICATION) expect(champSaisie('initiative', nom), nom).toBeDefined()
    for (const nom of CHAMPS_VALEUR_QUALIFICATION) expect(champSaisie('initiative', nom)?.commande).toBe('noterValeur')
    for (const nom of ['priorite', 'score', 'statut']) expect(CHAMPS_VALEUR_QUALIFICATION as readonly string[]).not.toContain(nom)
  })
  it('la Qualification n\'est une source que pour l\'initiative', () => {
    for (const type of TYPES_SAISIE.filter((t) => t !== 'initiative')) expect(champsRemplissables(type, 'qualification')).toEqual([])
  })
})

describe('masse par segment (UX-E13-L4)', () => {
  const champDe = (type: Parameters<typeof champSaisie>[0], nom: string) => {
    const c = champSaisie(type, nom)
    if (c === undefined) throw new Error(nom)
    return c
  }
  it('le titre n\'est jamais modifié en masse ; tout le reste du catalogue l\'est, au moins par valeur', () => {
    expect(CHAMPS_HORS_MASSE).toEqual(['titre'])
    for (const type of TYPES_SAISIE.filter((t) => t !== 'lot')) {
      for (const c of CATALOGUE_SAISIE[type]) {
        const genres = champMassable(c)
        if (c.champ === 'titre') expect(genres, `${type}.${c.champ}`).toEqual([])
        else expect(genres, `${type}.${c.champ}`).toContain('valeur')
      }
    }
  })
  it('sous-enveloppes : valeur et pourcentage ; run : valeur et pourcentage ; démarrage : valeur et décalage ; priorité : valeur seule', () => {
    expect(champMassable(champDe('initiative', 'sousEnveloppes'))).toEqual(['valeur', 'pourcentage'])
    expect(champMassable(champDe('initiative', 'run'))).toEqual(['valeur', 'pourcentage'])
    expect(champMassable(champDe('initiative', 'demarrage'))).toEqual(['valeur', 'decalage'])
    expect(champMassable(champDe('initiative', 'priorite'))).toEqual(['valeur'])
  })
  it('CHAMPS_GENERIQUES ne cite que des ambiguïtés connues, et jamais un champ du catalogue', () => {
    for (const [type, champs] of Object.entries(CHAMPS_GENERIQUES)) {
      for (const [nom, ambiguite] of Object.entries(champs)) {
        expect(AMBIGUITES_SAISIE).toContain(ambiguite)
        expect(CATALOGUE_SAISIE[type as keyof typeof CATALOGUE_SAISIE].some((c) => c.champ === nom), `${type}.${nom}`).toBe(false)
      }
    }
    expect(CHAMPS_GENERIQUES.initiative).toEqual({ budget: 'perimetre_budget' })
  })
})
