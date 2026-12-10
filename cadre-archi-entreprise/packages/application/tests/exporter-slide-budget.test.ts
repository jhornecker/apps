import { describe, expect, it } from 'vitest'
import type { ExerciceId, Result } from '@cadre/domaine'
import { exporterSlideBudget, nomExportSlideBudget, ParametragePortefeuillesMemoire, voyantBudget } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// La slide Budget rend les faits de l'écran (syntheses-campagnes) : un portefeuille par ligne, en k€, voyant calculé par le code.

const EXE = 'EXE-2027' as ExerciceId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'data', libelle: 'Data' }] })
const avec = (m: Monde, extensions: readonly string[] = ['architecture', 'budget']) => ({ ...m.deps, extensions: extensions as never, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const jeu = async () => {
  const m = monde()
  await m.poser(
    objets.exercice({
      enveloppe: 3_000_000, campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }],
      portefeuilles: [{ portefeuille: 'data', enveloppe: 800_000, tj: null }, { portefeuille: 'digital', enveloppe: 1_200_000, tj: null }],
    }),
  )
  return m
}

describe('voyantBudget', () => {
  it('compare l\'arbitré à l\'enveloppe : sans enveloppe, dans, proche du plafond, dépassement', () => {
    expect(voyantBudget({ enveloppe: null, arbitre: 5 })).toBe('sans_enveloppe')
    expect(voyantBudget({ enveloppe: 1000, arbitre: 500 })).toBe('dans_enveloppe')
    expect(voyantBudget({ enveloppe: 1000, arbitre: 900 })).toBe('proche_plafond')
    expect(voyantBudget({ enveloppe: 1000, arbitre: 1001 })).toBe('depassement')
    expect(voyantBudget({ enveloppe: 0, arbitre: 0 })).toBe('dans_enveloppe')
  })
})

describe('exporterSlideBudget : slide Budget par le port RenduDocuments', () => {
  it('rend une ligne par portefeuille avec son libellé, les enveloppes en k€ et le voyant', async () => {
    const m = await jeu()
    const r = ok(await exporterSlideBudget(avec(m))({ exercice: EXE }))
    expect(r.nom).toBe(nomExportSlideBudget(EXE))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('budget')
    const lignes = (f?.contenu['lignes'] ?? []) as { nom: string; enveloppe_k: number | null; voyant: string }[]
    expect(lignes.map((l) => [l.nom, l.enveloppe_k, l.voyant])).toEqual(expect.arrayContaining([['Digital', 1200, 'dans_enveloppe'], ['Data', 800, 'dans_enveloppe']]))
  })

  it('sans l\'extension Budget : refus sans appel du rendu ; erreur du rendu relayée', async () => {
    const m = await jeu()
    expect((await exporterSlideBudget(avec(m, ['architecture']))({ exercice: EXE })).ok).toBe(false)
    expect(m.rendu.slidesObjet).toHaveLength(0)
    m.rendu.erreur = { code: 'rendu_refuse' }
    expect(await exporterSlideBudget(avec(m))({ exercice: EXE })).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
  })
})
