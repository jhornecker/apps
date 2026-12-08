import { describe, expect, it } from 'vitest'
import { appliquerRegle, CATALOGUE_SAISIE, ConsigneChamp, decrireRegle, RegleMasse, TYPES_MASSE, TYPES_SAISIE, type ChampSaisie } from '../src/index.ts'

const champ = (type: 'initiative', nom: string): ChampSaisie => {
  const c = CATALOGUE_SAISIE[type].find((x) => x.champ === nom)
  if (c === undefined) throw new Error(`champ ${nom}`)
  return c
}
const pct = (champNom: string, p: number, nature: 'capex' | 'opex' | 'toutes' | null = null): ConsigneChamp => ({ champ: champNom, regle: { genre: 'pourcentage', pct: p, nature }, valeur: null })
const decalage = (n: number): ConsigneChamp => ({ champ: 'demarrage', regle: { genre: 'decalage', trimestres: n }, valeur: null })
const ligne = (montant: number, nature: 'capex' | 'opex', source: 'interne' | 'externe' = 'interne') => ({ montant, nature, source, libelle: null })

describe('types d\'une masse (UX-E13-L4)', () => {
  it('ce sont ceux de la saisie, sans le lot', () => {
    expect([...TYPES_MASSE].sort()).toEqual(TYPES_SAISIE.filter((t) => t !== 'lot').sort())
  })
})

describe('RegleMasse et ConsigneChamp', () => {
  it('refuse 0 %, 600 %, −91 %, 0 trimestre, 13 trimestres, un décalage non entier et un champ inconnu', () => {
    expect(RegleMasse.safeParse({ genre: 'pourcentage', pct: 0, nature: null }).success).toBe(false)
    expect(RegleMasse.safeParse({ genre: 'pourcentage', pct: 600, nature: null }).success).toBe(false)
    expect(RegleMasse.safeParse({ genre: 'pourcentage', pct: -91, nature: null }).success).toBe(false)
    expect(RegleMasse.safeParse({ genre: 'pourcentage', pct: -90, nature: 'capex' }).success).toBe(true)
    expect(RegleMasse.safeParse({ genre: 'decalage', trimestres: 0 }).success).toBe(false)
    expect(RegleMasse.safeParse({ genre: 'decalage', trimestres: 13 }).success).toBe(false)
    expect(RegleMasse.safeParse({ genre: 'decalage', trimestres: 1.5 }).success).toBe(false)
    expect(RegleMasse.safeParse({ genre: 'decalage', trimestres: -12 }).success).toBe(true)
    expect(RegleMasse.safeParse({ genre: 'inconnue' }).success).toBe(false)
    expect(RegleMasse.safeParse({ genre: 'valeur', pct: 1 }).success).toBe(false)
  })
  it('une règle de calcul n\'a pas de valeur fixe', () => {
    expect(ConsigneChamp.safeParse(pct('sousEnveloppes', 10, 'capex')).success).toBe(true)
    expect(ConsigneChamp.safeParse({ ...pct('sousEnveloppes', 10, 'capex'), valeur: 'p2' }).success).toBe(false)
    expect(ConsigneChamp.safeParse({ champ: 'priorite', regle: { genre: 'valeur' }, valeur: 'p2' }).success).toBe(true)
  })
})

