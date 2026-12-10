import { describe, expect, it } from 'vitest'
import { ObjetId, type CampagneId, type ExerciceId, type IniId, type Result } from '@cadre/domaine'
import {
  ajouterPortefeuilleACampagne, annulerOuvertureCampagne, definirStatutBudget, empreinteObjet, listerCampagnes, listerRepriseEngagees, modifierCampagne, ouvrirCampagne, ParametragePortefeuillesMemoire,
  reprendreEngagees, retenirDansCampagne, retirerDeCampagne, rouvrirCampagne,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E04-F11 (campagnes de l'exercice) et UX-E04-F12 (retenue par campagne) : un test par use case, adaptateurs en mémoire.

const EXE = 'EXE-2027' as ExerciceId
const A = 'EXE-2027-A' as CampagneId
const T1 = 'EXE-2027-T1' as CampagneId
/** L'exercice vu comme objet du référentiel (dépôt, versions) : identifiant validé par son schéma. */
const OBJET_EXE = ObjetId.parse(EXE)
const T2 = 'EXE-2027-T2' as CampagneId
const S1 = 'EXE-2027-S1' as CampagneId
const BUDGET = ['architecture', 'budget'] as const
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: ['digital', 'data'].map((code) => ({ code, libelle: code })) })
const deps = (m: Monde) => ({ ...m.deps, extensions: BUDGET, portefeuilles: PTF })
const sous = (montant: number) => [{ montant, nature: 'capex' as const, source: 'interne' as const }]
const ini = (id: string, surcharge: object = {}) =>
  objets.initiative({ id, portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(400_000), demarrage: '2027-T1', dureeTrimestres: 1, titre: `Initiative ${id}`, ...surcharge })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}

type Campagnes = readonly { readonly periode: string; readonly portefeuilles?: readonly string[]; readonly etat?: string }[]
const jeu = async (campagnes: Campagnes = [], roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(
    objets.exercice({
      portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000, tj: null, capaciteEtp: null }, { portefeuille: 'digital', enveloppe: 900_000, tj: null, capaciteEtp: null }],
      campagnes,
    }),
    ini('INI-001'),
    ini('INI-002', { demarrage: '2027-T2' }),
    ini('INI-003', { portefeuille: 'data' }),
    ini('INI-004', { statutBudget: 'engagee', titre: 'Engagée' }),
    ini('INI-005', { sousEnveloppes: [], statutBudget: null, titre: 'Sans budget' }),
    ini('INI-006', { statutBudget: 'non_retenue' }),
  )
  return m
}
const exercice = async (m: Monde) => {
  const r = await m.depot.lire(OBJET_EXE)
  if (!r.ok || r.valeur.type !== 'exercice') throw new Error(EXE)
  return r.valeur
}
const initiative = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error(id)
  return r.valeur
}
const derniereNote = async (m: Monde, id: string) => (await m.depot.versions(id as ObjetId)).at(-1)?.note

