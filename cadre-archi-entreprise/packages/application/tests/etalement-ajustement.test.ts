import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, ObjetId, Result } from '@cadre/domaine'
import {
  acterAjustement, arbitrerInitiatives, definirAnnotationArbitrage, definirDemarrage, definirEtalement, definirSousEnveloppes, lireFicheArbitrage, lireHistoriqueObjet, lireMontantsInitiative, listerVersions, ParametragePortefeuillesMemoire, previsualiserArbitrage, retenirInitiative,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Étaler, ajuster (UX-E04-F06, L6) et fiche d'arbitrage (F07) : commandes et requêtes avec adaptateurs en mémoire.
const EXE = 'EXE-2027' as ExerciceId
const I21 = 'INI-021' as IniId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }] })
const BUDGET = ['architecture', 'budget'] as const
const deps = (m: Monde) => ({ ...m.deps, extensions: BUDGET, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const sous = (montant: number, source: 'interne' | 'externe' = 'interne') => [{ libelle: null, montant, nature: 'capex' as const, source }]
/** INI-021 : 1 000 K€ sur 4 trimestres depuis 2027-T2 (build 750, report 250). */
const i21 = (surcharge: object = {}) =>
  objets.initiative({ id: I21, portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(1_000_000), demarrage: '2027-T2', dureeTrimestres: 4, titre: 'INI-021', ...surcharge })
/** INI-009 : 730 K€ sur 4 trimestres depuis 2027-T1, run 120 K€ dès le démarrage. */
const i09 = (surcharge: object = {}) =>
  objets.initiative({
    id: 'INI-009', portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: [...sous(500_000), ...sous(200_000, 'externe')], demarrage: '2027-T1', dureeTrimestres: 4,
    run: { annuel: 120_000, debut: 'demarrage', nature: 'hebergement' }, titre: 'INI-009', ...surcharge,
  })
const monter = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand', ...autres: ReturnType<typeof i21>[]) => {
  const m = monde(roles, id)
  await m.poser(objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 3_000_000, tj: null, capaciteEtp: 8 }] }), ...(autres.length === 0 ? [i21(), i09()] : autres))
  return m
}
const lue = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error(id)
  return r.valeur
}
const montants = async (m: Monde, id: IniId) => ok(await lireMontantsInitiative(deps(m))({ id, exercice: EXE })).montants

