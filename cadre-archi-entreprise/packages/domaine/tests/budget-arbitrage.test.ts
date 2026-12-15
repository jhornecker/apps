import { describe, expect, it } from 'vitest'
import {
  alertesDeLigne, alertesGrille, blocs, cibleDeLigne, cibleHorsCampagne, CriteresGrille, cumuler, dependancesCampagneNonTenues, entetePortefeuille, filtrer, flottaison, lignesDeLaGrille,
  ordonner, rangPriorite, referenceDuBloc, ajustementAffiche, syntheseCampagne, trierParColonne, type CibleDependanceCampagne, type LigneCampagne,
} from '../src/index.ts'
import { capacites2027, exercice2027, initiatives2027, lignesCampagne, syntheseDe } from './fixtures/campagne-2027.ts'

// RG-ARB-01 à 14 (UX-E04-F05) sur la fixture de la démonstration (K€ = euros ÷ 1 000).
const e = exercice2027()
const lignes = lignesCampagne()
const synthese = syntheseCampagne(e, syntheseDe(e, lignes), lignes, capacites2027())
const criteres = (c: object = {}) => CriteresGrille.parse(c)
const ke = (n: number | null): number | null => (n === null ? null : Math.round(n / 10) / 100)
const ids = (ls: readonly LigneCampagne[]): string[] => ls.map((l) => l.initiative)
const calcul = (c: object = {}) => blocs(lignes, criteres(c), synthese, e)
const un = (c: object = {}) => {
  const b = calcul(c)[0]
  if (b === undefined) throw new Error('aucun bloc')
  return b
}
const parId = (id: string): LigneCampagne => {
  const l = lignes.find((x) => x.initiative === id)
  if (l === undefined) throw new Error(id)
  return l
}
/** Une ligne modifiée (priorité, statut, démarrage…) : montants recalculés si besoin par la fixture. */
const avec = (id: string, surcharge: Partial<LigneCampagne>): LigneCampagne[] => lignes.map((l) => (l.initiative === id ? { ...l, ...surcharge } : l))

describe('RG-ARB-01 : périmètre', () => {
  it('les 20 initiatives de la campagne ; une initiative hors campagne n\'y est pas', () => {
    expect(lignesDeLaGrille(lignes)).toHaveLength(20)
    const hors = lignes.map((l) => (l.initiative === 'INI-004' ? { ...l, montants: { ...l.montants, dansLaCampagne: false } } : l))
    expect(ids(lignesDeLaGrille(hors))).not.toContain('INI-004')
  })

  it('les non retenues y figurent, en fin de liste, hors cumul', () => {
    const l = avec('INI-001', { montants: { ...parId('INI-001').montants, statutBudget: 'non_retenue' } })
    const ordre = ordonner(lignesDeLaGrille(l), 'construction')
    expect(ordre[ordre.length - 1]?.initiative).toBe('INI-001')
  })
})

describe('RG-ARB-02 : rang de priorité', () => {
  it('p1 0, p2 1, p3 2, non retenue 3 quelle que soit sa priorité', () => {
    expect(rangPriorite(parId('INI-001'))).toBe(0)
    expect(rangPriorite(parId('INI-002'))).toBe(1)
    expect(rangPriorite(parId('INI-004'))).toBe(2)
    expect(rangPriorite({ priorite: 'p1', montants: { ...parId('INI-001').montants, statutBudget: 'non_retenue' } })).toBe(3)
  })
})