describe('ouvrirCampagne (F11)', () => {
  it('ouvre l’annuelle à la main et propose les engagées sans rien écrire sur elles', async () => {
    const m = await jeu()
    const r = ok(await ouvrirCampagne(deps(m))({ exercice: EXE, nature: 'annuelle' }))
    expect(r.campagne).toBe(A)
    expect(r.exercice.campagnes).toEqual([{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours', cloture: null }])
    expect(r.repriseProposee).toEqual([{ id: 'INI-004', titre: 'Engagée', portefeuille: 'digital' }])
    expect((await initiative(m, 'INI-004')).campagneRetenue).toBeNull()
    expect(await derniereNote(m, EXE)).toMatchObject({ action: 'ouvrirCampagne' })
  })

  it('ouvre une campagne de trimestre ou de semestre, dans un ordre libre, rangée par période', async () => {
    const m = await jeu()
    ok(await ouvrirCampagne(deps(m))({ exercice: EXE, nature: 'periode', debut: 2, portefeuilles: ['digital'] }))
    const r = ok(await ouvrirCampagne(deps(m))({ exercice: EXE, nature: 'periode', debut: 1, portefeuilles: ['data', 'data'] }))
    expect(r.campagne).toBe(T1)
    expect(r.repriseProposee).toEqual([])
    expect(r.exercice.campagnes.map((c) => [c.periode, c.portefeuilles])).toEqual([['t1', ['data']], ['t2', ['digital']]])
  })

  it('refuse une seconde annuelle, une période déjà ouverte, un chevauchement, une période invalide, des portefeuilles absents ou inconnus', async () => {
    const m = await jeu([{ periode: 'annuelle' }, { periode: 't1', portefeuilles: ['digital'] }])
    const o = ouvrirCampagne(deps(m))
    expect(await o({ exercice: EXE, nature: 'annuelle' })).toEqual({ ok: false, erreur: { code: 'annuelle_existante', exercice: EXE } })
    expect(await o({ exercice: EXE, nature: 'periode', debut: 1, portefeuilles: ['data'] })).toEqual({ ok: false, erreur: { code: 'campagne_existante', campagne: T1 } })
    expect(await o({ exercice: EXE, nature: 'periode', debut: 1, dureeTrimestres: 2, portefeuilles: ['digital'] })).toEqual({ ok: false, erreur: { code: 'chevauchement_campagne', campagne: T1, portefeuille: 'digital' } })
    expect(await o({ exercice: EXE, nature: 'periode', debut: 2, dureeTrimestres: 2, portefeuilles: ['data'] })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'debut', detail: 'periode_invalide' } })
    expect(await o({ exercice: EXE, nature: 'periode', portefeuilles: ['data'] })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'debut', detail: 'debut_requis' } })
    expect(await o({ exercice: EXE, nature: 'periode', debut: 3, portefeuilles: [] })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'portefeuilles_requis' } })
    expect(await o({ exercice: EXE, nature: 'periode', debut: 3, portefeuilles: ['rh'] })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'portefeuilles', detail: 'portefeuille_inconnu' } })
    expect((await exercice(m)).campagnes).toHaveLength(2)
  })

  it('refuse le porteur et le lecteur, l’extension inactive, un exercice clos ou inconnu, une empreinte périmée', async () => {
    const m = await jeu()
    const entree = { exercice: EXE, nature: 'annuelle' } as const
    expect(await ouvrirCampagne(deps(await jeu([], ['porteur'])))(entree)).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await ouvrirCampagne(deps(await jeu([], ['lecteur'])))(entree)).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect((await ouvrirCampagne(deps(await jeu([], ['decideur'])))(entree)).ok).toBe(true)
    expect(await ouvrirCampagne(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    expect(await ouvrirCampagne(deps(m))({ ...entree, exercice: 'EXE-2031' as ExerciceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await ouvrirCampagne(deps(m))({ ...entree, empreinte: 'perimee' })).toEqual({ ok: false, erreur: { code: 'conflit_modification', id: EXE } })
    expect((await ouvrirCampagne(deps(m))({ ...entree, empreinte: empreinteObjet(await exercice(m)) })).ok).toBe(true)
    const clos = await jeu()
    await clos.poser(objets.exercice({ statut: 'clos' }))
    expect(await ouvrirCampagne(deps(clos))(entree)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('ajouterPortefeuilleACampagne (F11 Q4)', () => {
  it('ajoute un portefeuille, ignore un doublon, refuse l’annuelle, un chevauchement, une campagne clôturée ou absente', async () => {
    const m = await jeu([{ periode: 'annuelle' }, { periode: 't1', portefeuilles: ['digital'] }, { periode: 's1', portefeuilles: ['data'] }, { periode: 't3', portefeuilles: ['digital'], etat: 'cloturee' }])
    const a = ajouterPortefeuilleACampagne(deps(m))
    expect(await a({ campagne: T1, portefeuilles: ['data'] })).toEqual({ ok: false, erreur: { code: 'chevauchement_campagne', campagne: S1, portefeuille: 'data' } })
    expect(await a({ campagne: A, portefeuilles: ['data'] })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'campagne_annuelle' } })
    expect(await a({ campagne: 'EXE-2027-T3' as CampagneId, portefeuilles: ['data'] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await a({ campagne: T2, portefeuilles: ['data'] })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: T2 } })
    expect(await a({ campagne: T1, portefeuilles: ['rh'] })).toMatchObject({ ok: false, erreur: { detail: 'portefeuille_inconnu' } })
    const avant = (await m.depot.versions(OBJET_EXE)).length
    ok(await a({ campagne: T1, portefeuilles: ['digital'] }))
    expect((await m.depot.versions(OBJET_EXE)).length).toBe(avant)
    const m2 = await jeu([{ periode: 't1', portefeuilles: ['digital'] }])
    const r = ok(await ajouterPortefeuilleACampagne(deps(m2))({ campagne: T1, portefeuilles: ['data'] }))
    expect(r.campagnes[0]?.portefeuilles).toEqual(['digital', 'data'])
    expect(await derniereNote(m2, EXE)).toMatchObject({ action: 'ajouterPortefeuilleACampagne' })
  })
})

describe('annulerOuvertureCampagne et rouvrirCampagne (F11 Q3)', () => {
  it('annule une campagne vide ; refuse tant qu’une initiative y est retenue', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }, { periode: 't2', portefeuilles: ['digital'] }])
    ok(await retenirDansCampagne(deps(m))({ id: 'INI-001' as IniId, campagne: T1 }))
    expect(await annulerOuvertureCampagne(deps(m))({ campagne: T1 })).toEqual({ ok: false, erreur: { code: 'campagne_non_vide', campagne: T1, retenues: 1 } })
    const r = ok(await annulerOuvertureCampagne(deps(m))({ campagne: T2 }))
    expect(r.campagnes.map((c) => c.periode)).toEqual(['t1'])
    expect(await derniereNote(m, EXE)).toMatchObject({ action: 'annulerOuvertureCampagne' })
  })

  it('rouvre une campagne clôturée avec un motif facultatif porté par la note ; refuse une campagne en cours', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'], etat: 'cloturee' }, { periode: 't2', portefeuilles: ['digital'] }])
    const r = ok(await rouvrirCampagne(deps(m))({ campagne: T1, motif: 'Arbitrage oublié' }))
    expect(r.campagnes[0]?.etat).toBe('en_cours')
    expect(await derniereNote(m, EXE)).toMatchObject({ action: 'rouvrirCampagne', motif: 'Arbitrage oublié' })
    expect(await rouvrirCampagne(deps(m))({ campagne: T2 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'en_cours' } })
    expect(await rouvrirCampagne(deps(m))({ campagne: T1, motif: 'x'.repeat(501) })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    // Un motif vide ou blanc vaut absent : la réouverture passe, sans motif dans la note.
    const m2 = await jeu([{ periode: 't1', portefeuilles: ['digital'], etat: 'cloturee' }])
    expect(ok(await rouvrirCampagne(deps(m2))({ campagne: T1, motif: '   ' })).campagnes[0]?.etat).toBe('en_cours')
    expect((await derniereNote(m2, EXE))?.motif ?? null).toBeNull()
    expect(await rouvrirCampagne(deps(await jeu([], ['lecteur'])))({ campagne: T1 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('modifierCampagne (LLD exercice-budgetaire § 2.1)', () => {
  it('change la période d’une campagne vide et trace la note ; rend le nouvel identifiant', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }])
    const r = ok(await modifierCampagne(deps(m))({ campagne: T1, nature: 'periode', debut: 1, dureeTrimestres: 2, portefeuilles: ['digital', 'data'] }))
    expect(r.campagne).toBe(S1)
    expect(r.exercice.campagnes).toEqual([expect.objectContaining({ periode: 's1', portefeuilles: ['digital', 'data'], etat: 'en_cours' })])
    expect(await derniereNote(m, EXE)).toMatchObject({ action: 'modifierCampagne' })
  })

  it('garde la période et change les portefeuilles ; refuse de retirer un portefeuille qui porte une retenue, ou de changer de période', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }])
    ok(await retenirDansCampagne(deps(m))({ id: 'INI-001' as IniId, campagne: T1 }))
    const r = ok(await modifierCampagne(deps(m))({ campagne: T1, nature: 'periode', debut: 1, portefeuilles: ['digital', 'data'] }))
    expect(r.exercice.campagnes[0]?.portefeuilles).toEqual(['digital', 'data'])
    expect(await modifierCampagne(deps(m))({ campagne: T1, nature: 'periode', debut: 1, portefeuilles: ['data'] }))
      .toEqual({ ok: false, erreur: { code: 'campagne_non_vide', campagne: T1, retenues: 1 } })
    expect(await modifierCampagne(deps(m))({ campagne: T1, nature: 'periode', debut: 2, portefeuilles: ['digital'] }))
      .toEqual({ ok: false, erreur: { code: 'campagne_non_vide', campagne: T1, retenues: 1 } })
  })

  it('refuse une campagne clôturée, une période prise, un portefeuille inconnu, un lecteur, une empreinte périmée', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }, { periode: 't2', portefeuilles: ['data'], etat: 'cloturee' }])
    expect(await modifierCampagne(deps(m))({ campagne: T2, nature: 'periode', debut: 2, portefeuilles: ['data'] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await modifierCampagne(deps(m))({ campagne: T1, nature: 'periode', debut: 2, portefeuilles: ['digital'] })).toMatchObject({ ok: false, erreur: { code: 'campagne_existante', campagne: T2 } })
    expect(await modifierCampagne(deps(m))({ campagne: T1, nature: 'periode', debut: 1, portefeuilles: ['inconnu'] })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'portefeuille_inconnu' } })
    expect(await modifierCampagne(deps(m))({ campagne: T1, nature: 'periode', debut: 1, dureeTrimestres: 3, portefeuilles: ['digital'] })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'periode_invalide' } })
    expect(await modifierCampagne(deps(m))({ campagne: T1, empreinte: 'perimee', nature: 'periode', debut: 1, portefeuilles: ['data'] })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
    expect(await modifierCampagne(deps(await jeu([{ periode: 't1', portefeuilles: ['digital'] }], ['lecteur'])))({ campagne: T1, nature: 'periode', debut: 1, portefeuilles: ['data'] }))
      .toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('retenirDansCampagne et retirerDeCampagne (F12)', () => {
  it('retient dans une campagne de période ; projette une non retenue ; trace la note', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }])
    const r = ok(await retenirDansCampagne(deps(m))({ id: 'INI-001' as IniId, campagne: T1 }))
    expect(r).toMatchObject({ campagneRetenue: T1, statutBudget: 'qualifiee' })
    expect(await derniereNote(m, 'INI-001')).toMatchObject({ action: 'retenirDansCampagne' })
    expect(ok(await retenirDansCampagne(deps(m))({ id: 'INI-006' as IniId, campagne: T1 }))).toMatchObject({ campagneRetenue: T1, statutBudget: 'entrant_roadmap' })
  })

  it('RG-RET-05 : déjà retenue sur l’exercice, rendue telle quelle sans écriture ; changer de campagne = retirer puis retenir ; une retenue d’un exercice antérieur est remplacée', async () => {
    const m = await jeu([{ periode: 'annuelle' }, { periode: 't1', portefeuilles: ['digital'] }, { periode: 't2', portefeuilles: ['digital'] }])
    ok(await retenirDansCampagne(deps(m))({ id: 'INI-001' as IniId, campagne: T1 }))
    const versions = (await m.depot.versions('INI-001' as ObjetId)).length
    expect(ok(await retenirDansCampagne(deps(m))({ id: 'INI-001' as IniId, campagne: T2 })).campagneRetenue).toBe(T1)
    expect(ok(await retenirDansCampagne(deps(m))({ id: 'INI-001' as IniId, campagne: A })).campagneRetenue).toBe(T1)
    expect((await m.depot.versions('INI-001' as ObjetId)).length).toBe(versions)
    ok(await retirerDeCampagne(deps(m))({ id: 'INI-001' as IniId }))
    expect(ok(await retenirDansCampagne(deps(m))({ id: 'INI-001' as IniId, campagne: T2 })).campagneRetenue).toBe(T2)
    await m.poser(ini('INI-009', { campagneRetenue: 'EXE-2026-T4' }))
    expect(ok(await retenirDansCampagne(deps(m))({ id: 'INI-009' as IniId, campagne: T1 })).campagneRetenue).toBe(T1)
  })

  it('depuis l’annuelle : rattache à la campagne de période où tombe le build, sinon à l’annuelle', async () => {
    const m = await jeu([{ periode: 'annuelle' }, { periode: 't1', portefeuilles: ['digital'] }, { periode: 't2', portefeuilles: ['digital'] }])
    expect(ok(await retenirDansCampagne(deps(m))({ id: 'INI-002' as IniId, campagne: A })).campagneRetenue).toBe(T2)
    expect(ok(await retenirDansCampagne(deps(m))({ id: 'INI-003' as IniId, campagne: A })).campagneRetenue).toBe(A)
  })

  it('refuse un portefeuille hors campagne, une campagne clôturée ou absente, une initiative finale ou hors campagne, le porteur', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }, { periode: 't2', portefeuilles: ['digital'], etat: 'cloturee' }])
    await m.poser(ini('INI-007', { statut: 'abandonnee' }))
    const r = retenirDansCampagne(deps(m))
    expect(await r({ id: 'INI-003' as IniId, campagne: T1 })).toEqual({ ok: false, erreur: { code: 'campagne_incompatible', campagne: T1, initiative: 'INI-003' } })
    expect(await r({ id: 'INI-001' as IniId, campagne: T2 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', id: T2 } })
    expect(await r({ id: 'INI-001' as IniId, campagne: S1 })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: S1 } })
    expect(await r({ id: 'INI-007' as IniId, campagne: T1 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', id: 'INI-007' } })
    expect(await r({ id: 'INI-005' as IniId, campagne: T1 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'hors_campagne' } })
    expect(await retenirDansCampagne(deps(await jeu([{ periode: 't1', portefeuilles: ['digital'] }], ['porteur'])))({ id: 'INI-001' as IniId, campagne: T1 }))
      .toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await retenirDansCampagne(m.deps)({ id: 'INI-001' as IniId, campagne: T1 })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })

  it('retirer laisse l’initiative projetée ; une initiative non retenue est rendue sans écriture ; une campagne clôturée n’empêche pas le retrait', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }])
    ok(await retenirDansCampagne(deps(m))({ id: 'INI-006' as IniId, campagne: T1 }))
    const r = ok(await retirerDeCampagne(deps(m))({ id: 'INI-006' as IniId }))
    expect(r).toMatchObject({ campagneRetenue: null, statutBudget: 'entrant_roadmap' })
    expect(await derniereNote(m, 'INI-006')).toMatchObject({ action: 'retirerDeCampagne' })
    const avant = (await m.depot.versions('INI-002' as ObjetId)).length
    expect(ok(await retirerDeCampagne(deps(m))({ id: 'INI-002' as IniId })).campagneRetenue).toBeNull()
    expect((await m.depot.versions('INI-002' as ObjetId)).length).toBe(avant)
    const close = await jeu([{ periode: 't1', portefeuilles: ['digital'], etat: 'cloturee' }])
    await close.poser(ini('INI-008', { campagneRetenue: T1 }))
    expect(ok(await retirerDeCampagne(deps(close))({ id: 'INI-008' as IniId })).campagneRetenue).toBeNull()
    expect(await retirerDeCampagne(deps(await jeu([], ['lecteur'])))({ id: 'INI-001' as IniId })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('RG-RET-03 : une retenue ne repasse pas non retenue (ni sans statut) tant qu’elle est rattachée', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }])
    ok(await retenirDansCampagne(deps(m))({ id: 'INI-001' as IniId, campagne: T1 }))
    expect(await definirStatutBudget(deps(m))({ id: 'INI-001' as IniId, statut: 'non_retenue' }))
      .toEqual({ ok: false, erreur: { code: 'retenue_dans_une_campagne', initiative: 'INI-001', campagne: T1 } })
    expect((await definirStatutBudget(deps(m))({ id: 'INI-001' as IniId, statut: 'engagee' })).ok).toBe(true)
    ok(await retirerDeCampagne(deps(m))({ id: 'INI-001' as IniId }))
    expect((await definirStatutBudget(deps(m))({ id: 'INI-001' as IniId, statut: 'non_retenue' })).ok).toBe(true)
  })
})