describe('appliquerRegle (RG-SEG-02)', () => {
  const souse = champ('initiative', 'sousEnveloppes')
  it('valeur fixe : la valeur normalisée de la consigne', () => {
    expect(appliquerRegle(champ('initiative', 'priorite'), { champ: 'priorite', regle: { genre: 'valeur' }, valeur: 'p2' }, 'p3')).toEqual({ apres: 'p2' })
  })
  it('+10 % sur des sous-enveloppes capex : 500 000 → 550 000, l\'opex ne bouge pas, le mode est « remplacer »', () => {
    expect(appliquerRegle(souse, pct('sousEnveloppes', 10, 'capex'), [ligne(500_000, 'capex'), ligne(40_000, 'opex', 'externe')])).toEqual({
      apres: { mode: 'remplacer', lignes: [ligne(550_000, 'capex'), ligne(40_000, 'opex', 'externe')] },
    })
  })
  it('−10 % sur 1 € arrondit à 1 ; −90 % est la borne', () => {
    expect(appliquerRegle(souse, pct('sousEnveloppes', -10, 'capex'), [ligne(1, 'capex')])).toEqual({ apres: { mode: 'remplacer', lignes: [ligne(1, 'capex')] } })
    expect(appliquerRegle(souse, pct('sousEnveloppes', -90, 'capex'), [ligne(1000, 'capex')])).toEqual({ apres: { mode: 'remplacer', lignes: [ligne(100, 'capex')] } })
  })
  it('`toutes` : capex et opex changent', () => {
    expect(appliquerRegle(souse, pct('sousEnveloppes', 10, 'toutes'), [ligne(100, 'capex'), ligne(200, 'opex')])).toEqual({ apres: { mode: 'remplacer', lignes: [ligne(110, 'capex'), ligne(220, 'opex')] } })
  })
  it('aucune ligne de la nature, ou aucune ligne : sans_valeur', () => {
    expect(appliquerRegle(souse, pct('sousEnveloppes', 10, 'capex'), [ligne(40_000, 'opex')])).toBe('sans_valeur')
    expect(appliquerRegle(souse, pct('sousEnveloppes', 10, 'capex'), [])).toBe('sans_valeur')
    expect(appliquerRegle(souse, pct('sousEnveloppes', 10, 'capex'), null)).toBe('sans_valeur')
  })
  it('un pourcentage sans nature sur des sous-enveloppes, ou sur un genre qui ne le porte pas : regle_inapplicable', () => {
    expect(appliquerRegle(souse, pct('sousEnveloppes', 10), [ligne(100, 'capex')])).toBe('regle_inapplicable')
    expect(appliquerRegle(champ('initiative', 'priorite'), pct('priorite', 10), 'p2')).toBe('regle_inapplicable')
    expect(appliquerRegle(champ('initiative', 'priorite'), decalage(1), 'p2')).toBe('regle_inapplicable')
  })
  it('run annuel : +10 %, run nul ou absent : sans_valeur', () => {
    const run = champ('initiative', 'run')
    expect(appliquerRegle(run, pct('run', 10), { annuel: 50_000, debut: 'livraison', nature: 'licences' })).toEqual({ apres: { annuel: 55_000, nature: 'licences', debut: 'livraison' } })
    expect(appliquerRegle(run, pct('run', 10), { annuel: 0, debut: 'livraison', nature: 'licences' })).toBe('sans_valeur')
    expect(appliquerRegle(run, pct('run', 10), null)).toBe('sans_valeur')
  })
  it('décalage : +1 de 2027-T4 → 2028-T1, −1 de 2027-T1 → 2026-T4, démarrage nul : sans_valeur', () => {
    const dem = champ('initiative', 'demarrage')
    expect(appliquerRegle(dem, decalage(1), '2027-T4')).toEqual({ apres: '2028-T1' })
    expect(appliquerRegle(dem, decalage(-1), '2027-T1')).toEqual({ apres: '2026-T4' })
    expect(appliquerRegle(dem, decalage(12), '2027-T2')).toEqual({ apres: '2030-T2' })
    expect(appliquerRegle(dem, decalage(1), null)).toBe('sans_valeur')
  })
  it('un trimestre illisible, ou un décalage hors de l\'ère : regle_inapplicable', () => {
    const dem = champ('initiative', 'demarrage')
    expect(appliquerRegle(dem, decalage(1), 'bientôt')).toBe('regle_inapplicable')
    expect(appliquerRegle(dem, decalage(-12), '1000-T1')).toBe('regle_inapplicable')
  })
})

describe('decrireRegle', () => {
  it('rend un code neutre et ses paramètres', () => {
    expect(decrireRegle({ champ: 'priorite', regle: { genre: 'valeur' }, valeur: 'p2' })).toEqual({ code: 'consigne_valeur', parametres: { champ: 'priorite' } })
    expect(decrireRegle(pct('sousEnveloppes', 10, 'capex'))).toEqual({ code: 'consigne_pourcentage', parametres: { champ: 'sousEnveloppes', pct: 10, nature: 'capex' } })
    expect(decrireRegle(pct('run', -5))).toEqual({ code: 'consigne_pourcentage', parametres: { champ: 'run', pct: -5 } })
    expect(decrireRegle(decalage(-1))).toEqual({ code: 'consigne_decalage', parametres: { champ: 'demarrage', trimestres: -1 } })
  })
})