describe('definirEtalement', () => {
  it('584 : écrit l’étalement, report 146, durée 5 T, coût inchangé ; trace dans l’historique', async () => {
    const m = await monter()
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 584_000 }))
    expect((await lue(m, 'INI-009')).etalement).toEqual({ exercice: EXE, build: 584_000 })
    const mt = await montants(m, 'INI-009' as IniId)
    expect(mt).toMatchObject({ report: 146_000, dureeEffective: 5, etalee: true, coutTotalAlloue: 730_000, plafondBuildExercice: 730_000, buildExercice: 584_000 })
    expect((await lue(m, 'INI-009')).coutTotalAlloue).toBeNull()
    const v = ok(await listerVersions(deps(m))({ id: 'INI-009' as IniId }))
    expect(v.length).toBeGreaterThan(0)
  })

  it('730 ou null : retour au nominal, étalement effacé', async () => {
    const m = await monter()
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 584_000 }))
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 730_000 }))
    expect((await lue(m, 'INI-009')).etalement).toBeNull()
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 500_000 }))
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: null }))
    expect((await lue(m, 'INI-009')).etalement).toBeNull()
  })

  it('refus : au-dessus du plafond, nul, sans trimestre dans l’exercice ; rien n’est écrit', async () => {
    const m = await monter()
    const d = definirEtalement(deps(m))
    expect(await d({ id: 'INI-009' as IniId, exercice: EXE, build: 800_000 })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'build', detail: 'build_superieur_au_plafond' } })
    expect(await d({ id: 'INI-009' as IniId, exercice: EXE, build: 0 })).toMatchObject({ ok: false, erreur: { detail: 'build_nul' } })
    await m.poser(i09({ id: 'INI-010', demarrage: '2029-T1' }))
    expect(await d({ id: 'INI-010' as IniId, exercice: EXE, build: 100_000 })).toMatchObject({ ok: false, erreur: { detail: 'sans_build_sur_l_exercice' } })
    expect((await lue(m, 'INI-009')).etalement).toBeNull()
  })

  it('exercice clos, exercice inconnu, non retenue, hors campagne : refusés', async () => {
    const m = await monter()
    await m.poser(i09({ id: 'INI-011', statutBudget: 'non_retenue' }), i09({ id: 'INI-012', statutBudget: null }))
    const d = definirEtalement(deps(m))
    expect(await d({ id: 'INI-011' as IniId, exercice: EXE, build: 100_000 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await d({ id: 'INI-012' as IniId, exercice: EXE, build: 100_000 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await d({ id: 'INI-009' as IniId, exercice: 'EXE-2099' as ExerciceId, build: 100_000 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await d({ id: 'INI-009' as IniId, exercice: EXE, build: 100_000 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('rôles : porteur et lecteur refusés (journalisés), décideur accepté ; empreinte périmée : conflit', async () => {
    for (const role of ['porteur', 'lecteur'] as const) {
      const m = await monter([role], 'p.leroy', i09({ porteur: 'p.leroy' }))
      expect(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 500_000 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
    const m = await monter(['decideur'], 'd.martin')
    expect((await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 500_000 })).ok).toBe(true)
    expect(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, empreinte: 'perimee', build: 400_000 })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
  })

  it('entrée invalide : champ inconnu, build non numérique', async () => {
    const m = await monter()
    expect((await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 'x' as never })).ok).toBe(false)
    expect((await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 1, inconnu: 1 } as never)).ok).toBe(false)
  })
})

describe('acterAjustement', () => {
  it('à 800 (baisse) : alloué 800, build 600 au prorata, report 200, nominal (aucun étalement), motif dans la note', async () => {
    const m = await monter()
    ok(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 800_000, motif: '  Reprise des historiques abandonnée ' }))
    const i = await lue(m, 'INI-021')
    expect(i).toMatchObject({ coutTotalAlloue: 800_000, etalement: null })
    expect(i.sousEnveloppes).toEqual(sous(1_000_000).map((s) => ({ ...s })))
    expect(await montants(m, I21)).toMatchObject({ coutTotalDemande: 1_000_000, coutTotalAlloue: 800_000, report: 200_000, buildExercice: 600_000, reduction: 200_000, dureeEffective: 4 })
    const histo = ok(await lireHistoriqueObjet(deps(m))({ id: I21 }))
    expect(histo[0]?.note).toMatchObject({ action: 'acterAjustement', motif: 'Reprise des historiques abandonnée' })
    expect(histo[0]?.changements.find((c) => c.champ === 'coutTotalAlloue')).toMatchObject({ avant: null, apres: 800_000 })
  })

  it('à 1 200 (hausse) et 2 000 (au-delà du demandé) : accepté sans motif, note { motif: null }, réduction signée', async () => {
    const m = await monter()
    ok(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 1_200_000 }))
    expect(await montants(m, I21)).toMatchObject({ coutTotalAlloue: 1_200_000, buildExercice: 900_000, report: 300_000, reduction: -200_000, dureeEffective: 4 })
    const histo = ok(await lireHistoriqueObjet(deps(m))({ id: I21 }))
    expect(histo[0]?.note).toMatchObject({ action: 'acterAjustement', motif: null })
    ok(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 2_000_000, motif: '   ' }))
    expect(await montants(m, I21)).toMatchObject({ coutTotalAlloue: 2_000_000, buildExercice: 1_500_000, report: 500_000, reduction: -1_000_000 })
    expect(ok(await lireHistoriqueObjet(deps(m))({ id: I21 }))[0]?.note).toMatchObject({ motif: null })
  })

  it('INI-009 étalée (584 / 146) à 876 : étalement 700 800, report 175,2, durée 5 T ; à 365 : 292 / 73', async () => {
    const m = await monter()
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 584_000 }))
    ok(await acterAjustement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, coutTotal: 876_000 }))
    expect((await lue(m, 'INI-009')).etalement).toEqual({ exercice: EXE, build: 700_800 })
    expect(await montants(m, 'INI-009' as IniId)).toMatchObject({ buildExercice: 700_800, report: 175_200, dureeEffective: 5 })
    ok(await acterAjustement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, coutTotal: 365_000 }))
    expect(await montants(m, 'INI-009' as IniId)).toMatchObject({ buildExercice: 292_000, report: 73_000, dureeEffective: 5 })
  })

  it('refus : aucun changement, coût nul, sous la part antérieure, hausse d’une initiative terminée avant l’exercice', async () => {
    const m = await monter()
    const a = acterAjustement(deps(m))
    expect(await a({ id: I21, exercice: EXE, coutTotal: 1_000_000 })).toMatchObject({ ok: false, erreur: { detail: 'aucun_changement' } })
    expect(await a({ id: I21, exercice: EXE, coutTotal: 0 })).toMatchObject({ ok: false, erreur: { detail: 'cout_nul' } })
    await m.poser(i21({ id: 'INI-022', sousEnveloppes: sous(800_000), demarrage: '2026-T3' }), i21({ id: 'INI-023', sousEnveloppes: sous(400_000), demarrage: '2026-T1' }))
    expect(await a({ id: 'INI-022' as IniId, exercice: EXE, coutTotal: 300_000 })).toMatchObject({ ok: false, erreur: { chemin: 'coutTotal', detail: 'inferieur_a_la_part_anterieure' } })
    expect(await a({ id: 'INI-023' as IniId, exercice: EXE, coutTotal: 500_000 })).toMatchObject({ ok: false, erreur: { detail: 'termine_avant_l_exercice' } })
    expect(await a({ id: I21, exercice: EXE, coutTotal: 800_000, motif: 'x'.repeat(501) })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect((await lue(m, 'INI-021')).coutTotalAlloue).toBeNull()
  })

  it('part antérieure figée : 800 depuis 2026-T3 porté à 1 000 → antérieur 400, build 600 ; réduit à 600 → build 200', async () => {
    const m = await monter(['architecte'], 'a.durand', i21({ sousEnveloppes: sous(800_000), demarrage: '2026-T3' }))
    ok(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 1_000_000 }))
    expect(await montants(m, I21)).toMatchObject({ partAnterieure: 400_000, buildExercice: 600_000, report: 0 })
    ok(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 600_000 }))
    expect(await montants(m, I21)).toMatchObject({ partAnterieure: 400_000, buildExercice: 200_000, report: 0 })
    expect((await lue(m, 'INI-021')).etalement).toBeNull()
  })

  it('étalement d’un exercice antérieur (figé, RG-AJU-05) : seul le coût est écrit, l’étalement est conservé', async () => {
    const fige = { exercice: 'EXE-2026' as ExerciceId, build: 100_000 }
    const m = await monter(['architecte'], 'a.durand', i21({ etalement: fige }))
    ok(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 800_000 }))
    expect(await lue(m, 'INI-021')).toMatchObject({ coutTotalAlloue: 800_000, etalement: fige })
  })

  it('empreinte périmée : conflit ; exercice clos refusé côté serveur ; porteur et lecteur refusés', async () => {
    const m = await monter()
    expect(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 800_000, empreinte: 'perimee' })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 800_000 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const l = await monter(['lecteur'], 'l.petit')
    expect(await acterAjustement(deps(l))({ id: I21, exercice: EXE, coutTotal: 800_000 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const p = await monter(['porteur'], 'p.leroy')
    expect(await acterAjustement(deps(p))({ id: I21, exercice: EXE, coutTotal: 800_000 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('RG-AJU-09 : rechiffrage à la baisse sous une réduction → alloué remis au demandé ; sous une hausse actée → conservé', async () => {
    const m = await monter()
    const ancien = (await lue(m, 'INI-021')).sousEnveloppes
    ok(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 800_000 }))
    ok(await definirSousEnveloppes(deps(m))({ id: I21, exercice: EXE, sousEnveloppes: sous(700_000) }))
    expect((await lue(m, 'INI-021')).coutTotalAlloue).toBeNull()
    ok(await definirSousEnveloppes(deps(m))({ id: I21, exercice: EXE, sousEnveloppes: [...ancien] }))
    ok(await acterAjustement(deps(m))({ id: I21, exercice: EXE, coutTotal: 1_200_000 }))
    ok(await definirSousEnveloppes(deps(m))({ id: I21, exercice: EXE, sousEnveloppes: sous(900_000) }))
    expect((await lue(m, 'INI-021')).coutTotalAlloue).toBe(1_200_000)
    // un rechiffrage à la hausse, ou un alloué nul, ne change rien
    ok(await definirSousEnveloppes(deps(m))({ id: I21, exercice: EXE, sousEnveloppes: sous(1_300_000) }))
    expect((await lue(m, 'INI-021')).coutTotalAlloue).toBe(1_200_000)
  })
})

describe('étalement et changement de calendrier (RG-ETA-05, RG-ETA-06)', () => {
  it('définirDemarrage : durée changée annule l’étalement ; démarrage valide le conserve, invalide l’annule', async () => {
    const m = await monter()
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 500_000 }))
    ok(await definirDemarrage(deps(m))({ id: 'INI-009' as IniId, demarrage: '2027-T2' }))
    expect((await lue(m, 'INI-009')).etalement).toEqual({ exercice: EXE, build: 500_000 })
    ok(await definirDemarrage(deps(m))({ id: 'INI-009' as IniId, demarrage: '2027-T4' }))
    expect((await lue(m, 'INI-009')).etalement).toBeNull()
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 100_000 }))
    ok(await definirDemarrage(deps(m))({ id: 'INI-009' as IniId, demarrage: '2027-T4', dureeTrimestres: 6 }))
    expect((await lue(m, 'INI-009')).etalement).toBeNull()
  })

  it('une durée inchangée garde l’étalement', async () => {
    const m = await monter()
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 500_000 }))
    ok(await definirDemarrage(deps(m))({ id: 'INI-009' as IniId, demarrage: '2027-T1', dureeTrimestres: 4 }))
    expect((await lue(m, 'INI-009')).etalement).not.toBeNull()
  })

  it('arbitrerInitiatives (démarrage en lot) applique la même règle', async () => {
    const m = await monter()
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 500_000 }))
    const r = ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: ['INI-009' as IniId], demarrage: '2027-T4' }))
    expect(r.appliquees).toEqual(['INI-009'])
    expect((await lue(m, 'INI-009')).etalement).toBeNull()
  })
})

