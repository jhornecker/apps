import { describe, expect, it } from 'vitest'
import {
  affinite, basculerSoutien, echeanceIdee, expirationAnnoncee, ideesAExpirer, REGLAGES_IDEES_PAR_DEFAUT, ReglagesIdees, comparerMatchs, comparerPile, contexteAffinite, coupleAutorise, enjeuxDeIdee, FICHIERS_NON_EXPORTES, IdeesPassees, Idee, IdeId, initialesDeTitre,
  ligneDeCarte, MotifEcart, ReactionsIdees, sansIdeationVide, statutsDe, transitionsPossibles, typeDepuisId, verifierTransition,
} from '../src/index.ts'
import { IDEE } from './fixtures/exemples.ts'

describe('idée : schéma', () => {
  it('l’ID est IDE-NNN et se reconnaît comme une idée', () => {
    expect(IdeId.safeParse('IDE-007').success).toBe(true)
    expect(IdeId.safeParse('IDE-7').success).toBe(false)
    expect(typeDepuisId('IDE-007')).toBe('idee')
  })

  it('seul le titre est obligatoire (RG-IDE-01) : titre de 3 à 200 caractères', () => {
    const minimale = { id: 'IDE-001', type: 'idee', statut: 'a_l_etude', titre: 'Une idée', creeLe: '2026-12-01', creePar: 'c.lefevre', modifieLe: '2026-12-01', modifiePar: 'c.lefevre' }
    expect(Idee.safeParse(minimale).success).toBe(true)
    expect(Idee.parse(minimale)).toMatchObject({ visuel: null, gains: null, portefeuille: null, incorporation: null, ecart: null, archive: null, corps: '', liens: [] })
    expect(Idee.safeParse({ ...minimale, titre: 'ab' }).success).toBe(false)
    expect(Idee.safeParse({ ...minimale, titre: 'x'.repeat(201) }).success).toBe(false)
    expect(Idee.safeParse({ ...minimale, corps: 'x'.repeat(5001) }).success).toBe(false)
  })

  it('refuse un champ inconnu, un gain négatif, une url non https, plus de 5 enjeux, un lien autre que sert', () => {
    expect(Idee.safeParse({ ...IDEE, surprise: 1 }).success).toBe(false)
    expect(Idee.safeParse({ ...IDEE, gains: { texte: null, montantAnnuel: -1 } }).success).toBe(false)
    expect(Idee.safeParse({ ...IDEE, liensDocuments: [{ libelle: 'x', url: 'http://exemple.fr' }] }).success).toBe(false)
    const six = ['ENJ-01', 'ENJ-02', 'ENJ-03', 'ENJ-04', 'ENJ-05', 'ENJ-06'].map((cible) => ({ type: 'sert', cible }))
    expect(Idee.safeParse({ ...IDEE, liens: six }).success).toBe(false)
    expect(Idee.safeParse({ ...IDEE, liens: [{ type: 'porte_sur', cible: 'APP-001' }] }).success).toBe(false)
  })

  it('le visuel est un chemin de pièce jointe, sans remontée de répertoire', () => {
    expect(Idee.safeParse({ ...IDEE, visuel: { chemin: 'documents/IDE-007/visuel.png' } }).success).toBe(true)
    expect(Idee.safeParse({ ...IDEE, visuel: { chemin: 'documents/../secret.png' } }).success).toBe(false)
  })

  it('les motifs d’écart sont des codes neutres', () => {
    expect(MotifEcart.options).toEqual(['deja_couvert', 'hors_perimetre', 'pas_prioritaire', 'trop_flou', 'autre'])
  })

  it('une idée sert un enjeu, jamais autre chose', () => {
    expect(coupleAutorise('idee', 'sert', 'enjeu')).toBe(true)
    expect(coupleAutorise('idee', 'sert', 'initiative')).toBe(false)
    expect(coupleAutorise('initiative', 'sert', 'enjeu')).toBe(true)
    expect(enjeuxDeIdee(Idee.parse(IDEE))).toEqual(['ENJ-02'])
  })

  it('le champ role d’un commentaire n’existe que pour architecte et gouvernance', () => {
    expect(Idee.safeParse({ ...IDEE, commentaires: [{ auteur: 'x', date: '2026-12-01', source: 'manuel', texte: 't', role: 'lecteur' }] }).success).toBe(false)
  })
})

