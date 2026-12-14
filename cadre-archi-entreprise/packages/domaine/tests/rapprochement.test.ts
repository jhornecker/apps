import { describe, expect, it } from 'vitest'
import {
  annulableJusquau, clePaireRapprochement, clesDecidees, doublonsInitiatives, fusionAnnulable, ideesProches, motsDe, motsLisibles, PairesRapprochement, PaireDecidee,
  type IdeeCandidate, type InitiativeDoublon,
} from '../src/index.ts'

const idee = (id: string, titre: string, enjeux: string[] = [], votes = 0, statut: IdeeCandidate['statut'] = 'a_l_etude'): IdeeCandidate => ({ id, titre, enjeux, votes, statut })

describe('rapprochement : mots', () => {
  it('racine sans accent ni pluriel, mots de plus de 3 lettres hors mots vides', () => {
    expect(motsDe('Prévenir les ruptures de stock pour les magasins')).toEqual(['preven', 'ruptur', 'stock', 'magasi'])
    expect(motsDe('Rupture et ruptures, rupture')).toEqual(['ruptur'])
    expect(motsDe('dans pour avec les')).toEqual([])
  })

  it('motsLisibles rend le mot tel qu’écrit, par racine', () => {
    const m = motsLisibles('Prévenir les Ruptures')
    expect(m.get('ruptur')).toBe('ruptures')
    expect(m.get('preven')).toBe('prévenir')
  })
})

describe('rapprochement : clés de paires', () => {
  it('le plus petit d’abord, deux ID de même type et distincts', () => {
    expect(clePaireRapprochement('IDE-010', 'IDE-009')).toEqual({ ok: true, valeur: 'IDE-009|IDE-010' })
    expect(clePaireRapprochement('INI-002', 'INI-001')).toEqual({ ok: true, valeur: 'INI-001|INI-002' })
    expect(clePaireRapprochement('IDE-001', 'IDE-001')).toMatchObject({ ok: false, erreur: { detail: 'identiques' } })
    expect(clePaireRapprochement('IDE-001', 'INI-001')).toMatchObject({ ok: false, erreur: { detail: 'id_invalide' } })
    expect(clePaireRapprochement('IDE-001', '../x')).toMatchObject({ ok: false })
  })

  it('le schéma du fichier refuse une clé hors motif ou une décision inconnue', () => {
    const paire = { decision: 'liees', par: 'a.durand', le: '2026-12-10' }
    expect(PairesRapprochement.safeParse({ 'IDE-001|IDE-002': paire }).success).toBe(true)
    expect(PairesRapprochement.safeParse({ 'IDE-001|INI-002': paire }).success).toBe(false)
    expect(PairesRapprochement.safeParse({ '../a|b': paire }).success).toBe(false)
    expect(PaireDecidee.safeParse({ ...paire, decision: 'autre' }).success).toBe(false)
    expect(clesDecidees({ 'IDE-001|IDE-002': PaireDecidee.parse(paire) }).has('IDE-001|IDE-002')).toBe(true)
  })
})

describe('rapprochement : idées proches', () => {
  const source = { id: 'IDE-001', titre: 'Prévenir les ruptures de stock', enjeux: ['ENJ-01'] }

  it('deux mots communs : très proche ; un mot et un enjeu : peu ; un mot seul : rien', () => {
    const r = ideesProches(source, [
      idee('IDE-002', 'Alerter sur les ruptures de stock magasin'),
      idee('IDE-003', 'Prévenir le réassort', ['ENJ-01']),
      idee('IDE-004', 'Prévenir le réassort'),
    ], new Set(), 4)
    expect(r.map((p) => [p.id, p.proximite])).toEqual([['IDE-002', 'tres'], ['IDE-003', 'peu']])
    expect(r[0]?.motsCommuns).toEqual(['ruptures', 'stock'])
    expect(r[1]?.enjeuxCommuns).toEqual(['ENJ-01'])
  })

  it('seulement les idées à l’étude, jamais la source, paires décidées retirées', () => {
    const cands = [idee('IDE-001', 'Prévenir les ruptures de stock'), idee('IDE-002', 'Ruptures de stock', [], 0, 'ecartee'), idee('IDE-003', 'Ruptures de stock'), idee('IDE-004', 'Ruptures de stock')]
    expect(ideesProches(source, cands, new Set(['IDE-001|IDE-003']), 4).map((p) => p.id)).toEqual(['IDE-004'])
  })

  it('ordre : mots communs, puis soutiens, puis ID ; limite', () => {
    const cands = [idee('IDE-005', 'Ruptures de stock', [], 1), idee('IDE-004', 'Ruptures de stock', [], 5), idee('IDE-006', 'Prévenir les ruptures de stock', [], 0), idee('IDE-007', 'Ruptures de stock', [], 5)]
    expect(ideesProches(source, cands, new Set(), 3).map((p) => p.id)).toEqual(['IDE-006', 'IDE-004', 'IDE-007'])
  })

  it('une source sans ID (le dépôt) n’exclut personne', () => {
    expect(ideesProches({ titre: 'Ruptures de stock', enjeux: [] }, [idee('IDE-002', 'Ruptures de stock')], new Set(['IDE-001|IDE-002']), 3)).toHaveLength(1)
  })
})