describe('previsualiserArbitrage', () => {
  it('avant / après arrondis, refus rendu, tout rôle', async () => {
    const m = await monter(['lecteur'], 'l.petit')
    const a = ok(await previsualiserArbitrage(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 584_000 }))
    expect(a.refus).toBeNull()
    expect(a.apres).toMatchObject({ report: 146_000, dureeEffective: 5, etalee: true })
    expect(Number.isInteger(a.apres.buildExercice)).toBe(true)
    // RG-AJU-06 : à 730 003 €, antérieur + build + report = coût alloué, sans dérive d'un euro
    const b = ok(await previsualiserArbitrage(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, coutTotal: 730_003 })).apres
    expect(b.partAnterieure + b.buildExercice + b.report).toBe(730_003)
    expect(ok(await previsualiserArbitrage(deps(m))({ id: I21, exercice: EXE, coutTotal: 1_000_000 })).refus).toBe('aucun_changement')
    expect(ok(await previsualiserArbitrage(deps(m))({ id: I21, exercice: EXE, coutTotal: 800_000 })).apres).toMatchObject({ report: 200_000, buildExercice: 600_000 })
    expect(ok(await previsualiserArbitrage(deps(m))({ id: I21, exercice: EXE, coutTotal: 1_200_000 })).apres).toMatchObject({ report: 300_000, buildExercice: 900_000 })
  })

  it('erreurs : extension inactive, initiative ou exercice inconnu, entrée invalide', async () => {
    const m = await monter()
    expect(await previsualiserArbitrage(m.deps)({ id: I21, exercice: EXE, coutTotal: 1 })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect(await previsualiserArbitrage(deps(m))({ id: 'INI-099' as IniId, exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await previsualiserArbitrage(deps(m))({ id: I21, exercice: 'EXE-2099' as ExerciceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect((await previsualiserArbitrage(deps(m))({ id: I21, exercice: EXE, coutTotal: 'x' as never })).ok).toBe(false)
  })
})

describe('definirAnnotationArbitrage', () => {
  it('écrit, remplace, efface ; trop longue refusée', async () => {
    const m = await monter()
    const d = definirAnnotationArbitrage(deps(m))
    ok(await d({ id: I21, annotation: '  À revoir en comité  ' }))
    expect((await lue(m, 'INI-021')).annotationArbitrage).toBe('À revoir en comité')
    ok(await d({ id: I21, annotation: 'Autre' }))
    expect((await lue(m, 'INI-021')).annotationArbitrage).toBe('Autre')
    expect(await d({ id: I21, annotation: 'x'.repeat(501) })).toMatchObject({ ok: false, erreur: { chemin: 'annotation' } })
    ok(await d({ id: I21, annotation: '   ' }))
    expect((await lue(m, 'INI-021')).annotationArbitrage).toBeNull()
    ok(await d({ id: I21, annotation: 'Encore' }))
    ok(await d({ id: I21, annotation: null }))
    expect((await lue(m, 'INI-021')).annotationArbitrage).toBeNull()
  })

  it('rôles : architecte, décideur ; porteur de l’initiative seulement ; lecteur refusé', async () => {
    const dec = await monter(['decideur'], 'd.martin')
    expect((await definirAnnotationArbitrage(deps(dec))({ id: I21, annotation: 'Décideur' })).ok).toBe(true)
    const p = await monter(['porteur'], 'p.leroy', i21({ porteur: 'p.leroy' }), i09({ porteur: 'autre' }))
    expect((await definirAnnotationArbitrage(deps(p))({ id: I21, annotation: 'Mienne' })).ok).toBe(true)
    expect(await definirAnnotationArbitrage(deps(p))({ id: 'INI-009' as IniId, annotation: 'Pas la mienne' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const l = await monter(['lecteur'], 'l.petit')
    expect(await definirAnnotationArbitrage(deps(l))({ id: I21, annotation: 'Lecteur' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('extension Budget inactive : refusée, rien d’écrit', async () => {
    const m = await monter()
    expect(await definirAnnotationArbitrage(m.deps)({ id: I21, annotation: 'x' })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect((await lue(m, 'INI-021')).annotationArbitrage).toBeNull()
  })
})

describe('lireFicheArbitrage', () => {
  it('fiche d’INI-009 étalée : situation, plafond, report, durée, lots, options, droits de l’architecte', async () => {
    const m = await monter()
    ok(await definirEtalement(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, build: 584_000 }))
    const f = ok(await lireFicheArbitrage(deps(m))({ id: 'INI-009' as IniId, exercice: EXE }))
    expect(f.arbitrage).toMatchObject({ etalee: true, dureeEffective: 5, report: 146_000, plafondBuildExercice: 730_000, buildExercice: 584_000, buildNominalExercice: 730_000, annotation: null, reliquat: false, retenue: true })
    expect(f.budget.montants.coutTotalAlloue).toBe(730_000)
    expect(f.options.durees).toContain(6)
    expect(f.options.demarrages).toHaveLength(8)
    expect(f.droits).toEqual({ priorite: true, planification: true, statut: true, etalement: true, ajustement: true, annotation: true, chiffrage: true, resteAFaire: true })
  })

  it('lecteur : tous les droits faux ; décideur : étaler et ajuster, pas de priorité ; porteur d’une autre initiative : pas d’annotation', async () => {
    const l = ok(await lireFicheArbitrage(deps(await monter(['lecteur'], 'l.petit')))({ id: I21, exercice: EXE }))
    expect(Object.values(l.droits).every((d) => d === false)).toBe(true)
    const d = ok(await lireFicheArbitrage(deps(await monter(['decideur'], 'd.martin')))({ id: I21, exercice: EXE }))
    expect(d.droits).toMatchObject({ priorite: false, etalement: true, ajustement: true, annotation: true })
    const p = ok(await lireFicheArbitrage(deps(await monter(['porteur'], 'p.leroy', i21({ porteur: 'autre' }))))({ id: I21, exercice: EXE }))
    expect(p.droits).toMatchObject({ annotation: false, etalement: false, ajustement: false })
  })

  it('reliquat engagé : priorité et planification fermées, étaler ouvert ; exercice clos : tout fermé', async () => {
    const m = await monter(['architecte'], 'a.durand', i21({ statutBudget: 'engagee', demarrage: '2026-T3', sousEnveloppes: sous(800_000) }))
    const f = ok(await lireFicheArbitrage(deps(m))({ id: I21, exercice: EXE }))
    expect(f.arbitrage.reliquat).toBe(true)
    expect(f.droits).toMatchObject({ priorite: false, planification: false, etalement: true, ajustement: true })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(Object.values(ok(await lireFicheArbitrage(deps(m))({ id: I21, exercice: EXE })).droits).every((x) => x === false)).toBe(true)
  })

  it('annotation et lots dans la fiche ; alertes de la grille (P1 non qualifiée) ; erreurs', async () => {
    const m = await monter(['architecte'], 'a.durand', i21({ priorite: 'p1', statutBudget: 'entrant_roadmap', annotationArbitrage: 'Note', compteurLots: 1, lots: [{ id: 'INI-021-L1', titre: 'Socle', statut: 'en_cours', dureeTrimestres: 2 }] }))
    const f = ok(await lireFicheArbitrage(deps(m))({ id: I21, exercice: EXE }))
    expect(f.arbitrage.annotation).toBe('Note')
    expect(f.arbitrage.alertes).toEqual(['p1_non_qualifiee'])
    expect(f.lots).toEqual([{ id: 'INI-021-L1', titre: 'Socle', statut: 'en_cours', dureeTrimestres: 2 }])
    expect(await lireFicheArbitrage(m.deps)({ id: I21, exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect(await lireFicheArbitrage(deps(m))({ id: 'INI-099' as IniId, exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireFicheArbitrage(deps(m))({ id: I21, exercice: 'EXE-2099' as ExerciceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('montants à zéro : initiative non chiffrée, plafond nul, étaler fermé', async () => {
    const m = await monter(['architecte'], 'a.durand', i21({ sousEnveloppes: [], statutBudget: null }))
    const f = ok(await lireFicheArbitrage(deps(m))({ id: I21, exercice: EXE }))
    expect(f.arbitrage.plafondBuildExercice).toBe(0)
    expect(f.droits.etalement).toBe(false)
    expect(f.droits.ajustement).toBe(false)
  })
})

describe('retenirInitiative : retour dans la campagne en une seule écriture (F05 V5-14, F07 V7-9)', () => {
  const NR = (surcharge: object = {}) => i21({ statutBudget: 'non_retenue', priorite: 'p3', ...surcharge })
  const retenir = (m: Monde) => retenirInitiative(deps(m))

  it('avec une priorité : statut `entrant_roadmap` et priorité dans une seule version d’historique', async () => {
    const m = await monter(['architecte'], 'a.durand', NR())
    const avant = ok(await listerVersions(deps(m))({ id: I21 })).length
    ok(await retenir(m)({ id: I21, exercice: EXE, priorite: 'p1' }))
    expect(await lue(m, 'INI-021')).toMatchObject({ statutBudget: 'entrant_roadmap', priorite: 'p1' })
    expect(ok(await listerVersions(deps(m))({ id: I21 })).length).toBe(avant + 1)
    const histo = ok(await lireHistoriqueObjet(deps(m))({ id: I21 }))
    expect(histo[0]?.note).toMatchObject({ action: 'retenirInitiative' })
    expect(histo.filter((h) => h.note?.action === 'retenirInitiative').flatMap((h) => h.changements.map((c) => c.champ)).toSorted()).toEqual(['priorite', 'statutBudget'])
  })

  it('sans priorité : seul le statut change ; le décideur le peut, pas le porteur ni le lecteur', async () => {
    const m = await monter(['decideur'], 'd.martin', NR({ priorite: 'p2' }))
    ok(await retenir(m)({ id: I21, exercice: EXE }))
    expect(await lue(m, 'INI-021')).toMatchObject({ statutBudget: 'entrant_roadmap', priorite: 'p2' })
    for (const role of ['porteur', 'lecteur'] as const) {
      const autre = await monter([role], 'p.leroy', NR({ porteur: 'p.leroy' }))
      expect(await retenir(autre)({ id: I21, exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect((await lue(autre, 'INI-021')).statutBudget).toBe('non_retenue')
    }
  })

  it('une priorité demande aussi le droit de la fixer : le décideur est refusé, rien n’est écrit', async () => {
    const m = await monter(['decideur'], 'd.martin', NR())
    expect(await retenir(m)({ id: I21, exercice: EXE, priorite: 'p1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect((await lue(m, 'INI-021')).statutBudget).toBe('non_retenue')
  })

  it('priorité refusée (P1 classée vers P2) : rien n’est écrit, l’initiative reste non retenue', async () => {
    const m = await monter(['architecte'], 'a.durand', NR({ priorite: 'p1', rang: 1 }))
    expect(await retenir(m)({ id: I21, exercice: EXE, priorite: 'p2' })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'priorite', detail: 'priorite_par_decision' } })
    expect(await lue(m, 'INI-021')).toMatchObject({ statutBudget: 'non_retenue', priorite: 'p1' })
    ok(await retenir(m)({ id: I21, exercice: EXE }))
    expect(await lue(m, 'INI-021')).toMatchObject({ statutBudget: 'entrant_roadmap', priorite: 'p1', rang: 1 })
  })

  it('refus : exercice clos ou inconnu, initiative déjà retenue ou hors campagne, entrée invalide, empreinte périmée, extension inactive', async () => {
    const m = await monter(['architecte'], 'a.durand', NR(), i09())
    expect(await retenir(m)({ id: 'INI-009' as IniId, exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await retenir(m)({ id: I21, exercice: 'EXE-2099' as ExerciceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect((await retenir(m)({ id: I21, exercice: EXE, priorite: 'p9' as never })).ok).toBe(false)
    expect(await retenir(m)({ id: I21, exercice: EXE, empreinte: 'perimee' })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
    expect(await retenirInitiative(m.deps)({ id: I21, exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await retenir(m)({ id: I21, exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await lue(m, 'INI-021')).statutBudget).toBe('non_retenue')
  })
})
