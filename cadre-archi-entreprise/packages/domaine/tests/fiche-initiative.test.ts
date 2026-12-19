import { describe, expect, it } from 'vitest'
import {
  avecCompletude, calculerCompletude, codesEnjeux, completudeInitiative, coutsInitiative, Enjeu, Initiative, reponsesDeduites, tailleDepuisCharge, TaillesJh, CHAMPS_INITIATIVE_REMPLACES,
} from '../src/index.ts'
import { INITIATIVE } from './fixtures/exemples.ts'

const initiative = (s: Record<string, unknown> = {}): Initiative => Initiative.parse({ ...INITIATIVE, liens: [], ...s })

describe('reponsesDeduites (RG-INI-060, Q4)', () => {
  const sans = { qualification: {} }
  it('le sponsor et la catégorie répondent aux questions encore vides', () => {
    expect(reponsesDeduites(initiative({ ...sans, sponsor: 'Direction commerciale' }))).toEqual({ sponsor: 'Direction commerciale', nature: 'nouveau_produit' })
  })
  it('sans sponsor : seule la nature est déduite', () => {
    expect(reponsesDeduites(initiative({ ...sans, sponsor: null }))).toEqual({ nature: 'nouveau_produit' })
  })
  it('une réponse donnée par l’utilisateur remplace la réponse déduite', () => {
    const i = initiative({ qualification: { sponsor: { reponse: 'DSI', valide: false } }, sponsor: 'Direction commerciale' })
    expect(reponsesDeduites(i)).toEqual({ nature: 'nouveau_produit' })
  })
  it('la complétude compte les réponses déduites non remplacées comme des réponses validées', () => {
    const vide = initiative({ ...sans, sponsor: 'Direction commerciale' })
    expect(calculerCompletude(vide.qualification)).toBe(0)
    expect(completudeInitiative(vide)).toBe(2)
    expect(avecCompletude(vide).completude).toBe(2)
    const remplacee = initiative({ qualification: { sponsor: { reponse: 'DSI', valide: true } }, sponsor: 'Direction commerciale' })
    expect(completudeInitiative(remplacee)).toBe(2) // sponsor validé + nature déduite
    const nonValidee = initiative({ qualification: { sponsor: { reponse: 'DSI', valide: false } }, sponsor: 'Direction commerciale' })
    expect(completudeInitiative(nonValidee)).toBe(1) // seule la nature est déduite
  })
})

describe('coutsInitiative (RG-INI-053)', () => {
  it('rien de saisi : non chiffrée', () => {
    expect(coutsInitiative(initiative())).toEqual({ chiffre: false, build: null, runAnnuel: null })
  })
  it('build = coût total demandé (sous-enveloppes + accompagnement), run annuel du budget', () => {
    const i = initiative({
      sousEnveloppes: [{ montant: 500_000, nature: 'capex', source: 'interne' }, { montant: 100_000, nature: 'capex', source: 'externe' }],
      run: { annuel: 90_000 },
    })
    expect(coutsInitiative(i)).toEqual({ chiffre: true, build: 600_000, runAnnuel: 90_000 })
    expect(coutsInitiative(i, 10).build).toBe(610_000)
  })
  it('un run seul suffit à chiffrer', () => {
    expect(coutsInitiative(initiative({ run: { annuel: -5000 } }))).toEqual({ chiffre: true, build: null, runAnnuel: -5000 })
  })
})

describe('tailleDepuisCharge (RG-INI-050)', () => {
  const tailles = TaillesJh.parse({})
  it('plus petite taille dont les jours-homme couvrent la charge', () => {
    expect(tailleDepuisCharge(20, tailles)).toBe('XS')
    expect(tailleDepuisCharge(21, tailles)).toBe('S')
    expect(tailleDepuisCharge(150, tailles)).toBe('M')
    expect(tailleDepuisCharge(1000, tailles)).toBe('XL')
  })
  it('au-delà de XL : XL ; sans charge : nulle', () => {
    expect(tailleDepuisCharge(5000, tailles)).toBe('XL')
    expect(tailleDepuisCharge(null, tailles)).toBeNull()
    expect(tailleDepuisCharge(0, tailles)).toBeNull()
  })
})

describe('codesEnjeux (RG-INI-063)', () => {
  const enjeu = (id: string, niveau: string, liens: unknown[] = [], etat = 'valide'): Enjeu =>
    Enjeu.parse({
      id, type: 'enjeu', titre: id, statut: etat === 'deprecie' ? 'deprecie' : 'valide', niveau, depreciation: etat === 'deprecie' ? { le: '2026-11-01', par: 'a', motif: 'x', avant: 'valide' } : null, origine: niveau === 'strategique' ? 'sdsi' : 'initiative', tags: [], liens,
      creeLe: '2026-11-01', creePar: 'a', modifieLe: '2026-11-01', modifiePar: 'a',
    })
  const parent = (id: string) => [{ type: 'repond_a', cible: id }]
  it('S1, S2 par identifiant ; O1.1, O1.2 sous leur stratégique ; non rattaché sans code', () => {
    const codes = codesEnjeux([
      enjeu('ENJ-20', 'strategique'), enjeu('ENJ-10', 'strategique'),
      enjeu('ENJ-31', 'operationnel', parent('ENJ-10')), enjeu('ENJ-30', 'operationnel', parent('ENJ-10')), enjeu('ENJ-32', 'operationnel', parent('ENJ-20')),
      enjeu('ENJ-33', 'operationnel'),
    ])
    expect(Object.fromEntries(codes)).toEqual({ 'ENJ-10': 'S1', 'ENJ-20': 'S2', 'ENJ-30': 'O1.1', 'ENJ-31': 'O1.2', 'ENJ-32': 'O2.1' })
  })
  it('un enjeu déprécié n’a pas de code et ne décale pas les autres (UX-E42)', () => {
    const codes = codesEnjeux([enjeu('ENJ-10', 'strategique', [], 'deprecie'), enjeu('ENJ-11', 'strategique')])
    expect(codes.get('ENJ-11')).toBe('S1')
    expect(codes.has('ENJ-10')).toBe(false)
  })
})

describe('champs retirés de la modification d’une initiative (F06, F07)', () => {
  it('nomme l’opération qui remplace chaque champ', () => {
    expect(CHAMPS_INITIATIVE_REMPLACES['dateSouhaitee']).toBe('definirCalendrier')
    expect(CHAMPS_INITIATIVE_REMPLACES['valeur.cout']).toBe('definirSousEnveloppes')
    expect(CHAMPS_INITIATIVE_REMPLACES['taille']).toBeNull()
  })
})