describe('rapprochement : couples d’initiatives', () => {
  const ini = (id: string, o: Partial<InitiativeDoublon> & { apps?: string[]; enjeux?: string[]; gaps?: string[] } = {}): InitiativeDoublon => ({
    id: id as never, titre: o.titre ?? 'Initiative', statut: o.statut ?? 'en_instruction', portefeuille: o.portefeuille ?? null, sponsor: o.sponsor ?? null,
    liens: [
      ...(o.apps ?? []).map((cible) => ({ type: 'touche' as const, cible, nature: 'modifie' as const })),
      ...(o.enjeux ?? []).map((cible) => ({ type: 'sert' as const, cible, couverture: null })),
      ...(o.gaps ?? []).map((cible) => ({ type: 'vise' as const, cible, niveau: 'contribue' as const })),
      ...(o.liens ?? []),
    ] as never,
    lots: o.lots ?? [],
  })

  it('deux applications, un enjeu, même portefeuille et sponsor, mots communs : très proche', () => {
    const a = ini('INI-020', { titre: 'Refonte du parcours de commande distributeurs', apps: ['APP-001', 'APP-002'], enjeux: ['ENJ-01'], portefeuille: 'vente', sponsor: 'Direction commerciale' })
    const b = ini('INI-021', { titre: 'Nouveau parcours de commande', apps: ['APP-001', 'APP-002'], enjeux: ['ENJ-01'], portefeuille: 'vente', sponsor: 'Direction commerciale' })
    const [couple] = doublonsInitiatives([b, a], new Set())
    expect(couple).toMatchObject({ cle: 'INI-020|INI-021', proximite: 'tres', score: 4 + 2 + 1 + 1 + 2 })
    expect(couple?.raisons.map((r) => r.code)).toEqual(['memes_applications', 'meme_enjeu', 'meme_portefeuille', 'meme_sponsor', 'mots_proches'])
    expect(couple?.raisons[0]?.elements).toEqual(['APP-001', 'APP-002'])
  })

  it('une application seule : sous le seuil ; avec un enjeu : peu', () => {
    expect(doublonsInitiatives([ini('INI-001', { apps: ['APP-001'], enjeux: ['ENJ-01'] }), ini('INI-002', { apps: ['APP-001'], enjeux: ['ENJ-01'] })], new Set())).toMatchObject([{ proximite: 'peu', score: 7 }])
    expect(doublonsInitiatives([ini('INI-001', { apps: ['APP-001'] }), ini('INI-002', { apps: ['APP-001'] })], new Set())).toEqual([])
  })

  it('compte les applications des lots non abandonnés', () => {
    const lot = (statut: string, cible: string) => ({ statut, liens: [{ type: 'touche', cible }] })
    const a = ini('INI-001', { lots: [lot('en_cours', 'APP-001'), lot('abandonne', 'APP-009')], enjeux: ['ENJ-01'] })
    const b = ini('INI-002', { apps: ['APP-001', 'APP-009'], enjeux: ['ENJ-01'] })
    expect(doublonsInitiatives([a, b], new Set())[0]?.raisons[0]).toEqual({ code: 'memes_applications', elements: ['APP-001'] })
  })

  it('exclut les finales, les paires décidées et les adhérences qualifiées autres que doublon', () => {
    const base = { apps: ['APP-001', 'APP-002'], enjeux: ['ENJ-01'] }
    const a = ini('INI-001', base)
    expect(doublonsInitiatives([a, ini('INI-002', { ...base, statut: 'abandonnee' }), ini('INI-003', { ...base, statut: 'cloturee' })], new Set())).toEqual([])
    expect(doublonsInitiatives([a, ini('INI-002', base)], new Set(['INI-001|INI-002']))).toEqual([])
    const adh = (q: string) => ({ liens: [{ type: 'adherence', cible: 'INI-002', qualification: q, signaux: [], score: 5, qualifiePar: 'a', date: '2026-12-01', decision: null }] as never })
    expect(doublonsInitiatives([ini('INI-001', { ...base, ...adh('voisinage') }), ini('INI-002', base)], new Set())).toEqual([])
    expect(doublonsInitiatives([ini('INI-001', { ...base, ...adh('doublon') }), ini('INI-002', base)], new Set())).toHaveLength(1)
  })

  it('ordre par score décroissant puis clé, 20 couples au plus', () => {
    const base = { apps: ['APP-001', 'APP-002'], enjeux: ['ENJ-01'] }
    const r = doublonsInitiatives([ini('INI-001', base), ini('INI-002', base), ini('INI-003', { ...base, apps: ['APP-001', 'APP-002', 'APP-003'] }), ini('INI-004', { ...base, apps: ['APP-001', 'APP-002', 'APP-003'] })], new Set())
    expect(r[0]?.cle).toBe('INI-003|INI-004')
    const beaucoup = Array.from({ length: 12 }, (_, i) => ini(`INI-${String(i + 1).padStart(3, '0')}`, base))
    expect(doublonsInitiatives(beaucoup, new Set())).toHaveLength(20)
  })
})

describe('rapprochement : délai d’annulation', () => {
  it('30 jours, date de la fusion comprise', () => {
    expect(annulableJusquau('2026-12-01')).toBe('2026-12-31')
    expect(fusionAnnulable('2026-12-01', '2026-12-31')).toBe(true)
    expect(fusionAnnulable('2026-12-01', '2027-01-01')).toBe(false)
  })
})
