import { describe, expect, it } from 'vitest'
import { Decision, definirDocument, definirOptions, formatDocument, PerimetreRevue, UrlHttps, type DocumentDecision, type OptionId } from '../src/index.ts'
import { UrlHttps as UrlDepuisMep } from '../src/mises-en-production.ts'
import { ADR } from './fixtures/exemples.ts'

const decision = (extra: Record<string, unknown> = {}) => Decision.parse({ ...ADR, statut: 'brouillon', ...extra })

describe('schéma de décision : options, document, décideur', () => {
  it('une décision existante garde ses défauts', () => {
    const d = decision()
    expect(d.options).toEqual([])
    expect(d.compteurOptions).toBe(0)
    expect(d.optionRetenue).toBeNull()
    expect(d.document).toBeNull()
  })
  it('le décideur est un texte libre ou une personne de l’annuaire', () => {
    expect(decision({ decideur: 'comite_dsi' }).decideur).toBe('comite_dsi')
    expect(decision({ decideur: { annuaire: 'oid-1' } }).decideur).toEqual({ annuaire: 'oid-1' })
    expect(Decision.safeParse({ ...ADR, decideur: '  ' }).success).toBe(false)
  })
  it('refuse plus de 8 options et une option retenue mal formée', () => {
    const o = (n: number) => ({ id: `O${n}`, titre: `Option ${n}` })
    expect(Decision.safeParse({ ...ADR, options: [1, 2, 3, 4, 5, 6, 7, 8].map(o) }).success).toBe(true)
    expect(Decision.safeParse({ ...ADR, options: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(o) }).success).toBe(false)
    expect(Decision.safeParse({ ...ADR, optionRetenue: 'aucune' }).success).toBe(true)
    expect(Decision.safeParse({ ...ADR, optionRetenue: 'O2' }).success).toBe(true)
    expect(Decision.safeParse({ ...ADR, optionRetenue: 'X' }).success).toBe(false)
  })
  it('le périmètre est l’initiative ou 1 à 20 lots distincts', () => {
    expect(PerimetreRevue.safeParse({ portee: 'initiative' }).success).toBe(true)
    expect(PerimetreRevue.safeParse({ portee: 'lots', lots: ['INI-001-L1', 'INI-001-L2'] }).success).toBe(true)
    expect(PerimetreRevue.safeParse({ portee: 'lots', lots: [] }).success).toBe(false)
    expect(PerimetreRevue.safeParse({ portee: 'lots', lots: ['INI-001-L1', 'INI-001-L1'] }).success).toBe(false)
  })
})

describe('UrlHttps', () => {
  it('reste exportée par mises-en-production', () => expect(UrlDepuisMep).toBe(UrlHttps))
})

describe('definirOptions (RG-REV-32, 35, 36)', () => {
  it('numérote les options nouvelles et fait avancer le compteur', () => {
    const r = definirOptions(decision(), [{ titre: 'SaaS', recommandee: true }, { titre: 'Développement', resume: ' maison ' }])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.options.map((o) => [o.id, o.titre, o.resume, o.recommandee, o.demande])).toEqual([['O1', 'SaaS', '', true, null], ['O2', 'Développement', 'maison', false, null]])
    expect(r.valeur.compteurOptions).toBe(2)
  })
  it('ne réutilise jamais un identifiant retiré', () => {
    const d = decision({ options: [{ id: 'O1', titre: 'A' }, { id: 'O2', titre: 'B' }], compteurOptions: 2 })
    const r = definirOptions(d, [{ id: 'O1' as OptionId, titre: 'A' }, { titre: 'C' }])
    expect(r.ok && r.valeur.options.map((o) => o.id)).toEqual(['O1', 'O3'])
    expect(r.ok && r.valeur.compteurOptions).toBe(3)
    const retrait = definirOptions(d, [{ id: 'O1' as OptionId, titre: 'A' }])
    expect(retrait.ok && retrait.valeur.compteurOptions).toBe(2)
  })
  it('refuse deux titres identiques, sans tenir compte de la casse', () => {
    const r = definirOptions(decision(), [{ titre: 'SaaS' }, { titre: ' saas ' }])
    expect(r).toEqual({ ok: false, erreur: { code: 'option_titre_double', titre: 'saas' } })
  })
  it('refuse un titre vide, plus de 8 options, deux recommandées, un identifiant inconnu', () => {
    const code = (r: ReturnType<typeof definirOptions>) => (r.ok ? 'ok' : r.erreur.code === 'validation' ? r.erreur.detail : r.erreur.code)
    expect(code(definirOptions(decision(), [{ titre: ' ' }]))).toBe('titre_invalide')
    expect(code(definirOptions(decision(), Array.from({ length: 9 }, (_, n) => ({ titre: `T${n}` }))))).toBe('trop_d_options')
    expect(code(definirOptions(decision(), [{ titre: 'A', recommandee: true }, { titre: 'B', recommandee: true }]))).toBe('plusieurs_recommandees')
    expect(code(definirOptions(decision(), [{ id: 'O5' as OptionId, titre: 'A' }]))).toBe('option_inconnue')
  })
  it.each(['acceptee', 'rejetee'])('refuse de modifier une décision %s', (statut) => {
    expect(definirOptions(decision({ statut }), [{ titre: 'A' }])).toEqual({ ok: false, erreur: { code: 'decision_figee', id: 'ADR-034' } })
  })
  it('accepte une demande de revue avec périmètre et écart', () => {
    const demande = { perimetre: { portee: 'initiative' as const }, ecart: { montant: 120, dureeTrimestres: 2 } }
    const r = definirOptions(decision(), [{ titre: 'Plus', demande }])
    expect(r.ok && r.valeur.options[0]?.demande).toEqual(demande)
  })
})