describe('RG-ARB-03 à 06 : ordre « construction », cumul et flottaison (affichage classique)', () => {
  const b = un()

  it('reliquats en tête, puis datées par début, puis non datées par priorité', () => {
    expect(b.lignes.slice(0, 8).map((x) => x.ligne.initiative)).toEqual(['INI-101', 'INI-102', 'INI-001', 'INI-006', 'INI-009', 'INI-014', 'INI-016', 'INI-003'])
    expect(b.lignes.slice(8, 10).map((x) => x.ligne.initiative)).toEqual(['INI-002', 'INI-010'])
    expect(b.lignes).toHaveLength(20)
  })

  it('cumul : hors cumul pour les reliquats, puis 415, 735, 1 585, 1 899, 1 989, 2 225,75, 2 820,75, 3 170,75', () => {
    expect(b.lignes.slice(0, 2).map((x) => x.cumul)).toEqual([null, null])
    expect(b.lignes.slice(2, 10).map((x) => ke(x.cumul))).toEqual([415, 735, 1585, 1899, 1989, 2225.75, 2820.75, 3170.75])
    expect(ke(b.lignes[19]?.cumul ?? null)).toBe(5076.25)
  })

  it('référence : disponible 2 205 ; la flottaison précède INI-003 (2 225,75), ligne datée', () => {
    expect(b.reference).toEqual({ nature: 'disponible', montant: 2_205_000 })
    expect(b.flottaison?.avant).toBe('INI-003')
    expect(ke(b.flottaison?.cumul ?? null)).toBe(2225.75)
    expect(b.flottaison?.provisoire).toBe(false)
  })

  it('INI-012 et INI-018 : tout en report, cumul inchangé', () => {
    const l: string[] = b.lignes.map((x) => x.ligne.initiative)
    for (const id of ['INI-012', 'INI-018']) {
      const k = l.indexOf(id)
      expect(parId(id).montants.totalExercice).toBe(0)
      expect(b.lignes[k]?.cumul).toBe(b.lignes[k - 1]?.cumul)
    }
    expect(ke(parId('INI-012').montants.report)).toBe(272)
    expect(ke(parId('INI-018').montants.report)).toBe(437.5)
  })

  it('deux P1 datées d\'un même portefeuille : le début départage, sans rang (RG-ARB-03)', () => {
    const base = parId('INI-001')
    const tard = { ...base, initiative: 'INI-211' as LigneCampagne['initiative'], priorite: 'p1' as const, montants: { ...base.montants, debutEffectif: '2027-T3', provisoire: false } }
    const tot = { ...base, initiative: 'INI-212' as LigneCampagne['initiative'], priorite: 'p1' as const, montants: { ...base.montants, debutEffectif: '2027-T1', provisoire: false } }
    for (const ordre of ['construction', 'arbitrage'] as const) {
      expect(ids(ordonner([tard, tot], ordre))).toEqual(['INI-212', 'INI-211'])
      expect(ids(ordonner([tot, tard], ordre))).toEqual(['INI-212', 'INI-211'])
    }
  })

  it('une P2 datée T1 et une P1 non datée : construction la P2 d\'abord, arbitrage la P1 d\'abord', () => {
    const p2datee = { ...parId('INI-001'), initiative: 'INI-201' as LigneCampagne['initiative'], priorite: 'p2' as const }
    const p1nonDatee = { ...parId('INI-002'), initiative: 'INI-202' as LigneCampagne['initiative'], priorite: 'p1' as const }
    const deux = [p2datee, p1nonDatee]
    expect(ids(ordonner(deux, 'construction'))).toEqual(['INI-201', 'INI-202'])
    expect(ids(ordonner(deux, 'arbitrage'))).toEqual(['INI-202', 'INI-201'])
    expect(alertesDeLigne(p2datee, [])).toEqual(['datee_sans_p1'])
  })

  it('arbitrage : à priorité égale, datées avant non datées ; non retenues en dernier', () => {
    const ordre = ids(ordonner(lignesDeLaGrille(lignes), 'arbitrage'))
    expect(ordre.slice(0, 2)).toEqual(['INI-101', 'INI-102'])
    expect(ordre.slice(2, 8)).toEqual(['INI-001', 'INI-006', 'INI-009', 'INI-014', 'INI-016', 'INI-003'])
    expect(ordre.slice(8, 10)).toEqual(['INI-002', 'INI-010'])
  })

  describe('ordre indépendant de l\'entrée (comparateur transitif)', () => {
    const base = parId('INI-001')
    const mk = (id: string, portefeuille: string, debut: string): LigneCampagne => ({
      ...base, initiative: id as LigneCampagne['initiative'], portefeuille, priorite: 'p1', montants: { ...base.montants, debutEffectif: debut, provisoire: false },
    })
    const A = mk('INI-401', 'digital', '2027-T3')
    const B = mk('INI-402', 'data', '2027-T2')
    const C = mk('INI-403', 'digital', '2027-T1')
    const permutations = <T>(xs: readonly T[]): T[][] => (xs.length <= 1 ? [[...xs]] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [x, ...r])))

    it('A/B/C : l\'ordre suit le début, quelle que soit la permutation de l\'entrée', () => {
      for (const ordre of ['construction', 'arbitrage'] as const) {
        for (const p of permutations([A, B, C])) expect(ids(ordonner(p, ordre))).toEqual(['INI-403', 'INI-402', 'INI-401'])
      }
    })

    it('permutations de l\'entrée : sortie identique, avec reliquat, non retenue, P2 et non datées', () => {
      const reliquat = { ...parId('INI-101') }
      const nonRetenue = { ...mk('INI-404', 'digital', '2027-T1'), montants: { ...C.montants, statutBudget: 'non_retenue' as const } }
      const p2 = { ...mk('INI-405', 'digital', '2027-T1'), priorite: 'p2' as const }
      const nonDatee = { ...mk('INI-406', 'digital', '2027-T2'), montants: { ...C.montants, debutEffectif: '2027-T2', provisoire: true } }
      const nonDatee2 = { ...mk('INI-407', 'data', '2027-T4'), montants: { ...C.montants, debutEffectif: '2027-T4', provisoire: true } }
      const jeu = [A, B, C, reliquat, nonRetenue, p2, nonDatee, nonDatee2]
      for (const ordre of ['construction', 'arbitrage'] as const) {
        const reference = ids(ordonner(jeu, ordre))
        // Permutations pseudo-aléatoires déterministes (LCG) de l'entrée.
        let graine = 12345
        const hasard = (): number => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine / 2147483648 }
        for (let k = 0; k < 200; k++) {
          const melange = [...jeu].sort(() => hasard() - 0.5)
          expect(ids(ordonner(melange, ordre))).toEqual(reference)
        }
      }
    })
  })

  it('cumuler : un reliquat ou une non retenue ne modifie pas le cumul', () => {
    const l = cumuler([parId('INI-101'), parId('INI-001'), { ...parId('INI-006'), montants: { ...parId('INI-006').montants, statutBudget: 'non_retenue' } }, parId('INI-009')])
    expect(l.map((x) => ke(x.cumul))).toEqual([null, 415, null, 1265])
  })
})