describe('idée : cycle de vie', () => {
  it('à l’étude → incorporée ou écartée ; un écart se défait ; une idée incorporée ne revient pas à l’étude directement', () => {
    expect(statutsDe('idee')).toEqual(['a_l_etude', 'incorporee', 'ecartee', 'archivee'])
    expect(transitionsPossibles('idee', 'a_l_etude')).toContain('incorporee')
    expect(transitionsPossibles('idee', 'ecartee')).toContain('a_l_etude')
    expect(verifierTransition('idee', 'incorporee', 'a_l_etude').ok).toBe(false)
    expect(verifierTransition('idee', 'incorporee', 'ecartee').ok).toBe(false)
  })
})

describe('idée : fichiers de réactions', () => {
  it('reactions.json : soutiens par idée, 2 000 idées au plus ; un identifiant inconnu est refusé', () => {
    expect(ReactionsIdees.safeParse({ 'IDE-007': { votes: ['c.lefevre', 'm.pinel'] } }).success).toBe(true)
    expect(ReactionsIdees.safeParse({ 'INI-007': { votes: [] } }).success).toBe(false)
    expect(ReactionsIdees.safeParse({ 'IDE-007': { votes: ['a b'] } }).success).toBe(false)
    expect(ReactionsIdees.safeParse({ 'IDE-007': { votes: [], surprise: 1 } }).success).toBe(false)
    const trop = Object.fromEntries(Array.from({ length: 2001 }, (_, i) => [`IDE-${String(i + 1).padStart(4, '0')}`, { votes: [] }]))
    expect(ReactionsIdees.safeParse(trop).success).toBe(false)
  })

  it('idees-passees.json : par personne, et exclu de l’export (donnée privée)', () => {
    expect(IdeesPassees.safeParse({ 'c.lefevre': ['IDE-004'] }).success).toBe(true)
    expect(IdeesPassees.safeParse({ 'c.lefevre': ['INI-004'] }).success).toBe(false)
    expect(FICHIERS_NON_EXPORTES).toContain('parametrage/idees-passees.json')
  })

  it('le soutien bascule : un double appel est un retrait (RG-IDE-21)', () => {
    const un = basculerSoutien([], 'c.lefevre')
    expect(un).toEqual({ votes: ['c.lefevre'], aVote: true })
    expect(basculerSoutien(un.votes, 'c.lefevre')).toEqual({ votes: [], aVote: false })
    expect(basculerSoutien(un.votes, 'm.pinel').votes).toEqual(['c.lefevre', 'm.pinel'])
  })
})

describe('idée : champs omis du fichier tant qu’ils sont nuls', () => {
  it('ideeOrigine de l’initiative, visuel, gains, incorporation, archive et écart', () => {
    expect(sansIdeationVide({ type: 'initiative', ideeOrigine: null, titre: 't' })).toEqual({ type: 'initiative', titre: 't' })
    expect(sansIdeationVide({ type: 'initiative', ideeOrigine: 'IDE-007' })).toEqual({ type: 'initiative', ideeOrigine: 'IDE-007' })
    expect(sansIdeationVide({ type: 'idee', visuel: null, gains: null, incorporation: null, archive: null, ecart: null, titre: 't', portefeuille: null }))
      .toEqual({ type: 'idee', titre: 't', portefeuille: null })
    expect(sansIdeationVide({ type: 'regle', visuel: null })).toEqual({ type: 'regle', visuel: null })
  })
})