describe('definirDocument (RG-REV-37, 38)', () => {
  const piece = { nom: 'note.pdf', chemin: 'documents/ADR-034/note.pdf', ajoutePar: 'a.durand', date: '2026-12-01' }
  const d = () => decision({ piecesJointes: [piece] })
  it('pose un lien https avec son auteur et sa date', () => {
    const r = definirDocument(d(), { nature: 'lien', url: 'https://documents.exemple.fr/note.docx', libelle: ' Note ' }, 'a.durand', '2026-12-14')
    expect(r).toEqual({ ok: true, valeur: { nature: 'lien', url: 'https://documents.exemple.fr/note.docx', libelle: 'Note', par: 'a.durand', le: '2026-12-14' } })
  })
  it('refuse une adresse non https', () => {
    expect(definirDocument(d(), { nature: 'lien', url: 'http://exemple.fr/a', libelle: 'x' }, 'a.durand', '2026-12-14')).toEqual({ ok: false, erreur: { code: 'url_invalide' } })
  })
  it('désigne une pièce déjà jointe, refuse une pièce absente', () => {
    expect(definirDocument(d(), { nature: 'fichier', chemin: piece.chemin }, 'a.durand', '2026-12-14')).toEqual({ ok: true, valeur: { nature: 'fichier', chemin: piece.chemin, par: 'a.durand', le: '2026-12-14' } })
    expect(definirDocument(d(), { nature: 'fichier', chemin: 'documents/ADR-034/autre.pdf' }, 'a.durand', '2026-12-14')).toEqual({ ok: false, erreur: { code: 'piece_inconnue', chemin: 'documents/ADR-034/autre.pdf' } })
  })
  it('refuse de changer le document d’une décision rendue', () => {
    const r = definirDocument(decision({ statut: 'acceptee', piecesJointes: [piece] }), { nature: 'fichier', chemin: piece.chemin }, 'a.durand', '2026-12-14')
    expect(r.ok === false && r.erreur.code).toBe('decision_figee')
  })
  it.each([
    ['https://exemple.fr/a/plan.PPTX?v=2#p', 'PPTX'], ['https://exemple.fr/a.docx', 'DOCX'], ['https://exemple.fr/a.xlsx', 'XLSX'], ['https://exemple.fr/a.pdf', 'PDF'], ['https://exemple.fr/wiki/page', 'LIEN'], ['https://exemple.fr', 'LIEN'],
  ])('format du lien %s', (url, format) => {
    const doc: DocumentDecision = { nature: 'lien', url: url as UrlHttps, libelle: 'x', par: 'a', le: '2026-12-14' }
    expect(formatDocument(doc)).toBe(format)
  })
  it('format d’une pièce jointe', () => {
    expect(formatDocument({ nature: 'fichier', chemin: 'documents/D/note.xlsx' as never, par: 'a', le: '2026-12-14' })).toBe('XLSX')
  })
})