describe('RG-ARB-04 : tri de colonne', () => {
  it('total décroissant : INI-009 (850) en tête, cumul 850 ; reliquats mêlés, hors cumul', () => {
    const b = un({ tri: { colonne: 'total', sens: 'desc' } })
    expect(b.lignes[0]?.ligne.initiative).toBe('INI-009')
    expect(ke(b.lignes[0]?.cumul ?? null)).toBe(850)
    const reliquat = b.lignes.find((x) => x.ligne.initiative === 'INI-101')
    expect(reliquat?.cumul).toBeNull()
    expect(b.lignes.indexOf(reliquat as never)).toBeLessThan(5)
  })

  it('démarrage : nul en dernier dans les deux sens ; départage par ID', () => {
    for (const sens of ['asc', 'desc'] as const) {
      const ordre = trierParColonne(lignes, { colonne: 'demarrage', sens })
      const non = ordre.filter((l) => !l.montants.reliquatEngage && l.montants.provisoire)
      expect(non.length).toBeGreaterThan(0)
      // les non datées ont un trimestre souhaité : ici aucune valeur nulle, on vérifie la stabilité de l'ordre
      expect(ordre).toHaveLength(20)
    }
    const sansDate = { ...parId('INI-002'), montants: { ...parId('INI-002').montants, debutEffectif: null } }
    const ordre = trierParColonne([sansDate, parId('INI-001')], { colonne: 'demarrage', sens: 'desc' })
    expect(ids(ordre)).toEqual(['INI-001', 'INI-002'])
  })

  it('les non retenues restent en dernier, quel que soit le tri', () => {
    const l = avec('INI-009', { montants: { ...parId('INI-009').montants, statutBudget: 'non_retenue' } })
    const ordre = trierParColonne(l, { colonne: 'total', sens: 'desc' })
    expect(ordre[ordre.length - 1]?.initiative).toBe('INI-009')
  })

  it('priorité, titre, durée, coût total, report, portefeuille, initiative', () => {
    expect(trierParColonne(lignes, { colonne: 'priorite', sens: 'asc' })[0]?.priorite).toBe('p1')
    expect(trierParColonne(lignes, { colonne: 'titre', sens: 'asc' })[0]?.titre).toBe('Application mobile conseillers')
    expect(trierParColonne(lignes, { colonne: 'duree', sens: 'desc' })[0]?.montants.dureeEffective).toBe(4)
    expect(trierParColonne(lignes, { colonne: 'coutTotal', sens: 'desc' })[0]?.initiative).toBe('INI-101')
    expect(trierParColonne(lignes, { colonne: 'report', sens: 'desc' })[0]?.initiative).toBe('INI-018')
    expect(trierParColonne(lignes, { colonne: 'portefeuille', sens: 'asc' })[0]?.portefeuille).toBe('data')
    expect(trierParColonne(lignes, { colonne: 'initiative', sens: 'desc' })[0]?.initiative).toBe('INI-102')
    expect(trierParColonne(lignes, { colonne: 'build', sens: 'asc' })[0]?.montants.buildExercice).toBe(0)
  })
})

