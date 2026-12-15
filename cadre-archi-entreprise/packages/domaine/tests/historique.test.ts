import { describe, expect, it } from 'vitest'
import {
  ACTIONS_BUDGET, RepereSaisie, changementsEntete, changementsSuivis, CHAMPS_SUIVIS, Exercice, Initiative, lignesHistorique, NoteModification, resumerValeur, transitionDe,
  type Objet, type TransitionObjet,
} from '../src/index.ts'
import { EXERCICE, INITIATIVE } from './fixtures/exemples.ts'

const ini = (extra: Record<string, unknown> = {}): Initiative => Initiative.parse({ ...INITIATIVE, ...extra })
const exe = (extra: Record<string, unknown> = {}): Exercice => Exercice.parse({ ...EXERCICE, ...extra })
const transition = (avant: Objet, apres: Objet, extra: Partial<TransitionObjet> = {}): TransitionObjet => ({
  instant: '2027-01-09T11:04:00.000Z', auteur: 'c.lemaire', horsApplication: false, note: null, avant, apres, ...extra,
})
const PORTEFEUILLES = (data: number, digital: number) => [
  { portefeuille: 'data', enveloppe: data },
  { portefeuille: 'digital', enveloppe: digital },
]

describe('NoteModification : source (UX-E13-L3)', () => {
  it('une note d\'avant se relit avec une source nulle', () => {
    expect(NoteModification.parse({ action: 'noterValeur', canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-4' }).source).toBeNull()
  })
  it('une note porte le genre et le nom de la source, jamais son texte', () => {
    const doc = NoteModification.parse({ action: 'noterValeur', canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-4', source: { genre: 'document', nom: 'CR comité.docx' } })
    expect(doc.source).toEqual({ genre: 'document', nom: 'CR comité.docx' })
    expect(NoteModification.parse({ action: 'noterValeur', source: { genre: 'qualification', nom: null } }).source).toEqual({ genre: 'qualification', nom: null })
    expect(NoteModification.safeParse({ action: 'noterValeur', source: { genre: 'qualification', nom: null, texte: 'x' } }).success).toBe(false)
    expect(NoteModification.safeParse({ action: 'noterValeur', source: { genre: 'mail', nom: null } }).success).toBe(false)
    expect(NoteModification.safeParse({ action: 'noterValeur', source: { genre: 'document', nom: 'x'.repeat(121) } }).success).toBe(false)
  })
})

describe('NoteModification : canal et saisie (UX-E13-L1)', () => {
  it('une note d\'avant se relit avec canal et saisie nuls', () => {
    expect(NoteModification.parse({ action: 'definirPriorite' })).toMatchObject({ canal: null, saisie: null, source: null })
  })
  it('une note de l\'assistant porte le canal et le repère de la saisie', () => {
    expect(NoteModification.parse({ action: 'definirPriorite', canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-3' })).toMatchObject({ canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-3' })
  })
  it('refuse un canal inconnu et un repère libre', () => {
    expect(NoteModification.safeParse({ action: 'definirPriorite', canal: 'mail' }).success).toBe(false)
    for (const repere of ['PRO-3', 'CNV-0123456789ab', '../CNV-0123456789ab.PRO-3', 'CNV-0123456789ab.PRO-3/x', 'texte libre']) expect(RepereSaisie.safeParse(repere).success).toBe(false)
  })
})

describe('NoteModification', () => {
  it('accepte une action en camelCase, un motif borné et un snapshot CLI-AAAA-NN', () => {
    expect(NoteModification.parse({ action: 'restaurerSnapshot', snapshot: 'CLI-2027-03' })).toEqual({ action: 'restaurerSnapshot', motif: null, snapshot: 'CLI-2027-03', canal: null, saisie: null, source: null })
    expect(NoteModification.parse({ action: 'reduireCoutTotal', motif: 'Lot 3 décalé en 2028' }).snapshot).toBeNull()
  })
  it('refuse une action invalide, un motif trop long ou vide et un snapshot hors motif', () => {
    expect(NoteModification.safeParse({ action: 'Restaurer' }).success).toBe(false)
    expect(NoteModification.safeParse({ action: 'ab' }).success).toBe(false)
    expect(NoteModification.safeParse({ action: '../x' }).success).toBe(false)
    expect(NoteModification.safeParse({ action: 'definirPriorite', motif: 'x'.repeat(501) }).success).toBe(false)
    expect(NoteModification.safeParse({ action: 'definirPriorite', motif: '   ' }).success).toBe(false)
    expect(NoteModification.safeParse({ action: 'definirPriorite', snapshot: 'CLI-27-3' }).success).toBe(false)
    expect(NoteModification.safeParse({ action: 'definirPriorite', extra: 1 }).success).toBe(false)
  })
})

describe('RG-HIS-01 : transition', () => {
  it('prend l\'instant, l\'auteur et la note de la version archivée ; une version hors application n\'a jamais de note', () => {
    const a = ini()
    const b = ini({ priorite: 'p1' })
    const note = { action: 'definirPriorite', motif: null, snapshot: null, canal: null, saisie: null, source: null }
    expect(transitionDe({ date: '2027-01-09T11:04:00.000Z', auteur: 'c.lemaire', horsApplication: false, note }, a, b)).toEqual({
      instant: '2027-01-09T11:04:00.000Z', auteur: 'c.lemaire', horsApplication: false, note, avant: a, apres: b,
    })
    expect(transitionDe({ date: '2027-01-09T11:04:00.000Z', auteur: 'inconnu', horsApplication: true, note }, a, b).note).toBeNull()
  })
})

describe('RG-HIS-02 et RG-HIS-03 : changements suivis', () => {
  it('étalement null → { EXE-2027, 584 000 } : une ligne, résumée au build', () => {
    const l = changementsSuivis('initiative', ini({ etalement: null }), ini({ etalement: { exercice: 'EXE-2027', build: 584_000 } }))
    expect(l).toEqual([{ champ: 'etalement', cle: null, avant: null, apres: 584_000 }])
  })
  it('priorité p2 → p1', () => {
    expect(changementsSuivis('initiative', ini({ priorite: 'p2' }), ini({ priorite: 'p1' }))).toEqual([{ champ: 'priorite', cle: null, avant: 'p2', apres: 'p1' }])
  })
  it('réduction : coutTotalAlloue 1 000 000 → 800 000', () => {
    expect(changementsSuivis('initiative', ini({ coutTotalAlloue: 1_000_000 }), ini({ coutTotalAlloue: 800_000 }))).toEqual([{ champ: 'coutTotalAlloue', cle: null, avant: 1_000_000, apres: 800_000 }])
  })
  it('sous-enveloppes : somme des montants saisis (640 000 → 680 000)', () => {
    const avant = ini({ sousEnveloppes: [{ montant: 480_000, source: 'interne' }, { montant: 160_000, source: 'externe' }] })
    const apres = ini({ sousEnveloppes: [{ montant: 480_000, source: 'interne' }, { montant: 200_000, source: 'externe' }] })
    expect(changementsSuivis('initiative', avant, apres)).toEqual([{ champ: 'sousEnveloppes', cle: null, avant: 640_000, apres: 680_000 }])
  })
  it('run : montant annuel ; nul → 45 000', () => {
    expect(changementsSuivis('initiative', ini(), ini({ run: { annuel: 45_000 } }))).toEqual([{ champ: 'run', cle: null, avant: null, apres: 45_000 }])
  })
  it('transverses d\'initiative : dépliées par code', () => {
    expect(changementsSuivis('initiative', ini({ transversesPct: { pmo: 2 } }), ini({ transversesPct: { pmo: 4, data: 1 } }))).toEqual([
      { champ: 'transversesPct', cle: 'data', avant: null, apres: 1 },
      { champ: 'transversesPct', cle: 'pmo', avant: 2, apres: 4 },
    ])
  })
  it('transfert : portefeuilles data 600 000 → 550 000 et digital 900 000 → 950 000, deux lignes par code', () => {
    const l = changementsSuivis('exercice', exe({ portefeuilles: PORTEFEUILLES(600_000, 900_000) }), exe({ portefeuilles: PORTEFEUILLES(550_000, 950_000) }))
    expect(l).toEqual([
      { champ: 'enveloppe', cle: 'data', avant: 600_000, apres: 550_000 },
      { champ: 'enveloppe', cle: 'digital', avant: 900_000, apres: 950_000 },
    ])
  })
  it('portefeuille ajouté : une ligne d\'enveloppe, les sous-champs nuls des deux côtés ne font pas de ligne ; retiré : apres nul', () => {
    const avant = exe({ portefeuilles: PORTEFEUILLES(600_000, 900_000) })
    const apres = exe({ portefeuilles: [...PORTEFEUILLES(600_000, 900_000), { portefeuille: 'socle', enveloppe: 200_000 }] })
    expect(changementsSuivis('exercice', avant, apres)).toEqual([{ champ: 'enveloppe', cle: 'socle', avant: null, apres: 200_000 }])
    expect(changementsSuivis('exercice', apres, avant)).toEqual([{ champ: 'enveloppe', cle: 'socle', avant: 200_000, apres: null }])
    const sansValeur = exe({ portefeuilles: [...PORTEFEUILLES(600_000, 900_000), { portefeuille: 'socle', enveloppe: null }] })
    expect(changementsSuivis('exercice', avant, sansValeur)).toEqual([])
  })
  it('la photo des TJM (tjmFige) est un champ suivi : posée par la clôture, retirée par « hériter du Paramétrage »', () => {
    const avant = exe()
    const apres = exe({ tjmFige: { global: { interne: 700, externe: null }, portefeuilles: {}, equipes: {}, le: '2027-12-31T10:00:00.000Z', raison: 'cloture' } })
    expect(changementsSuivis('exercice', avant, apres).map((c) => c.champ)).toEqual(['tjmFige'])
    expect(changementsSuivis('exercice', apres, avant).map((c) => c.champ)).toEqual(['tjmFige'])
    // Résumé par la raison de la photo, jamais un objet brut ni `null`.
    expect(changementsSuivis('exercice', avant, apres)).toEqual([{ champ: 'tjmFige', cle: null, avant: null, apres: 'cloture' }])
    expect(resumerValeur('tjmFige', apres.tjmFige)).toBe('cloture')
    expect(resumerValeur('tjmFige', null)).toBeNull()
    expect(ACTIONS_BUDGET).toContain('heriterTjmExercice')
  })
  it('transverses d\'exercice : une ligne par code et sous-champ (pourcentage, capacité, active)', () => {
    const avant = exe()
    const apres = exe({ transverses: avant.transverses.map((t) => (t.code === 'pmo' ? { ...t, pourcentage: 4, active: false } : t)) })
    expect(changementsSuivis('exercice', avant, apres)).toEqual([
      { champ: 'pourcentage', cle: 'pmo', avant: 2, apres: 4 },
      { champ: 'active', cle: 'pmo', avant: true, apres: false },
    ])
  })
  it('champs simples de l\'exercice, dans l\'ordre de CHAMPS_SUIVIS', () => {
    const l = changementsSuivis('exercice', exe(), exe({ enveloppe: 7_000_000, statut: 'clos', debutMois: 4 }))
    expect(l.map((x) => x.champ)).toEqual(['statut', 'enveloppe', 'debutMois'])
    expect(CHAMPS_SUIVIS.exercice.indexOf('statut')).toBeLessThan(CHAMPS_SUIVIS.exercice.indexOf('enveloppe'))
  })
  it('champ non suivi (titre, corps) : aucune ligne', () => {
    expect(changementsSuivis('initiative', ini(), ini({ titre: 'Autre titre', corps: 'x' }))).toEqual([])
  })
  it('resumerValeur : une personne désignée par l\'annuaire se résume par son identifiant', () => {
    expect(resumerValeur('porteur', { annuaire: 'u-lea' })).toBe('u-lea')
    expect(resumerValeur('porteur', { annuaire: 42 })).toBeNull()
    // Membres d'une instance : textes libres et références d'annuaire, triés (suite de l'annuaire partout).
    expect(resumerValeur('membres', ['k.leroy', { annuaire: 'u-lea' }])).toBe('k.leroy,u-lea')
    expect(resumerValeur('membres', [])).toBeNull()
    expect(resumerValeur('membres', [{ annuaire: 42 }])).toBeNull()
  })
  it('resumerValeur : jamais d\'objet brut', () => {
    expect(resumerValeur('sousEnveloppes', [])).toBe(0)
    expect(resumerValeur('sousEnveloppes', [{ montant: 10 }, { montant: 5 }])).toBe(15)
    expect(resumerValeur('etalement', null)).toBeNull()
    expect(resumerValeur('etalement', { exercice: 'EXE-2027', build: 5 })).toBe(5)
    expect(resumerValeur('run', { annuel: -3 })).toBe(-3)
    expect(resumerValeur('run', null)).toBeNull()
    expect(resumerValeur('priorite', 'p1')).toBe('p1')
    expect(resumerValeur('actif', true)).toBe(true)
    expect(resumerValeur('x', null)).toBeNull()
    expect(resumerValeur('x', { a: 1 })).toBeNull()
    expect(resumerValeur('x', [1, 2])).toBeNull()
  })
})

describe('RG-HIS-04 : lignes de la campagne', () => {
  const note = { action: 'reduireCoutTotal', motif: 'Lot 3 décalé en 2028', snapshot: null, canal: null, saisie: null, source: null }
  it('réduction avec note : une ligne, motif porté ; hors application : note nulle', () => {
    const l = lignesHistorique([transition(ini({ coutTotalAlloue: 1_000_000 }), ini({ coutTotalAlloue: 800_000 }), { note })])
    expect(l).toHaveLength(1)
    expect(l[0]).toMatchObject({ objet: 'INI-009', typeObjet: 'initiative', champ: 'coutTotalAlloue', avant: 1_000_000, apres: 800_000, note, horsApplication: false, auteur: 'c.lemaire' })
    const hors = lignesHistorique([transition(ini({ priorite: 'p2' }), ini({ priorite: 'p1' }), { auteur: 'inconnu', horsApplication: true })])
    expect(hors[0]).toMatchObject({ horsApplication: true, note: null })
  })
  it('tri : instant décroissant, puis ID d\'objet (INI-009 avant INI-010), puis transition la plus récente, puis ordre des champs', () => {
    const t = [
      transition(ini({ id: 'INI-010', priorite: 'p3' }), ini({ id: 'INI-010', priorite: 'p2' }), { instant: '2027-01-09T11:00:00.000Z' }),
      transition(ini({ priorite: 'p3' }), ini({ priorite: 'p2' }), { instant: '2027-01-09T11:00:00.000Z' }),
      transition(ini({ priorite: 'p2' }), ini({ priorite: 'p1' }), { instant: '2027-01-09T11:00:00.000Z' }),
      transition(exe(), exe({ enveloppe: 1 }), { instant: '2027-01-10T08:00:00.000Z' }),
    ]
    const l = lignesHistorique(t)
    expect(l.map((x) => [x.instant.slice(0, 13), x.objet, x.champ, x.apres])).toEqual([
      ['2027-01-10T08', 'EXE-2027', 'enveloppe', 1],
      ['2027-01-09T11', 'INI-009', 'priorite', 'p1'],
      ['2027-01-09T11', 'INI-009', 'priorite', 'p2'],
      ['2027-01-09T11', 'INI-010', 'priorite', 'p2'],
    ])
  })
  it('filtres : depuis (exclu), objet, auteur', () => {
    const t = [
      transition(ini({ priorite: 'p3' }), ini({ priorite: 'p2' }), { instant: '2027-01-09T11:00:00.000Z', auteur: 'a.durand' }),
      transition(ini({ priorite: 'p2' }), ini({ priorite: 'p1' }), { instant: '2027-01-10T11:00:00.000Z', auteur: 'c.lemaire' }),
      transition(exe(), exe({ enveloppe: 1 }), { instant: '2027-01-11T11:00:00.000Z', auteur: 'c.lemaire' }),
    ]
    expect(lignesHistorique(t, { depuis: '2027-01-10T11:00:00.000Z' }).map((x) => x.objet)).toEqual(['EXE-2027'])
    expect(lignesHistorique(t, { objet: 'INI-009' })).toHaveLength(2)
    expect(lignesHistorique(t, { auteur: 'a.durand' })).toHaveLength(1)
    expect(lignesHistorique(t, { auteur: 'x' })).toEqual([])
  })
  it('un objet non suivi (décision…) ne donne aucune ligne', () => {
    const adr = { ...INITIATIVE, type: 'decision' } as unknown as Objet
    expect(lignesHistorique([transition(adr, { ...adr, titre: 'autre' } as Objet)])).toEqual([])
  })
})

describe('RG-HIS-05 : en-tête de toute fiche', () => {
  it('titre changé et corps modifié : titre listé, corps à part, modifieLe et modifiePar ignorés', () => {
    const a = ini()
    const b = ini({ titre: 'Nouveau titre', corps: 'autre', modifieLe: '2027-02-01', modifiePar: 'x.y' })
    expect(changementsEntete(a, b)).toEqual({ changements: [{ champ: 'titre', cle: null, avant: a.titre, apres: 'Nouveau titre' }], corpsModifie: true })
  })
  it('corps seul : aucun changement d\'en-tête', () => {
    expect(changementsEntete(ini(), ini({ corps: 'x' }))).toEqual({ changements: [], corpsModifie: true })
  })
  it('tableaux non dépliés (liens) résumés par leur nombre ; sous-enveloppes en somme ; portefeuilles dépliés', () => {
    const a = ini()
    const b = ini({ liens: a.liens.slice(0, 2), sousEnveloppes: [{ montant: 10 }] })
    expect(changementsEntete(a, b).changements).toEqual(expect.arrayContaining([
      { champ: 'liens', cle: null, avant: 4, apres: 2 },
      { champ: 'sousEnveloppes', cle: null, avant: 0, apres: 10 },
    ]))
    const e = changementsEntete(exe({ portefeuilles: PORTEFEUILLES(1, 2) }), exe({ portefeuilles: PORTEFEUILLES(3, 2) }))
    expect(e.changements).toEqual([{ champ: 'enveloppe', cle: 'data', avant: 1, apres: 3 }])
  })
})
