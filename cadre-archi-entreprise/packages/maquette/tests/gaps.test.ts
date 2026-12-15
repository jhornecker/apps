import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Matrice = {
  groupes: { enjeu: { id: string } | null; gaps: { id: string; statut: string; priorite: string; couverture: string; sansInitiative: boolean; cellules: Record<string, string> }[] }[]
  initiatives: { id: string; statut: string; portefeuille: string | null; priorite: string }[]
  portefeuilles: string[]
  statuts: string[]
  totalInitiatives: number
  alertes: { gapsSansInitiative: string[]; initiativesSansGap: string[]; gapsSurcharges: string[] }
}

describe('faux serveur : écran Matrice des gaps', () => {
  it('le scénario montre chaque état : trois couvertures, les deux niveaux de lien, un groupe sans enjeu et les trois alertes', async () => {
    const m = await creerFauxServeur().fetcher<Matrice>('/api/matrice-gaps')
    const gaps = m.groupes.flatMap((g) => g.gaps)
    expect(new Set(gaps.map((g) => g.couverture))).toEqual(new Set(['couvert', 'partiel', 'aucune']))
    const niveaux = new Set(gaps.flatMap((g) => Object.values(g.cellules)))
    expect(niveaux).toEqual(new Set(['reduit', 'contribue']))
    expect(m.groupes.some((g) => g.enjeu === null)).toBe(true)
    expect(m.alertes.gapsSansInitiative.length).toBeGreaterThanOrEqual(2)
    expect(m.alertes.initiativesSansGap.length).toBeGreaterThanOrEqual(1)
    expect(m.alertes.gapsSurcharges).toContain('G-01')
    // Un gap résorbé sans initiative reste visible, sans alerte
    expect(gaps.some((g) => g.statut === 'resorbe' && g.couverture === 'aucune' && !m.alertes.gapsSansInitiative.includes(g.id))).toBe(true)
  })

  it('cliquer une cellule vide puis la même cellule remplie relie puis retire le lien par la vraie commande', async () => {
    const s = creerFauxServeur()
    const lier = (action: string) => s.fetcher('/api/commandes/lierInitiative', { method: 'POST', body: { id: 'INI-008', action, lien: { type: 'vise', cible: 'G-10', niveau: 'contribue' } } })
    await lier('ajouter')
    let m = await s.fetcher<Matrice>('/api/matrice-gaps')
    expect(m.groupes.flatMap((g) => g.gaps).find((g) => g.id === 'G-10')?.cellules['INI-008']).toBe('contribue')
    await lier('retirer')
    m = await s.fetcher<Matrice>('/api/matrice-gaps')
    expect(m.groupes.flatMap((g) => g.gaps).find((g) => g.id === 'G-10')?.cellules['INI-008']).toBeUndefined()
  })

  it('par défaut, seules les initiatives qui visent un gap affiché sont en colonnes ; « Tout voir » rend aussi celles qui n\'en visent aucun', async () => {
    const s = creerFauxServeur()
    const defaut = await s.fetcher<Matrice>('/api/matrice-gaps')
    const toutes = await s.fetcher<Matrice>('/api/matrice-gaps?colonnes=toutes')
    const ids = toutes.initiatives.map((i) => i.id)
    expect(toutes.totalInitiatives).toBe(ids.length)
    expect(defaut.totalInitiatives).toBe(ids.length)
    // Les initiatives sans gap (dont les deux du scénario, dans deux portefeuilles) n'apparaissent qu'avec « Tout voir »
    const sansGap = ids.filter((i) => !defaut.initiatives.some((d) => d.id === i))
    expect(sansGap).toEqual(expect.arrayContaining(['INI-001', 'INI-008']))
    for (const i of sansGap) expect(toutes.groupes.some((g) => g.gaps.some((x) => x.cellules[i] !== undefined)), i).toBe(false)
    expect(new Set(toutes.initiatives.filter((i) => sansGap.includes(i.id)).map((i) => i.portefeuille)).size).toBeGreaterThanOrEqual(2)
    expect(defaut.initiatives.every((i) => defaut.groupes.some((g) => g.gaps.some((x) => x.cellules[i.id] !== undefined)))).toBe(true)
    // Plusieurs portefeuilles, statuts et priorités pour que les filtres aient du sens
    expect(toutes.portefeuilles.length).toBeGreaterThanOrEqual(3)
    expect(new Set(toutes.initiatives.map((i) => i.statut)).size).toBeGreaterThanOrEqual(4)
    expect(new Set(toutes.initiatives.map((i) => i.priorite)).size).toBeGreaterThanOrEqual(2)
  })

  it('les filtres de colonnes (portefeuille, statut, priorité) sont appliqués par le serveur ; les alertes ne bougent pas', async () => {
    const s = creerFauxServeur()
    const base = await s.fetcher<Matrice>('/api/matrice-gaps?colonnes=toutes')
    const finance = await s.fetcher<Matrice>('/api/matrice-gaps?colonnes=toutes&portefeuilles=finance')
    expect(finance.initiatives.length).toBeGreaterThan(0)
    expect(finance.initiatives.every((i) => i.portefeuille === 'finance')).toBe(true)
    expect(finance.alertes).toEqual(base.alertes)
    expect(finance.portefeuilles).toEqual(base.portefeuilles)
    const p1 = await s.fetcher<Matrice>('/api/matrice-gaps?colonnes=toutes&priorites=p1')
    expect(p1.initiatives.length).toBeGreaterThan(0)
    expect(p1.initiatives.every((i) => i.priorite === 'p1')).toBe(true)
    const instruction = await s.fetcher<Matrice>('/api/matrice-gaps?statuts=en_instruction')
    expect(instruction.initiatives.every((i) => i.statut === 'en_instruction')).toBe(true)
    // Une case n'existe que sous une colonne affichée
    const cases = finance.groupes.flatMap((g) => g.gaps.flatMap((x) => Object.keys(x.cellules)))
    expect(cases.every((c) => finance.initiatives.some((i) => i.id === c))).toBe(true)
  })

  it('les gaps sans initiative viennent en tête de leur groupe ; l\'alerte les isole, et un gap résorbé n\'en fait pas partie', async () => {
    const s = creerFauxServeur()
    const m = await s.fetcher<Matrice>('/api/matrice-gaps')
    for (const g of m.groupes) {
      const flags = g.gaps.map((x) => x.sansInitiative)
      expect(flags, g.enjeu?.id ?? 'sans enjeu').toEqual([...flags].sort((a, b) => Number(b) - Number(a)))
    }
    expect(m.groupes.flatMap((g) => g.gaps).filter((x) => x.sansInitiative).map((x) => x.id).sort()).toEqual([...m.alertes.gapsSansInitiative].sort())
    const seuls = await s.fetcher<Matrice>('/api/matrice-gaps?portee=non_traites')
    expect(seuls.groupes.flatMap((g) => g.gaps).map((x) => x.id).sort()).toEqual([...m.alertes.gapsSansInitiative].sort())
    expect(seuls.groupes.flatMap((g) => g.gaps).every((x) => x.sansInitiative && x.couverture === 'aucune')).toBe(true)
    // Aucun gap affiché n'a d'initiative, mais les colonnes restent celles qui visent un gap suivi (pour pouvoir en lier un) ; « Tout voir » rend toutes
    expect(seuls.initiatives.map((i) => i.id).sort()).toEqual(m.initiatives.map((i) => i.id).sort())
    const seulsEtToutes = await s.fetcher<Matrice>('/api/matrice-gaps?portee=non_traites&colonnes=toutes')
    expect(seulsEtToutes.initiatives.length).toBe(seulsEtToutes.totalInitiatives)
    // Alertes inchangées par la portée
    expect(seuls.alertes).toEqual(m.alertes)
  })

  it('demandé en « visees », seuls les gaps visés par une initiative restent en lignes, et leurs enjeux', async () => {
    const s = creerFauxServeur()
    const m = await s.fetcher<Matrice>('/api/matrice-gaps?colonnes=visees')
    const gaps = m.groupes.flatMap((g) => g.gaps)
    expect(gaps.length).toBeGreaterThan(0)
    expect(gaps.every((x) => Object.keys(x.cellules).length > 0 || m.initiatives.length === 0)).toBe(true)
    expect(gaps.some((x) => x.id === 'G-16')).toBe(false)
  })

  it('un lien manuel posé sous « Tout voir » apparaît ensuite en colonne par défaut et traite le gap', async () => {
    const s = creerFauxServeur()
    const avant = await s.fetcher<Matrice>('/api/matrice-gaps?colonnes=toutes')
    const gap = avant.alertes.gapsSansInitiative[0] as string
    const libre = avant.initiatives.find((i) => !(avant.groupes.some((g) => g.gaps.some((x) => x.cellules[i.id] !== undefined))))
    expect(libre).toBeDefined()
    await s.fetcher('/api/commandes/lierInitiative', { method: 'POST', body: { id: libre?.id, action: 'ajouter', lien: { type: 'vise', cible: gap, niveau: 'reduit' } } })
    const apres = await s.fetcher<Matrice>('/api/matrice-gaps')
    expect(apres.initiatives.map((i) => i.id)).toContain(libre?.id)
    const ligne = apres.groupes.flatMap((g) => g.gaps).find((x) => x.id === gap)
    expect(ligne).toMatchObject({ couverture: 'couvert', sansInitiative: false })
    expect(apres.alertes.gapsSansInitiative).not.toContain(gap)
  })

  it('refuse les critères inconnus ou invalides (400) et laisse lire le lecteur', async () => {
    const s = creerFauxServeur()
    for (const q of ['colonnes=x', 'portee=x', 'tri=titre', 'statuts=nimporte', 'priorites=p9', 'portefeuilles=A%20B']) {
      await expect(s.fetcher(`/api/matrice-gaps?${q}`), q).rejects.toMatchObject({ statusCode: 400 })
    }
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/matrice-gaps?portee=non_traites')).resolves.toBeDefined()
  })
})