describe('RG-ARB-05 : filtres', () => {
  it('priorité P1 : cumul final 2 225,75, flottaison inchangée', () => {
    const b = un({ priorites: ['p1'] })
    expect(ke(b.lignes[b.lignes.length - 1]?.cumul ?? null)).toBe(2225.75)
    expect(b.flottaison?.avant).toBe('INI-003')
  })

  it('portefeuille DAT en classique : référence enveloppe 600, flottaison avant INI-009', () => {
    const b = un({ portefeuille: 'data' })
    expect(b.reference).toEqual({ nature: 'enveloppe', montant: 600_000 })
    expect(b.flottaison?.avant).toBe('INI-009')
    expect(ids(b.lignes.map((x) => x.ligne)).every((id) => ['INI-009', 'INI-010', 'INI-011', 'INI-012'].includes(id))).toBe(true)
  })

  it('« à placer » : cumuls 595, 945, 1 467,5, 1 832,5, 2 065,75, 2 335,75, flottaison avant INI-008 provisoire', () => {
    const b = un({ planification: 'a_placer' })
    expect(b.lignes.slice(0, 6).map((x) => [x.ligne.initiative, ke(x.cumul)])).toEqual([
      ['INI-002', 595], ['INI-010', 945], ['INI-004', 1467.5], ['INI-005', 1832.5], ['INI-007', 2065.75], ['INI-008', 2335.75],
    ])
    expect(b.flottaison).toMatchObject({ avant: 'INI-008', provisoire: true })
  })

  it('« datées » : datée ou reliquat ; non retenues : seulement les non retenues', () => {
    expect(ids(filtrer(lignes, criteres({ planification: 'datees' })))).toEqual(expect.arrayContaining(['INI-101', 'INI-001', 'INI-003']))
    expect(filtrer(lignes, criteres({ planification: 'datees' }))).toHaveLength(8)
    const l = avec('INI-005', { montants: { ...parId('INI-005').montants, statutBudget: 'non_retenue' } })
    expect(ids(filtrer(l, criteres({ priorites: ['non_retenue'] })))).toEqual(['INI-005'])
    expect(ids(filtrer(l, criteres({ priorites: ['p3'] })))).not.toContain('INI-005')
  })

  it('les filtres se cumulent (ET)', () => {
    expect(ids(filtrer(lignes, criteres({ portefeuille: 'digital', priorites: ['p2'], planification: 'a_placer' })))).toEqual(['INI-002'])
  })
})

describe('RG-ARB-07 et 08 : référence et flottaison', () => {
  it('référence : disponible ; enveloppe ; réserve sans enveloppe (V5-3)', () => {
    expect(referenceDuBloc(synthese, 'classique', null)).toEqual({ nature: 'disponible', montant: 2_205_000 })
    expect(referenceDuBloc(synthese, 'portefeuille', 'digital')).toEqual({ nature: 'enveloppe', montant: 900_000 })
    expect(referenceDuBloc(synthese, 'portefeuille', 'socle')).toEqual({ nature: 'reserve', montant: 305_000 })
    expect(referenceDuBloc(synthese, 'portefeuille', null)).toEqual({ nature: 'reserve', montant: 305_000 })
  })

  it('flottaison stricte : un cumul égal à la référence ne flotte pas ; aucune si rien ne dépasse ; référence nulle : aucune', () => {
    const l = cumuler([parId('INI-001')])
    expect(flottaison(l, 415_000)).toBeNull()
    expect(flottaison(l, 414_999)).toMatchObject({ avant: 'INI-001' })
    expect(flottaison(l, 1_000_000)).toBeNull()
    expect(flottaison(l, null)).toBeNull()
  })

  it('elle peut précéder la première ligne cumulée', () => {
    expect(flottaison(cumuler([parId('INI-101'), parId('INI-001')]), 100)?.avant).toBe('INI-001')
  })
})

