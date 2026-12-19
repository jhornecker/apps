import { Conversation, type FichierChat } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { lireTableau } from '../src/chat/outils-tableau-lecture.ts'
import { CELLULES_LIRE_TABLEAU_MAX, grilleDeFeuilles, LECTURES_TABLEAU_MAX, lettres, lirePlage, rangColonne, repondre, synthetiser } from '../src/chat/tableau/lire-grille.ts'
import { LIMITES_CHAT } from '../src/chat/limites.ts'

// UX-E13-L6 : lecture LIBRE d'un tableau par l'assistant (forme quelconque, adresses Excel, totaux calculés par le code).

const T = '2026-12-18T10:00:00.000Z'
const utilisateur = (texte: string) => ({ role: 'utilisateur' as const, date: T, texte, fichiers: [], contexte: null })
const fichier = (surcharge: Partial<FichierChat> = {}): FichierChat => ({
  id: 'F1', nom: 'budget.docx', format: 'docx', taille: 1000, caracteres: 60, deposeLe: T, retireLe: null, passages: [{ repere: 'page 1', texte: 'rien' }], ...surcharge,
})
const conversation = (messages: object[] = [], fichiers: FichierChat[] = []) =>
  Conversation.parse({ id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 'x', creeLe: T, modifieLe: T, enCours: null, messages, fichiers })
const ctx = (c: Conversation) => ({ conversation: c, deps: {}, utilisateur: { id: 'a.durand' }, donneesLues: false }) as never
const executer = async (c: Conversation, entree: object) => {
  const r = await lireTableau.executer(ctx(c), entree)
  return { ...r, json: JSON.parse(r.contenu) as Record<string, unknown> }
}

// Un classeur libre : un titre, un bloc de pourcentages, puis une répartition par trimestre ; rien n'est en ligne 1 comme en-têtes.
const feuilleBudget = {
  nom: 'Budget',
  lignes: [
    ['Budget INI-001 Portail partenaires', null, null, null],
    [null, null, null, null],
    ['Charge transverse', 'Pilotage', 0.1, null],
    [null, 'Recette', 0.15, null],
    ['Trimestre', 'Montant (k€)', null, null],
    ['T1 2027', 120, null, null],
    ['T2 2027', '80', null, null],
    ['T3 2027', 'à confirmer', null, null],
  ],
}

describe('adresses Excel', () => {
  it('lettres et rangs de colonnes, plages', () => {
    expect([lettres(1), lettres(26), lettres(27), lettres(52)]).toEqual(['A', 'Z', 'AA', 'AZ'])
    expect(rangColonne('AA')).toBe(27)
    expect(lirePlage('B3:C4')).toEqual({ l1: 3, c1: 2, l2: 4, c2: 3 })
    expect(lirePlage('C4:B3')).toBeNull()
  })
})

describe('grille libre d\'un classeur', () => {
  it('sans plage : aperçu de la première feuille visible, chaque cellule non vide avec son adresse', () => {
    const g = grilleDeFeuilles([{ nom: 'Masquée', lignes: [['x']], masquee: true }, feuilleBudget] as never)
    expect(g.ok).toBe(true)
    if (!g.ok) return
    const r = repondre(g.valeur, { source: { genre: 'document', fichier: 'F1' } } as never)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.feuille).toBe('Budget')
    expect(r.valeur.feuilles).toEqual([{ nom: 'Budget', lignes: 8, colonnes: 4 }])
    const cellules = r.valeur.cellules as { r: number; c: Record<string, unknown> }[]
    expect(cellules[0]).toEqual({ r: 1, c: { A: 'Budget INI-001 Portail partenaires' } })
    expect(cellules.find((l) => l.r === 3)).toEqual({ r: 3, c: { A: 'Charge transverse', B: 'Pilotage', C: 0.1 } })
    expect(cellules.some((l) => l.r === 2)).toBe(false)
  })
  it('une plage transcrit la seule zone demandée ; une feuille inconnue est refusée', () => {
    const g = grilleDeFeuilles([feuilleBudget] as never, 'Budget')
    if (!g.ok) throw new Error('grille')
    const r = repondre(g.valeur, { source: { genre: 'document', fichier: 'F1' }, plage: 'A6:B7' } as never)
    expect(r.ok && r.valeur.cellules).toEqual([{ r: 6, c: { A: 'T1 2027', B: 120 } }, { r: 7, c: { A: 'T2 2027', B: '80' } }])
    const inconnue = grilleDeFeuilles([feuilleBudget] as never, 'Phasage')
    expect(!inconnue.ok && inconnue.erreur).toEqual({ code: 'plage_invalide', detail: 'feuille_inconnue' })
  })
  it('les lignes et colonnes masquées ne sont jamais rendues', () => {
    const g = grilleDeFeuilles([{ ...feuilleBudget, lignesMasquees: [6], colonnesMasquees: [3] }] as never)
    if (!g.ok) throw new Error('grille')
    const r = repondre(g.valeur, { source: { genre: 'document', fichier: 'F1' }, plage: 'A3:C7' } as never)
    expect(r.ok && r.valeur.cellules).toEqual([{ r: 3, c: { A: 'Charge transverse', B: 'Pilotage' } }, { r: 4, c: { B: 'Recette' } }, { r: 5, c: { A: 'Trimestre', B: 'Montant (k€)' } }, { r: 7, c: { A: 'T2 2027', B: '80' } }])
  })
})

