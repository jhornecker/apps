import { describe, expect, it } from 'vitest'
import {
  AdresseCellule, CelluleRef, Conversation, CODES_QUESTION_LECTURE, FichierChat, LigneCreation, LigneLue, MAX_FICHIERS_CHAT, MAX_RANGS_FICHIER_CHAT, ORDRE_TYPES_TABLEAU,
  PaquetLecture, PlageNonReprise, PlanTableau, Proposition, RAISONS_ANNULATION, RAISONS_ECART_CELLULE, RAISONS_NON_REPRISE, RaisonAnnulation, TypeTableau, ValeurEcartee, lireAdresse,
} from '../src/index.ts'

// UX-E13-L6, étape Contrat : adresses, plan, lignes prouvées, paquets, retrait d'un fichier (§ 22). Aucune valeur recopiée : des adresses et des codes.

const cellule = (surcharge: object = {}) => ({ feuille: 'Budget', colonne: 4, ligne: 12, ...surcharge })

describe('adresse de cellule', () => {
  it('lit une adresse courte, complète, ou avec un nom entre apostrophes (apostrophe doublée)', () => {
    expect(lireAdresse('D12', 'Budget')).toEqual({ feuille: 'Budget', colonne: 4, ligne: 12 })
    expect(lireAdresse('Cadrage!AA7', 'Budget')).toEqual({ feuille: 'Cadrage', colonne: 27, ligne: 7 })
    expect(lireAdresse("'Budget 2027'!D12", 'x')).toEqual({ feuille: 'Budget 2027', colonne: 4, ligne: 12 })
    expect(lireAdresse("'L''an 2'!B2", 'x')).toEqual({ feuille: "L'an 2", colonne: 2, ligne: 2 })
  })
  it('refuse une adresse mal formée, une ligne 0 ou une colonne au-delà de 150', () => {
    for (const a of ['', 'D0', 'd12', 'D', '12', 'D12:E14', 'A1B', '=A1', "'sans fin!D1", 'ZZ5']) expect(lireAdresse(a, 'F'), a).toBeNull()
    expect(AdresseCellule.safeParse('D12').success).toBe(true)
    expect(AdresseCellule.safeParse('D012').success).toBe(false)
    expect(lireAdresse('FA1', 'F')).toBeNull() // colonne 157, au-delà de 150
  })
  it('une cellule désignée a une feuille, une colonne de 1 à 150 et une ligne de 1', () => {
    expect(CelluleRef.safeParse(cellule()).success).toBe(true)
    expect(CelluleRef.safeParse(cellule({ colonne: 0 })).success).toBe(false)
    expect(CelluleRef.safeParse(cellule({ colonne: 151 })).success).toBe(false)
    expect(CelluleRef.safeParse(cellule({ ligne: 0 })).success).toBe(false)
    expect(CelluleRef.safeParse(cellule({ valeur: 'x' })).success).toBe(false)
  })
})

