import { describe, expect, it } from 'vitest'
import { TraceSaisie, demandeDepuisChiffrage, syntheseCourante } from '../src/index.ts'
import { CTX, initiativeRevues, revue, revueTranchee } from './fixtures/revues.ts'

// UX-E32-F04 : la demande de la porte B reprise du chiffrage, et « déjà validé » = ce qui a été réellement accordé (Q2).
const chiffree = (surcharge: Record<string, unknown> = {}) => initiativeRevues({ validation: 'avant_projet', coutTotalAlloue: null, sousEnveloppes: [{ libelle: null, montant: 400_000, nature: 'capex', source: 'interne' }], dureeTrimestres: 3, ...surcharge })

describe('syntheseCourante : déjà validé', () => {
  it('rien d\'accordé : 0, jamais le coût demandé (Q2)', () => {
    expect(syntheseCourante(chiffree(), CTX).montant).toBe(0)
  })
  it('un montant accordé : ce montant ; sans l\'extension Budget : nul', () => {
    expect(syntheseCourante(chiffree({ coutTotalAlloue: 250_000 }), CTX).montant).toBe(250_000)
    expect(syntheseCourante(chiffree(), null).montant).toBeNull()
  })
})

describe('demandeDepuisChiffrage', () => {
  const b = revue({ type: 'b' })
  it('porte A : aucune proposition (pas de chiffrage propre)', () => {
    expect(demandeDepuisChiffrage(chiffree(), revue({ type: 'a' }), CTX, syntheseCourante(chiffree(), CTX))).toBeNull()
  })
  it('porte B sur toute l\'initiative : coût demandé, taille, écart = total − déjà validé (0)', () => {
    const i = chiffree()
    expect(demandeDepuisChiffrage(i, b, CTX, syntheseCourante(i, CTX))).toEqual({ total: { montant: 400_000, dureeTrimestres: 3 }, ecart: { montant: 400_000, dureeTrimestres: 0 }, mention: null })
  })
  it('porte B sur des lots : le chiffrage de toute l\'initiative, signalé à ajuster', () => {
    const i = chiffree()
    const lots = revue({ type: 'b', perimetre: { portee: 'lots', lots: ['INI-009-L1'] } })
    expect(demandeDepuisChiffrage(i, lots, CTX, syntheseCourante(i, CTX))?.mention).toBe('chiffrage_lots')
  })
  it('intermédiaire : seulement si le chiffrage dépasse le déjà validé', () => {
    const i = chiffree({ coutTotalAlloue: 400_000 })
    const inter = revue({ type: 'intermediaire', motif: 'budget' })
    expect(demandeDepuisChiffrage(i, inter, CTX, syntheseCourante(i, CTX))).toBeNull()
    const j = chiffree({ coutTotalAlloue: 300_000 })
    expect(demandeDepuisChiffrage(j, inter, CTX, syntheseCourante(j, CTX))?.ecart.montant).toBe(100_000)
  })
  it('sans extension Budget ou sans chiffrage : rien', () => {
    const i = chiffree()
    expect(demandeDepuisChiffrage(i, b, null, syntheseCourante(i, null))).toBeNull()
    const vide = chiffree({ sousEnveloppes: [] })
    expect(demandeDepuisChiffrage(vide, b, CTX, syntheseCourante(vide, CTX))).toBeNull()
  })
})

describe('TraceSaisie', () => {
  it('refuse une clé inconnue et pose l\'origine « personne » par défaut', () => {
    expect(TraceSaisie.parse({ par: 'a.durand', le: '2027-01-05' }).origine).toBe('personne')
    expect(TraceSaisie.safeParse({ par: 'a.durand', le: '2027-01-05', autre: 1 }).success).toBe(false)
  })
})

describe('initiative déjà lancée sans coût alloué écrit (relecture UX-E32)', () => {
  it('« déjà validé » vaut 0 tant qu\'aucune porte B n\'est franchie, même pour un projet en réalisation : la demande reprend tout le chiffrage', () => {
    const lancee = chiffree({ validation: 'en_realisation' })
    expect(syntheseCourante(lancee, CTX).montant).toBe(0)
    const b = { type: 'b', perimetre: { portee: 'initiative' } } as never
    expect(demandeDepuisChiffrage(lancee, b, CTX, syntheseCourante(lancee, CTX))).toMatchObject({ total: { montant: 400_000 }, ecart: { montant: 400_000 } })
  })
  it('une porte B déjà franchie sans coût alloué écrit : « déjà validé » retombe sur le coût demandé, jamais 0', () => {
    const franchie = chiffree({ validation: 'en_realisation', revues: [revueTranchee({ type: 'b' })] })
    expect(syntheseCourante(franchie, CTX).montant).toBe(400_000)
  })
})