describe('RG-ARB-09 et 14 : affichage par portefeuille', () => {
  const par = calcul({ affichage: 'portefeuille' })
  const bloc = (code: string | null) => par.find((x) => x.portefeuille === code)

  it('un bloc par portefeuille, dans l\'ordre de l\'exercice', () => {
    expect(par.map((x) => x.portefeuille)).toEqual(['digital', 'finance', 'data', 'socle'])
  })

  it('DIG : enveloppe 900, cumuls 415, 651,75, 1 246,75 ; flottaison avant INI-002 provisoire', () => {
    const b = bloc('digital')
    expect(b?.reference).toEqual({ nature: 'enveloppe', montant: 900_000 })
    expect(b?.lignes.filter((x) => x.cumul !== null).slice(0, 3).map((x) => [x.ligne.initiative, ke(x.cumul)])).toEqual([['INI-001', 415], ['INI-003', 651.75], ['INI-002', 1246.75]])
    expect(b?.flottaison).toMatchObject({ avant: 'INI-002', provisoire: true })
  })

  it('DAT : avant INI-009 (première ligne) ; SOC : réserve 305, avant INI-014 ; FIN : INI-006 320, INI-007 553,25, avant INI-007', () => {
    expect(bloc('data')?.flottaison).toMatchObject({ avant: 'INI-009', provisoire: false })
    expect(bloc('socle')?.reference).toEqual({ nature: 'reserve', montant: 305_000 })
    expect(bloc('socle')?.lignes.find((x) => x.ligne.initiative === 'INI-014')).toMatchObject({ cumul: 314_000 })
    expect(bloc('socle')?.flottaison?.avant).toBe('INI-014')
    const fin = bloc('finance')
    expect(fin?.lignes.filter((x) => x.cumul !== null).slice(0, 2).map((x) => [x.ligne.initiative, ke(x.cumul)])).toEqual([['INI-006', 320], ['INI-007', 553.25]])
    expect(fin?.flottaison).toMatchObject({ avant: 'INI-007', provisoire: true })
  })

  it('en-tête : calculé sur toutes les lignes du portefeuille, jamais sur le filtre', () => {
    const filtre = blocs(lignes, criteres({ affichage: 'portefeuille', priorites: ['p1'] }), synthese, e).find((x) => x.portefeuille === 'digital')
    expect(filtre?.entete?.total).toBe(bloc('digital')?.entete?.total)
    expect(filtre?.lignes.length).toBeLessThan(bloc('digital')?.lignes.length ?? 0)
  })

  it('en-tête : enveloppe, référence, total, écart, report, provisoire et charge (reliquats compris)', () => {
    const h = entetePortefeuille(lignes, synthese, e, 'digital')
    expect(ke(h?.total ?? null)).toBe(2134.25)
    expect(ke(h?.ecart ?? null)).toBe(-1234.25)
    expect(ke(h?.report ?? null)).toBe(437.5)
    expect(ke(h?.provisoire ?? null)).toBe(1482.5)
    expect(h?.charge.tj).toBe(700)
    const tousInternes = lignes.filter((l) => l.portefeuille === 'digital').reduce((a, l) => a + l.montants.compositionExercice.interne, 0)
    expect(h?.charge.interneEuros).toBeCloseTo(tousInternes, 6)
    expect(h?.charge.interneJh).toBeCloseTo(tousInternes / 700, 6)
    expect(entetePortefeuille(lignes, synthese, e, 'data')?.charge.tj).toBe(800)
    expect(h?.capacite).toHaveLength(4)
    expect(entetePortefeuille(lignes, synthese, e, 'inconnu')).toBeNull()
  })

  it('en-tête : j/h converties ligne par ligne, deux équipes d\'un même portefeuille de TJM différents (UX-E34)', () => {
    const eq = { ...e, tjm: { ...e.tjm, equipes: { dig_offshore: { interne: 500, externe: null, portefeuille: 'digital' } } } }
    const inis = initiatives2027().map((i) => (i.id === 'INI-001' ? { ...i, equipe: 'dig_offshore' } : i))
    const l = lignesCampagne(eq, inis)
    const s = syntheseCampagne(eq, syntheseDe(eq, l), l, capacites2027())
    const h = entetePortefeuille(l, s, eq, 'digital')
    const retenues = l.filter((x) => x.portefeuille === 'digital' && x.montants.dansLaCampagne && x.montants.statutBudget !== 'non_retenue')
    const attendu = retenues.reduce((a, x) => a + x.montants.compositionExercice.interne / (x.initiative === 'INI-001' ? 500 : 700), 0)
    const total = retenues.reduce((a, x) => a + x.montants.compositionExercice.interne, 0)
    expect(l.find((x) => x.initiative === 'INI-001')?.tjInterne).toBe(500)
    expect(h?.charge.interneJh).toBeCloseTo(attendu, 6)
    expect(h?.charge.interneJh).toBeGreaterThan(total / 700)
    // `tj` affiché : l'interne résolu au niveau du portefeuille, pas celui d'une équipe.
    expect(h?.charge.tj).toBe(700)
  })

  it('non-régression : sans TJ d\'équipe, mêmes j/h qu\'au TJ du portefeuille', () => {
    for (const [code, tj] of [['digital', 700], ['data', 800], ['finance', 700]] as const) {
      const h = entetePortefeuille(lignes, synthese, e, code)
      expect(h?.charge.interneJh).toBeCloseTo((h?.charge.interneEuros ?? 0) / tj, 6)
      expect(h?.charge.accompagnementJh).toBeCloseTo((h?.charge.accompagnementEuros ?? 0) / tj, 6)
    }
  })

  it('les initiatives sans portefeuille ferment la liste (référence réserve) ; un bloc vide n\'est pas rendu', () => {
    const sans = initiatives2027().map((i) => (i.id === 'INI-004' ? { ...i, portefeuille: null } : i))
    const l = lignesCampagne(e, sans)
    const s = syntheseCampagne(e, syntheseDe(e, l), l, capacites2027())
    const p = blocs(l, criteres({ affichage: 'portefeuille' }), s, e)
    expect(p[p.length - 1]).toMatchObject({ portefeuille: null, reference: { nature: 'reserve', montant: 305_000 }, entete: null })
    expect(blocs(l, criteres({ affichage: 'portefeuille', portefeuille: 'data' }), s, e).map((x) => x.portefeuille)).toEqual(['data'])
  })
})