describe('reprendreEngagees (F12 Q2)', () => {
  it('retient chaque initiative choisie depuis l’annuelle ; une refusée n’arrête pas les autres', async () => {
    const m = await jeu([{ periode: 'annuelle' }, { periode: 't1', portefeuilles: ['digital'] }])
    const r = ok(await reprendreEngagees(deps(m))({ exercice: EXE, initiatives: ['INI-004' as IniId, 'INI-005' as IniId] }))
    expect(r).toEqual({ appliquees: ['INI-004'], refusees: [{ initiative: 'INI-005', code: 'etat_incompatible' }] })
    expect((await initiative(m, 'INI-004')).campagneRetenue).toBe(T1)
    expect(await derniereNote(m, 'INI-004')).toMatchObject({ action: 'reprendreEngagees' })
    // RG-RET-05 : reprendre une initiative déjà retenue ne la déplace pas et n'écrit rien.
    const versions = (await m.depot.versions('INI-004' as ObjetId)).length
    expect(ok(await reprendreEngagees(deps(m))({ exercice: EXE, initiatives: ['INI-004' as IniId] }))).toEqual({ appliquees: ['INI-004'], refusees: [] })
    expect((await initiative(m, 'INI-004')).campagneRetenue).toBe(T1)
    expect((await m.depot.versions('INI-004' as ObjetId)).length).toBe(versions)
  })

  it('refuse sans annuelle en cours, une liste vide ou en double, le lecteur', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }])
    expect(await reprendreEngagees(deps(m))({ exercice: EXE, initiatives: ['INI-004' as IniId] })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: A } })
    expect(await reprendreEngagees(deps(m))({ exercice: EXE, initiatives: [] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await reprendreEngagees(deps(m))({ exercice: EXE, initiatives: ['INI-004' as IniId, 'INI-004' as IniId] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await reprendreEngagees(deps(await jeu([], ['lecteur'])))({ exercice: EXE, initiatives: ['INI-004' as IniId] })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('listerCampagnes et listerRepriseEngagees', () => {
  it('liste les campagnes dans l’ordre des périodes, avec retenues, sans budget et cases à ouvrir ; lecture ouverte au lecteur', async () => {
    const m = await jeu([{ periode: 't1', portefeuilles: ['digital'] }, { periode: 'annuelle' }])
    ok(await retenirDansCampagne(deps(m))({ id: 'INI-001' as IniId, campagne: T1 }))
    const r = ok(await listerCampagnes(deps(m))({ exercice: EXE }))
    expect(r.campagnes.map((c) => c.id)).toEqual([A, T1])
    expect(r.campagnes[0]).toMatchObject({ nature: 'annuelle', debut: 1, dureeTrimestres: 4, portefeuilles: ['data', 'digital'], retenues: 0 })
    expect(r.campagnes[1]).toMatchObject({ nature: 'periode', debut: 1, dureeTrimestres: 1, trimestres: ['2027-T1'], retenues: 1, etat: 'en_cours' })
    expect(r.campagnes[1]?.sansBudget).toEqual({ nombre: 1, initiatives: [{ id: 'INI-005', titre: 'Sans budget' }] })
    expect(r.aOuvrir.some((p) => p.periode === 'annuelle')).toBe(false)
    // L9 (F16 Q1, sans cadence) : les trimestres non ouverts, avec les portefeuilles de la dernière campagne de même durée (T1 : Digital) ; aucun semestre
    expect(r.aOuvrir).toEqual(['t2', 't3', 't4'].map((periode) => ({ periode, portefeuilles: ['digital'] })))
    const lecteur = await jeu([], ['lecteur'])
    expect(ok(await listerCampagnes(deps(lecteur))({ exercice: EXE })).campagnes).toEqual([])
    expect(await listerCampagnes(m.deps)({ exercice: EXE })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    expect(await listerCampagnes(deps(m))({ exercice: 'X' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('la reprise proposée liste les engagées non retenues sur l’exercice', async () => {
    const m = await jeu([{ periode: 'annuelle' }])
    expect(ok(await listerRepriseEngagees(deps(m))({ exercice: EXE })).initiatives.map((i) => i.id)).toEqual(['INI-004'])
    ok(await reprendreEngagees(deps(m))({ exercice: EXE, initiatives: ['INI-004' as IniId] }))
    expect(ok(await listerRepriseEngagees(deps(m))({ exercice: EXE })).initiatives).toEqual([])
  })
})