describe('matcher : ligne de carte, tuile, pile', () => {
  it('la ligne est la première phrase, 140 caractères au plus', () => {
    expect(ligneDeCarte('Prévoir à J+3, par magasin. Et la suite.')).toBe('Prévoir à J+3, par magasin.')
    expect(ligneDeCarte('')).toBe('')
    expect(ligneDeCarte('**Gras** et [lien](https://x.fr) sans point final')).toBe('Gras et lien sans point final')
    const longue = ligneDeCarte('a'.repeat(300))
    expect(longue).toHaveLength(140)
    expect(longue.endsWith('…')).toBe(true)
  })

  it('les initiales de la tuile neutre : deux lettres au plus', () => {
    expect(initialesDeTitre('Prévenir les ruptures')).toBe('PL')
    expect(initialesDeTitre('Chatbot')).toBe('C')
    expect(initialesDeTitre('  « Étude »')).toBe('É')
  })

  it('la pile : les plus soutenues, puis les plus récentes, puis l’ID', () => {
    const idees = [
      { id: 'IDE-001', votes: 1, deposeeLe: '2026-12-01' }, { id: 'IDE-002', votes: 5, deposeeLe: '2026-11-01' },
      { id: 'IDE-003', votes: 1, deposeeLe: '2026-12-05' }, { id: 'IDE-004', votes: 1, deposeeLe: '2026-12-05' },
    ]
    expect([...idees].sort(comparerPile).map((i) => i.id)).toEqual(['IDE-002', 'IDE-003', 'IDE-004', 'IDE-001'])
  })
})

describe('affinité (Q4, LLD § 5.2)', () => {
  const idee = (enjeux: string[], portefeuille: string | null) => ({ liens: enjeux.map((cible) => ({ type: 'sert' as const, cible, couverture: null })), portefeuille }) as never
  const moi = contexteAffinite([idee(['ENJ-02'], null)], ['commerce'])

  it('deux enjeux et un portefeuille, un enjeu et le portefeuille à vous : 2 ÷ 3 = 67 %', () => {
    expect(affinite(idee(['ENJ-02', 'ENJ-09'], 'commerce'), moi)).toBe(67)
  })
  it('tout en commun : 100 % ; un élément sur deux : 50 %', () => {
    expect(affinite(idee(['ENJ-02'], 'commerce'), moi)).toBe(100)
    expect(affinite(idee(['ENJ-02'], 'supply'), moi)).toBe(50)
  })
  it('rien en commun, ou aucun élément : « — » (nul)', () => {
    expect(affinite(idee(['ENJ-09'], 'supply'), moi)).toBeNull()
    expect(affinite(idee([], null), moi)).toBeNull()
  })
  it('un portefeuille sans enjeu : tout ou rien', () => {
    expect(affinite(idee([], 'commerce'), moi)).toBe(100)
  })
  it('« Mes matchs » : affinité, puis votes, puis ID ; sans affinité en dernier', () => {
    const l = [
      { id: 'IDE-003', affinite: null, votes: 9 }, { id: 'IDE-002', affinite: 50, votes: 1 },
      { id: 'IDE-001', affinite: 50, votes: 4 }, { id: 'IDE-004', affinite: 92, votes: 0 },
    ]
    expect([...l].sort(comparerMatchs).map((m) => m.id)).toEqual(['IDE-004', 'IDE-001', 'IDE-002', 'IDE-003'])
  })
})