describe('synthèse calculée par le code', () => {
  const g = grilleDeFeuilles([feuilleBudget] as never)
  if (!g.ok) throw new Error('grille')
  it('somme d\'une colonne sur une plage : les textes numériques comptent, les autres sont signalés à part', () => {
    expect(synthetiser(g.valeur, 'B', 'somme', 6, 8)).toMatchObject({ valeur: 200, cellulesNumeriques: 2, cellulesNonNumeriques: 1 })
    expect(synthetiser(g.valeur, 'C', 'somme', 3, 4).valeur).toBe(0.25)
    expect(synthetiser(g.valeur, 'B', 'max', 6, 8).valeur).toBe(120)
    expect(synthetiser(g.valeur, 'D', 'min').valeur).toBeNull()
  })
  it('une synthèse seule ne transcrit rien, et une grande plage est permise pour elle', () => {
    const r = repondre(g.valeur, { source: { genre: 'document', fichier: 'F1' }, plage: 'A1:Z1000', synthese: { colonne: 'B', operation: 'nombre' } } as never)
    expect(r.ok && (r.valeur.synthese as { valeur: number }).valeur).toBe(2)
  })
})

describe('plafonds', () => {
  const grande = { nom: 'Grande', lignes: Array.from({ length: 400 }, (_, i) => Array.from({ length: 20 }, (_, k) => `ligne ${String(i + 1)} colonne ${String(k + 1)} ${'x'.repeat(30)}`)) }
  const g = grilleDeFeuilles([grande] as never)
  if (!g.ok) throw new Error('grille')
  it('au-delà du plafond de cellules, la transcription est refusée', () => {
    const r = repondre(g.valeur, { source: { genre: 'document', fichier: 'F1' }, plage: 'A1:T200' } as never)
    expect(200 * 20).toBeGreaterThan(CELLULES_LIRE_TABLEAU_MAX)
    expect(!r.ok && r.erreur.code).toBe('trop_de_cellules')
  })
  it('au-delà du plafond de caractères, la réponse est tronquée et dit où reprendre', () => {
    const r = repondre(g.valeur, { source: { genre: 'document', fichier: 'F1' }, plage: 'A1:T90' } as never)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(JSON.stringify(r.valeur).length).toBeLessThanOrEqual(LIMITES_CHAT.resultatOutil)
    const t = r.valeur.tronque as { derniereLigne: number }
    expect(t.derniereLigne).toBeLessThan(90)
  })
})

describe('outil lire_tableau', () => {
  it('lit un tableau collé dans le message, en lecture seule', async () => {
    const c = conversation([utilisateur(['Trimestre;Montant', 'T1 2027;120', 'T2 2027;80', 'T3 2027;50'].join('\n'))])
    const r = await executer(c, { source: { genre: 'texte_colle', message: 0 }, synthese: { colonne: 'B', operation: 'somme' } })
    expect(r.erreur).toBe(false)
    expect(r.transformer).toBeUndefined()
    expect((r.json.synthese as { valeur: number }).valeur).toBe(250)
  })
  it('un fichier retiré ou inconnu est illisible ; une entrée mal formée est refusée', async () => {
    const c = conversation([utilisateur('voici')], [fichier({ retireLe: T, passages: [] })])
    expect((await executer(c, { source: { genre: 'document', fichier: 'F1' } })).json).toEqual({ ok: false, erreur: { code: 'source_illisible' } })
    expect((await executer(c, { source: { genre: 'document', fichier: 'F2' } })).json).toEqual({ ok: false, erreur: { code: 'source_illisible' } })
    const mal = await executer(c, { source: { genre: 'document', fichier: 'F1' }, plage: 'A1' })
    expect(mal.erreur).toBe(true)
  })
  it('au plafond de lectures par conversation, la lecture est refusée', async () => {
    const lecture = { role: 'assistant' as const, date: T, texte: '', appels: [{ id: 'a', nom: 'lire_tableau', entree: {} }], blocs: [], coupee: false }
    const tableau = ['Trimestre;Montant', 'T1 2027;120', 'T2 2027;80', 'T3 2027;50'].join('\n')
    const c = conversation([utilisateur(tableau), ...Array.from({ length: LECTURES_TABLEAU_MAX }, () => lecture)])
    expect((await executer(c, { source: { genre: 'texte_colle', message: 0 } })).json).toMatchObject({ ok: false, erreur: { code: 'trop_de_lectures' } })
  })
  it('une donnée personnelle n\'est jamais rendue au modèle', async () => {
    const c = conversation([utilisateur(['Nom;Courriel;Montant', 'Durand;a.durand@exemple.fr;120', 'Martin;b.martin@exemple.fr;80', 'Petit;c.petit@exemple.fr;50'].join('\n'))])
    const r = await executer(c, { source: { genre: 'texte_colle', message: 0 } })
    expect(r.contenu).not.toContain('@exemple.fr')
    expect(r.contenu).toContain('[masqué : courriel]')
  })
})