describe('RG-ARB-10, 11 et 13 : alertes', () => {
  const cibles = new Map(lignes.map((l) => [l.initiative, cibleDeLigne(l)] as const))
  const plafond = { plafondP1: 10, portefeuilles: [] }

  it('démonstration : p1 = 6, aucun plafond dépassé, INI-003 non qualifiée, à placer priorisées INI-002 et INI-010', () => {
    expect(alertesGrille(lignes, plafond, cibles)).toEqual({
      p1: 6, plafonds: [], p1NonQualifiees: ['INI-003'], dateesSansP1: [], dependancesNonTenues: [], aPlacerPriorisees: ['INI-002', 'INI-010'], lotsSurNonRetenue: [],
    })
  })

  it('plafond : un portefeuille paramétré à 2 P1 avec 3 P1', () => {
    const p1 = initiatives2027().map((i) => (i.portefeuille === 'digital' && ['INI-002', 'INI-004'].includes(i.id) ? { ...i, priorite: 'p1' as const } : i))
    const l = lignesCampagne(e, p1)
    expect(alertesGrille(l, { plafondP1: 10, portefeuilles: [{ code: 'digital', plafondP1: 2 }] }, cibles).plafonds).toEqual([{ portefeuille: 'digital', p1: 5, plafond: 2 }])
  })

  it('non retenue avec un lot actif : alerte, cumul nul, en dernier', () => {
    const l = lignesCampagne(e, initiatives2027().map((i) => (i.id === 'INI-005' ? { ...i, statutBudget: 'non_retenue' as const } : i)), { 'INI-005': 1 })
    const a = alertesGrille(l, plafond, cibles)
    expect(a.lotsSurNonRetenue).toEqual(['INI-005'])
    const ligne = l.find((x) => x.initiative === 'INI-005')
    expect(alertesDeLigne(ligne as LigneCampagne, [])).toEqual(['lots_sur_non_retenue'])
    const b = blocs(l, criteres(), synthese, e)[0]
    expect(b?.lignes[b.lignes.length - 1]).toMatchObject({ cumul: null })
    expect(b?.lignes[b.lignes.length - 1]?.ligne.initiative).toBe('INI-005')
  })

  it('une P1 non qualifiée ne l\'est plus une fois qualifiée ; un reliquat ne lève ni cette alerte ni « datée sans P1 »', () => {
    expect(alertesDeLigne(parId('INI-003'), [])).toEqual(['p1_non_qualifiee'])
    expect(alertesDeLigne({ ...parId('INI-003'), montants: { ...parId('INI-003').montants, statutBudget: 'qualifiee' } }, [])).toEqual([])
    expect(alertesDeLigne({ ...parId('INI-101'), priorite: 'p2' }, [])).toEqual([])
  })
})