describe('durée de vie des idées (I5, § 5 bis.2)', () => {
  const idee = (creeLe: string, extra: Record<string, unknown> = {}) => ({ statut: 'a_l_etude' as const, creeLe, repriseLe: null, ...extra })
  const r30 = { dureeVieJours: 30, rappelJours: 5 }

  it('réglages : 180 et 14 par défaut ; 30 à 730 ou 0 ; rappel 1 à 60 ; rien d’autre', () => {
    expect(ReglagesIdees.parse({})).toEqual({ dureeVieJours: 180, rappelJours: 14 })
    expect(REGLAGES_IDEES_PAR_DEFAUT).toEqual({ dureeVieJours: 180, rappelJours: 14 })
    for (const ok of [0, 30, 730]) expect(ReglagesIdees.safeParse({ dureeVieJours: ok }).success, String(ok)).toBe(true)
    for (const ko of [-1, 1, 29, 731, 90.5]) expect(ReglagesIdees.safeParse({ dureeVieJours: ko }).success, String(ko)).toBe(false)
    for (const ok of [1, 60]) expect(ReglagesIdees.safeParse({ rappelJours: ok }).success, String(ok)).toBe(true)
    for (const ko of [0, 61]) expect(ReglagesIdees.safeParse({ rappelJours: ko }).success, String(ko)).toBe(false)
    expect(ReglagesIdees.safeParse({ autre: 1 }).success).toBe(false)
  })

  it('l’échéance part du dépôt, ou de la reprise ; sans limite, ou hors étude : aucune', () => {
    expect(echeanceIdee(idee('2026-11-01'), r30)).toBe('2026-12-01')
    expect(echeanceIdee(idee('2026-11-01', { repriseLe: '2026-12-10' }), r30)).toBe('2027-01-09')
    expect(echeanceIdee(idee('2026-11-01'), { dureeVieJours: 0, rappelJours: 5 })).toBeNull()
    for (const statut of ['incorporee', 'ecartee', 'archivee'] as const) expect(echeanceIdee(idee('2026-11-01', { statut }), r30)).toBeNull()
  })

  it('« expire le » : dans les rappel_jours derniers jours seulement, échéance comprise', () => {
    const i = idee('2026-11-01')
    expect(expirationAnnoncee(i, r30, '2026-11-25')).toBeNull()
    expect(expirationAnnoncee(i, r30, '2026-11-26')).toBe('2026-12-01')
    expect(expirationAnnoncee(i, r30, '2026-12-01')).toBe('2026-12-01')
  })

  it('à expirer : échéance strictement passée, à l’étude seulement', () => {
    const idees = [
      { id: 'IDE-001', ...idee('2026-11-01') }, { id: 'IDE-002', ...idee('2026-11-02') }, { id: 'IDE-003', ...idee('2026-11-01', { statut: 'ecartee' }) },
      { id: 'IDE-004', ...idee('2026-10-01', { repriseLe: '2026-11-25' }) },
    ]
    expect(ideesAExpirer(idees, r30, '2026-12-01').map((i) => i.id)).toEqual([])
    expect(ideesAExpirer(idees, r30, '2026-12-02').map((i) => i.id)).toEqual(['IDE-001'])
    expect(ideesAExpirer(idees, r30, '2026-12-03').map((i) => i.id)).toEqual(['IDE-001', 'IDE-002'])
    expect(ideesAExpirer(idees, { dureeVieJours: 0, rappelJours: 5 }, '2030-01-01')).toEqual([])
  })

  it('fusion (idée et initiative) est omis tant que nul', () => {
    expect(sansIdeationVide({ type: 'idee', fusion: null, titre: 'x' })).toEqual({ type: 'idee', titre: 'x' })
    expect(sansIdeationVide({ type: 'idee', fusion: { dans: 'IDE-001' } })).toEqual({ type: 'idee', fusion: { dans: 'IDE-001' } })
    expect(sansIdeationVide({ type: 'initiative', ideeOrigine: null, fusion: null })).toEqual({ type: 'initiative' })
  })

  it('fusion d’une idée : cohérente avec le statut archivé et le motif fusion', () => {
    const base = { id: 'IDE-002', type: 'idee', titre: 'Une idée', creeLe: '2026-12-01', creePar: 'c.lefevre', modifieLe: '2026-12-01', modifiePar: 'c.lefevre' }
    const fusion = { dans: 'IDE-001', par: 'a.durand', le: '2026-12-10', soutiensAjoutes: ['u-1'], enjeuxAjoutes: ['ENJ-02'] }
    const archive = { motif: 'fusion', statutAvant: 'a_l_etude', par: 'a.durand', le: '2026-12-10' }
    expect(Idee.safeParse({ ...base, statut: 'archivee', archive, fusion }).success).toBe(true)
    expect(Idee.safeParse({ ...base, statut: 'a_l_etude', archive: null, fusion }).success).toBe(false)
    expect(Idee.safeParse({ ...base, statut: 'archivee', archive }).success).toBe(false)
    expect(Idee.safeParse({ ...base, statut: 'archivee', archive: { ...archive, motif: 'manuel' }, fusion }).success).toBe(false)
    expect(Idee.safeParse({ ...base, statut: 'archivee', archive, fusion: { ...fusion, enjeuxAjoutes: Array.from({ length: 6 }, (_, i) => `ENJ-0${i}`) } }).success).toBe(false)
    expect(Idee.parse({ ...base, statut: 'a_l_etude' }).fusion).toBeNull()
  })

  it('repriseLe est omis du fichier tant que nul', () => {
    expect(sansIdeationVide({ type: 'idee', repriseLe: null, titre: 'x' })).toEqual({ type: 'idee', titre: 'x' })
    expect(sansIdeationVide({ type: 'idee', repriseLe: '2026-12-01' })).toEqual({ type: 'idee', repriseLe: '2026-12-01' })
  })
})