describe('plan, lignes prouvées, paquets', () => {
  const bloc = (surcharge: object = {}) => ({
    type: 'initiative', feuille: 'Budget', role: 'objets', entetes: [1], debut: 2, fin: 40,
    identite: { id: 1, titre: 2, parent: null }, colonnes: [3, 4], unites: [{ colonnes: [4], unite: 'milliers_euros', preuve: cellule({ ligne: 1 }) }], ...surcharge,
  })
  it('un plan vérifié range des rangs de colonnes et des types connus', () => {
    const plan = { feuilles: [{ nom: 'Budget', lignes: 40, ignoree: false }, { nom: 'Synthèse', lignes: 3, ignoree: true }], blocs: [bloc()] }
    expect(PlanTableau.safeParse(plan).success).toBe(true)
    expect(PlanTableau.safeParse({ ...plan, blocs: [bloc({ type: 'scenario' })] }).success).toBe(false)
    expect(PlanTableau.safeParse({ ...plan, blocs: [bloc({ role: 'autre' })] }).success).toBe(false)
    expect(PlanTableau.safeParse({ ...plan, blocs: [bloc({ extra: 1 })] }).success).toBe(false)
  })
  it('l\'ordre de traitement couvre chaque type du tableau, sans doublon', () => {
    expect([...ORDRE_TYPES_TABLEAU].sort()).toEqual([...TypeTableau.options].sort())
    expect(new Set(ORDRE_TYPES_TABLEAU).size).toBe(ORDRE_TYPES_TABLEAU.length)
    expect(ORDRE_TYPES_TABLEAU.indexOf('portefeuille')).toBeLessThan(ORDRE_TYPES_TABLEAU.indexOf('initiative'))
    expect(ORDRE_TYPES_TABLEAU.indexOf('initiative')).toBeLessThan(ORDRE_TYPES_TABLEAU.indexOf('lot'))
  })
  it('une ligne lue ne porte que des adresses, un extrait borné et aucune valeur recopiée', () => {
    const ligne = { type: 'initiative', parent: null, feuille: 'Budget', rang: 5, id: null, titre: { cellule: cellule({ colonne: 2, ligne: 5 }), extrait: null }, valeurs: [{ champ: 'coutBuild', cellules: [cellule({ ligne: 5 })], entete: cellule({ ligne: 1 }), extrait: null }], rattachees: [] }
    expect(LigneLue.safeParse(ligne).success).toBe(true)
    expect(LigneLue.safeParse({ ...ligne, valeur: 1200 }).success).toBe(false)
    expect(LigneLue.safeParse({ ...ligne, valeurs: [{ ...ligne.valeurs[0], cellules: [] }] }).success).toBe(false)
    expect(LigneLue.safeParse({ ...ligne, valeurs: [{ ...ligne.valeurs[0], cellules: Array.from({ length: 13 }, () => cellule()) }] }).success).toBe(false)
  })
  it('une plage non reprise ne s\'inverse pas ; les raisons sont des codes fermés', () => {
    const plage = { feuille: 'Budget', de: 3, a: 9, raison: 'total', selonAssistant: true }
    expect(PlageNonReprise.safeParse(plage).success).toBe(true)
    expect(PlageNonReprise.safeParse({ ...plage, de: 10 }).success).toBe(false)
    expect(PlageNonReprise.safeParse({ ...plage, raison: null }).success).toBe(true)
    expect(PlageNonReprise.safeParse({ ...plage, raison: 'parce que' }).success).toBe(false)
    expect(RAISONS_NON_REPRISE).toContain('dependance_non_creee')
    expect(ValeurEcartee.safeParse({ cellule: cellule(), champ: 'coutBuild', raison: 'brut_different' }).success).toBe(true)
    expect(ValeurEcartee.safeParse({ cellule: null, champ: null, raison: 'inventee' }).success).toBe(false)
    expect(RAISONS_ECART_CELLULE).toContain('calcul_non_permis')
  })
  it('un paquet a une plage ordonnée, un état connu et des jetons comptés', () => {
    const paquet = { n: 1, feuille: 'Budget', de: 2, a: 101, etat: 'lu', lignes: [], ecartees: [], nonReprises: [], jetonsEntree: 900, jetonsSortie: 400 }
    expect(PaquetLecture.safeParse(paquet).success).toBe(true)
    expect(PaquetLecture.safeParse({ ...paquet, de: 102 }).success).toBe(false)
    expect(PaquetLecture.safeParse({ ...paquet, etat: 'perdu' }).success).toBe(false)
    expect(PaquetLecture.safeParse({ ...paquet, n: 61 }).success).toBe(false)
    expect(CODES_QUESTION_LECTURE).toEqual(['lecture_partielle', 'sans_objet'])
  })
  it('une ligne à créer garde ses valeurs affichées, jamais le brut, et ne porte pas d\'ID tant qu\'elle n\'est pas appliquée', () => {
    const l = LigneCreation.parse({ type: 'application', feuille: 'Parc', rang: 4, titre: 'Portail partenaires', valeurs: [], cibles: [], alertes: [] })
    expect(l.cree).toBeNull()
    expect(l.bilan).toBeNull()
  })
})

describe('retirer un fichier de la conversation (§ 22)', () => {
  const fichier = (surcharge: object = {}) => ({ id: 'F1', nom: 'budget.xlsx', format: 'xlsx', taille: 1000, caracteres: 10, passages: [{ repere: 'Budget', texte: 'x' }], deposeLe: '2026-12-09T10:00:00.000Z', ...surcharge })
  const conv = (fichiers: object[]) => ({ id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 'Essai', creeLe: '2026-12-09T10:00:00.000Z', modifieLe: '2026-12-09T10:00:00.000Z', enCours: null, messages: [], fichiers })
  it('un fichier d\'avant se relit : actif, sans date de retrait', () => {
    expect(FichierChat.parse(fichier()).retireLe).toBeNull()
  })
  it('un fichier retiré garde son rang et son nom, jamais de contenu', () => {
    const retire = fichier({ retireLe: '2026-12-09T11:00:00.000Z', passages: [], caracteres: 0 })
    expect(Conversation.safeParse(conv([retire])).success).toBe(true)
    expect(Conversation.safeParse(conv([fichier({ retireLe: '2026-12-09T11:00:00.000Z' })])).success).toBe(false)
  })
  it('trois fichiers actifs au plus ; le rang d\'un fichier retiré ne se libère pas (9 rangs), jamais deux fois le même rang', () => {
    const retire = (n: number) => fichier({ id: `F${n}`, retireLe: '2026-12-09T11:00:00.000Z', passages: [], caracteres: 0 })
    const actif = (n: number) => fichier({ id: `F${n}` })
    expect(MAX_FICHIERS_CHAT).toBe(3)
    expect(Conversation.safeParse(conv([retire(1), retire(2), actif(3), actif(4), actif(5)])).success).toBe(true)
    expect(Conversation.safeParse(conv([actif(1), actif(2), actif(3), actif(4)])).success).toBe(false)
    expect(Conversation.safeParse(conv([actif(1), actif(1)])).success).toBe(false)
    expect(Conversation.safeParse(conv(Array.from({ length: MAX_RANGS_FICHIER_CHAT }, (_, i) => retire(i + 1)))).success).toBe(true)
    expect(Conversation.safeParse(conv(Array.from({ length: MAX_RANGS_FICHIER_CHAT + 1 }, (_, i) => retire(i + 1)))).success).toBe(false)
  })
  it('la raison d\'annulation est un code ; une proposition d\'avant se relit sans raison', () => {
    expect(RAISONS_ANNULATION).toEqual(['fichier_retire'])
    expect(RaisonAnnulation.safeParse('fichier_retire').success).toBe(true)
    expect(RaisonAnnulation.safeParse('parce que').success).toBe(false)
    expect(Proposition.shape.raisonAnnulation.parse(undefined)).toBeNull()
  })
})