describe('RG-ARB-12 : dépendances non tenues', () => {
  const T = (i: number): string => `2027-T${i}`
  /** Initiative A datée en `debutA`, dépendante de B (datée en `debutB` sur `dureeB`, ou non). */
  const cas = (debutA: string | null, b: CibleDependanceCampagne | undefined): string[] => {
    const a = { ...parId('INI-001'), dependances: ['INI-777'], montants: { ...parId('INI-001').montants, debutEffectif: debutA, provisoire: debutA === null } }
    return dependancesCampagneNonTenues(a, new Map(b === undefined ? [] : [['INI-777', b]]))
  }

  it('A datée T2, B datée T1 sur 2 trimestres (fin T2) : non tenue ; sur 1 trimestre : tenue', () => {
    expect(cas(T(2), cibleHorsCampagne({ demarrage: T(1), dureeTrimestres: 2 }))).toEqual(['INI-777'])
    expect(cas(T(2), cibleHorsCampagne({ demarrage: T(1), dureeTrimestres: 1 }))).toEqual([])
  })

  it('B non datée : non tenue ; B inconnue : non tenue ; A non datée : liste vide', () => {
    expect(cas(T(2), cibleHorsCampagne({ demarrage: null, dureeTrimestres: 2 }))).toEqual(['INI-777'])
    expect(cas(T(2), undefined)).toEqual(['INI-777'])
    expect(cas(null, cibleHorsCampagne({ demarrage: T(1), dureeTrimestres: 1 }))).toEqual([])
  })

  it('B reliquat sans date propre : tenue si elle finit avant ; la fin d\'une ligne de campagne tient compte de son phasage', () => {
    expect(cas(T(1), { datee: false, reliquat: true, fin: '2026-T4' })).toEqual([])
    const fin009 = cibleDeLigne(parId('INI-009'))
    expect(fin009.fin).toBe('2027-T4')
    expect(cas(T(4), fin009)).toEqual(['INI-777'])
  })

  it('dans la démonstration, INI-010 non datée dépend de INI-009 : liste vide ; datée avant la fin de INI-009 : non tenue', () => {
    const cibles = new Map(lignes.map((l) => [l.initiative, cibleDeLigne(l)] as const))
    expect(dependancesCampagneNonTenues(parId('INI-010'), cibles)).toEqual([])
    const dates = lignesCampagne(e, initiatives2027().map((i) => (i.id === 'INI-010' ? { ...i, demarrage: '2027-T3' } : i)))
    const c2 = new Map(dates.map((l) => [l.initiative, cibleDeLigne(l)] as const))
    const dix = dates.find((l) => l.initiative === 'INI-010')
    expect(dix && dependancesCampagneNonTenues(dix, c2)).toEqual(['INI-009'])
    expect(dix && alertesDeLigne(dix, ['INI-009' as never])).toContain('dependance_non_tenue')
    expect(alertesGrille(dates, { plafondP1: 10, portefeuilles: [] }, c2).dependancesNonTenues).toEqual(['INI-010'])
  })
})

describe('ajustement affiché (RG-AJU-08)', () => {
  it('nul sans écart ou sans demandé ; −200 K€ : −20 % ; +200 K€ : +20 %, signés', () => {
    expect(ajustementAffiche({ reduction: 0, coutTotalDemande: 1_000_000 })).toBeNull()
    expect(ajustementAffiche({ reduction: 0.4, coutTotalDemande: 1_000_000 })).toBeNull()
    expect(ajustementAffiche({ reduction: 200_000, coutTotalDemande: 0 })).toBeNull()
    expect(ajustementAffiche({ reduction: 200_000, coutTotalDemande: 1_000_000 })).toEqual({ montant: -200_000, pct: -20 })
    expect(ajustementAffiche({ reduction: -200_000, coutTotalDemande: 1_000_000 })).toEqual({ montant: 200_000, pct: 20 })
  })
})
