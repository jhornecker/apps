import type { DecisionId, IniId, ObjetId, ScnId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  ajouterLot, changerStatutScenario, creerScenario, modifierLot, deciderAdr, IdentiteMemoire, lireAlertesDecision, lireLotsInitiative, lireScenario, listerScenarios, modifierObjet, placerLot, proposerElection,
  rattacherInitiative, retirerPlacement, soumettreDecision, supprimerLot,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const S = (n: number | string) => (typeof n === 'number' ? `SCN-${String(n).padStart(3, '0')}` : n) as ScnId
const lire = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok) throw new Error(`absent : ${id}`)
  return r.valeur as unknown as { statut: string; eluPar: string | null; placements: { lot: string; debut: string; duree: number }[]; liens: Record<string, unknown>[]; trace: unknown[] }
}
const initiatives = (m: Monde) =>
  m.poser(
    objets.initiative({ id: 'INI-001', portefeuille: 'digital', dateSouhaitee: '2027-T2' }),
    objets.initiative({ id: 'INI-002', portefeuille: 'digital', dateSouhaitee: '2027-T3', lots: [{ id: 'INI-002-L1', titre: 'Un', statut: 'a_planifier' }, { id: 'INI-002-L2', titre: 'Deux', statut: 'a_planifier' }], compteurLots: 2 }),
    objets.initiative({ id: 'INI-003', portefeuille: 'finance', dateSouhaitee: '2027-T1' }),
  )

describe('CréerScénario (F01) : zéro, dates souhaitées, copie', () => {
  it('à partir de zéro : brouillon vide, ID SCN-NNN, aucun élu', async () => {
    const m = monde()
    const r = await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'Scénario A' })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'SCN-001', type: 'scenario', statut: 'brouillon', portefeuille: 'digital', placements: [], eluPar: null } })
    expect(await m.index.lire('SCN-001' as ObjetId)).toBeDefined()
    expect(await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'B' })).toMatchObject({ ok: true, valeur: { id: 'SCN-002' } })
  })
  it('numérote après le plus grand numéro, les ID de la spec (SCN-DIG-B) n\'entrent pas dans la suite', async () => {
    const m = monde()
    await m.poser(objets.scenario({ id: 'SCN-DIG-B' }), objets.scenario({ id: 'SCN-007' }))
    expect(await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'x' })).toMatchObject({ ok: true, valeur: { id: 'SCN-008' } })
  })
  it('depuis les dates souhaitées : les lots à la suite, un trimestre sans taille, le reste au bac', async () => {
    const m = monde(); await initiatives(m)
    const r = await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'Souhaits', mode: 'souhaitees' })
    expect(r.ok && r.valeur.placements).toEqual([
      { lot: 'INI-001', debut: '2027-T2', duree: 1 },
      { lot: 'INI-002-L1', debut: '2027-T3', duree: 1 },
      { lot: 'INI-002-L2', debut: '2027-T4', duree: 1 },
    ])
  })
  it('copie : reprend les placements, repasse en brouillon, ne reprend jamais l\'élection', async () => {
    const m = monde()
    await m.poser(objets.scenario({ id: 'SCN-001', statut: 'elu', eluPar: 'DEC-001', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }] }))
    const r = await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'Copie de A', mode: 'copie', copieDe: 'SCN-001' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'brouillon', eluPar: null, placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }] } })
    expect((await lire(m, 'SCN-001')).statut).toBe('elu')
  })
  it('copie : source obligatoire, du même portefeuille, existante ; source interdite hors copie', async () => {
    const m = monde()
    await m.poser(objets.scenario({ id: 'SCN-001', portefeuille: 'finance' }))
    expect(await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'x', mode: 'copie' })).toMatchObject({ ok: false, erreur: { detail: 'copie_sans_source' } })
    expect(await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'x', mode: 'copie', copieDe: 'SCN-001' })).toMatchObject({ ok: false, erreur: { detail: 'copie_autre_portefeuille' } })
    expect(await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'x', mode: 'copie', copieDe: 'SCN-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'x', copieDe: 'SCN-001' })).toMatchObject({ ok: false, erreur: { detail: 'copie_non_attendue' } })
  })
  it('refuse un portefeuille mal formé, un titre vide, un mode inconnu ; accepte un portefeuille inconnu du paramétrage', async () => {
    const m = monde()
    expect(await creerScenario(m.deps)({ portefeuille: '../x', titre: 'x' })).toMatchObject({ ok: false, erreur: { chemin: 'portefeuille' } })
    expect(await creerScenario(m.deps)({ portefeuille: 'digital', titre: ' ' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await creerScenario(m.deps)({ portefeuille: 'digital', titre: 'x', mode: 'magie' as never })).toMatchObject({ ok: false, erreur: { chemin: 'mode' } })
    expect((await creerScenario(m.deps)({ portefeuille: 'fantome', titre: 'x' })).ok).toBe(true)
  })
  it('architecte et porteur créent ; décideur et lecteur non', async () => {
    for (const roles of [['architecte'], ['porteur']] as const) expect((await creerScenario(monde(roles).deps)({ portefeuille: 'digital', titre: 'x' })).ok, roles.join()).toBe(true)
    for (const roles of [['decideur'], ['lecteur']] as const) expect(await creerScenario(monde(roles).deps)({ portefeuille: 'digital', titre: 'x' }), roles.join()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('deux créations simultanées obtiennent deux ID distincts', async () => {
    const m = monde()
    const rs = await Promise.all([1, 2, 3].map((n) => creerScenario(m.deps)({ portefeuille: 'digital', titre: `S${String(n)}` })))
    expect(rs.map((r) => r.ok && r.valeur.id).sort()).toEqual(['SCN-001', 'SCN-002', 'SCN-003'])
  })
})

describe('placements : placer, déplacer, retirer', () => {
  it('place, déplace et retire un lot ; rien n\'est refusé sur le fond (lot inconnu = alerte)', async () => {
    const m = monde(); await initiatives(m); await m.poser(objets.scenario())
    expect((await placerLot(m.deps)({ id: S(1), lot: 'INI-001', debut: '2027-T1', duree: 2 })).ok).toBe(true)
    expect((await placerLot(m.deps)({ id: S(1), lot: 'INI-001', debut: '2027-T3', duree: 1 })).ok).toBe(true)
    expect((await lire(m, 'SCN-001')).placements).toEqual([{ lot: 'INI-001', debut: '2027-T3', duree: 1 }])
    expect((await placerLot(m.deps)({ id: S(1), lot: 'INI-999-L1', debut: '2027-T1', duree: 1 })).ok).toBe(true)
    expect((await retirerPlacement(m.deps)({ id: S(1), lot: 'INI-001' })).ok).toBe(true)
    expect((await retirerPlacement(m.deps)({ id: S(1), lot: 'INI-001' })).ok).toBe(true)
    expect((await lire(m, 'SCN-001')).placements.map((p) => p.lot)).toEqual(['INI-999-L1'])
    const v = await lireScenario(m.deps)({ id: S(1) })
    expect(v.ok && v.valeur.alertes).toEqual([{ code: 'lot_inconnu', lot: 'INI-999-L1' }])
  })
  it('refuse un format invalide (trimestre, durée, ID de lot)', async () => {
    const m = monde(); await m.poser(objets.scenario())
    for (const faux of [{ debut: '2027-T5', duree: 1, lot: 'INI-001' }, { debut: '2027-T1', duree: 0, lot: 'INI-001' }, { debut: '2027-T1', duree: 1.5, lot: 'INI-001' }, { debut: '2027-T1', duree: 1, lot: '../x' }]) {
      expect(await placerLot(m.deps)({ id: S(1), ...faux }), JSON.stringify(faux)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    }
  })
  it('un scénario élu ou archivé ne se modifie plus : on le duplique (RG-SCN-02)', async () => {
    const m = monde()
    await m.poser(objets.scenario({ id: 'SCN-001', statut: 'elu' }), objets.scenario({ id: 'SCN-002', statut: 'archive' }))
    for (const n of [1, 2]) {
      expect(await placerLot(m.deps)({ id: S(n), lot: 'INI-001', debut: '2027-T1', duree: 1 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
      expect(await retirerPlacement(m.deps)({ id: S(n), lot: 'INI-001' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    }
  })
  it('scénario inconnu : objet introuvable ; lecteur et décideur refusés', async () => {
    const m = monde()
    expect(await placerLot(m.deps)({ id: S(9), lot: 'INI-001', debut: '2027-T1', duree: 1 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    for (const roles of [['lecteur'], ['decideur']] as const) {
      const autre = monde(roles); await autre.poser(objets.scenario())
      expect(await placerLot(autre.deps)({ id: S(1), lot: 'INI-001', debut: '2027-T1', duree: 1 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })
  it('le bac vient du scénario ; les périodes des lots viennent des dates de l\'initiative, jamais du scénario élu (UX-E12-F02)', async () => {
    const m = monde(); await initiatives(m)
    await m.poser(
      objets.scenario({ id: 'SCN-001', statut: 'elu', placements: [{ lot: 'INI-002-L1', debut: '2030-T1', duree: 1 }] }),
      objets.initiative({ id: 'INI-002', portefeuille: 'digital', demarrage: '2027-T3', lots: [{ id: 'INI-002-L1', titre: 'Un', statut: 'a_planifier', dureeTrimestres: 2 }, { id: 'INI-002-L2', titre: 'Deux', statut: 'a_planifier' }], compteurLots: 2 }),
    )
    const r = await lireLotsInitiative(m.deps)({ id: 'INI-002' as IniId })
    expect(r.ok && r.valeur.consolidation.periode).toEqual({ debut: '2027-T3', fin: '2028-T1' })
    const b = await lireScenario(m.deps)({ id: S(1) })
    expect(b.ok && b.valeur.bac.map((l) => l.cle)).toEqual(['INI-001', 'INI-002-L2'])
  })
})

describe('statut : soumettre, archiver (jamais élire d\'un clic)', () => {
  it('brouillon → soumis → brouillon ; archive final ; elu non atteignable', async () => {
    const m = monde(['porteur']); await m.poser(objets.scenario())
    expect(await changerStatutScenario(m.deps)({ id: S(1), vers: 'soumis' })).toMatchObject({ ok: true, valeur: { statut: 'soumis' } })
    expect((await changerStatutScenario(m.deps)({ id: S(1), vers: 'brouillon' })).ok).toBe(true)
    expect(await changerStatutScenario(m.deps)({ id: S(1), vers: 'elu' as never })).toMatchObject({ ok: false, erreur: { detail: 'statut_non_direct' } })
    expect((await changerStatutScenario(m.deps)({ id: S(1), vers: 'archive' })).ok).toBe(true)
    expect(await changerStatutScenario(m.deps)({ id: S(1), vers: 'soumis' })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
  })
  it('l\'élu ne quitte son état que par l\'élection d\'un autre', async () => {
    const m = monde(); await m.poser(objets.scenario({ statut: 'elu' }))
    expect(await changerStatutScenario(m.deps)({ id: S(1), vers: 'archive' })).toMatchObject({ ok: false, erreur: { detail: 'statut_non_direct' } })
  })
})

describe('élection par une décision de planification acceptée (RG-SCN-01)', () => {
  const accepter = async (m: Monde, decision: string) => {
    await soumettreDecision(m.deps)({ id: decision as DecisionId })
    return deciderAdr({ ...m.deps, identite: IdentiteMemoire.avecRoles('d.dsi', 'decideur') })({ id: decision as DecisionId, issue: 'accepte', motif: 'Scénario retenu' })
  }

  it('proposer crée une décision de planification en brouillon, reliée au scénario, sans rien élire', async () => {
    const m = monde(); await m.poser(objets.scenario({ titre: 'Portail décalé' }))
    const r = await proposerElection(m.deps)({ scenario: S(1) })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'DEC-001', typeDecision: 'planification', statut: 'brouillon', portefeuille: 'digital', decideur: 'comite_portefeuille', liens: [{ type: 'elit', cible: 'SCN-001' }] } })
    expect((await lire(m, 'SCN-001')).statut).toBe('brouillon')
  })
  it('l\'acceptation élit le scénario et archive l\'ancien élu du même portefeuille, pas ceux des autres', async () => {
    const m = monde()
    await m.poser(
      objets.scenario({ id: 'SCN-001', statut: 'elu', eluPar: 'DEC-900' }), objets.scenario({ id: 'SCN-002', statut: 'soumis' }),
      objets.scenario({ id: 'SCN-003', statut: 'elu', portefeuille: 'finance' }),
    )
    await proposerElection(m.deps)({ scenario: S(2) })
    expect((await accepter(m, 'DEC-001')).ok).toBe(true)
    expect(await lire(m, 'SCN-002')).toMatchObject({ statut: 'elu', eluPar: 'DEC-001' })
    expect((await lire(m, 'SCN-001')).statut).toBe('archive')
    expect((await lire(m, 'SCN-003')).statut).toBe('elu')
  })
  it('le scénario élu est lu par l\'index (un seul élu par portefeuille)', async () => {
    const m = monde()
    await m.poser(objets.scenario({ id: 'SCN-001', statut: 'elu' }), objets.scenario({ id: 'SCN-002' }))
    await proposerElection(m.deps)({ scenario: S(2) })
    await accepter(m, 'DEC-001')
    const elus = await m.index.lister('scenario', { statut: 'elu' })
    expect(elus.map((e) => e.id)).toEqual(['SCN-002'])
  })
  it('une décision rejetée, ou seulement soumise, n\'élit rien', async () => {
    const m = monde(); await m.poser(objets.scenario())
    await proposerElection(m.deps)({ scenario: S(1) })
    await soumettreDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect((await lire(m, 'SCN-001')).statut).toBe('brouillon')
    await deciderAdr({ ...m.deps, identite: IdentiteMemoire.avecRoles('d.dsi', 'decideur') })({ id: 'DEC-001' as DecisionId, issue: 'refuse', motif: 'Non' })
    expect((await lire(m, 'SCN-001')).statut).toBe('brouillon')
  })
  it('un scénario archivé entre-temps : la décision est acceptée quand même (rien ne bloque), l\'alerte le dit', async () => {
    const m = monde(); await m.poser(objets.scenario())
    await proposerElection(m.deps)({ scenario: S(1) })
    await soumettreDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    await changerStatutScenario(m.deps)({ id: S(1), vers: 'archive' })
    const r = await deciderAdr({ ...m.deps, identite: IdentiteMemoire.avecRoles('d.dsi', 'decideur') })({ id: 'DEC-001' as DecisionId, issue: 'accepte', motif: 'Oui' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'acceptee' } })
    expect((await lire(m, 'SCN-001')).statut).toBe('archive')
    const alertes = await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect(alertes.ok && alertes.valeur.alertes).toContain('election_sans_effet')
  })
  it('une élection réussie ne lève pas l\'alerte', async () => {
    const m = monde(); await m.poser(objets.scenario())
    await proposerElection(m.deps)({ scenario: S(1) })
    await accepter(m, 'DEC-001')
    const alertes = await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect(alertes.ok && alertes.valeur.alertes).not.toContain('election_sans_effet')
  })
  it('refuse de proposer un scénario archivé ou déjà élu, ou de doubler une proposition ouverte ; scénario inconnu', async () => {
    const m = monde(); await m.poser(objets.scenario({ id: 'SCN-001', statut: 'archive' }), objets.scenario({ id: 'SCN-002', statut: 'elu' }), objets.scenario({ id: 'SCN-003' }))
    expect(await proposerElection(m.deps)({ scenario: S(1) })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await proposerElection(m.deps)({ scenario: S(2) })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await proposerElection(m.deps)({ scenario: S(3) })).ok).toBe(true)
    expect(await proposerElection(m.deps)({ scenario: S(3) })).toMatchObject({ ok: false, erreur: { detail: 'election_deja_proposee' } })
    expect(await proposerElection(m.deps)({ scenario: S(9) })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('seul l\'architecte propose ; seul le décideur accepte', async () => {
    const m = monde(['porteur']); await m.poser(objets.scenario())
    expect(await proposerElection(m.deps)({ scenario: S(1) })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('cohérence avec les lots et les initiatives', () => {
  it('le premier lot reprend le placement du lot implicite ; la suppression du lot retire son placement', async () => {
    const m = monde(); await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital' }), objets.scenario({ placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 3 }] }), objets.scenario({ id: 'SCN-002', statut: 'archive', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 3 }] }))
    await ajouterLot(m.deps)({ initiative: 'INI-001' as IniId, titre: 'Premier' })
    expect((await lire(m, 'SCN-001')).placements).toEqual([{ lot: 'INI-001-L1', debut: '2027-T1', duree: 3 }])
    expect((await lire(m, 'SCN-002')).placements, 'les archives sont historiques').toEqual([{ lot: 'INI-001', debut: '2027-T1', duree: 3 }])
    await supprimerLot(m.deps)({ lot: 'INI-001-L1' as never })
    expect((await lire(m, 'SCN-001')).placements).toEqual([])
  })
  it('l\'initiative qui change de portefeuille sort des scénarios de l\'ancien (rattacher, ou modifier)', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ id: 'INI-001', portefeuille: 'digital' }), objets.initiative({ id: 'INI-002', portefeuille: 'digital' }),
      objets.scenario({ id: 'SCN-001', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 1 }, { lot: 'INI-002', debut: '2027-T2', duree: 1 }] }),
      objets.scenario({ id: 'SCN-002', statut: 'elu', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 1 }] }),
      objets.scenario({ id: 'SCN-003', portefeuille: 'finance', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 1 }] }),
    )
    expect((await rattacherInitiative(m.deps)({ id: 'INI-001' as IniId, portefeuille: 'finance' })).ok).toBe(true)
    expect((await lire(m, 'SCN-001')).placements.map((p) => p.lot)).toEqual(['INI-002'])
    expect((await lire(m, 'SCN-002')).placements, 'l\'élu aussi : l\'initiative a quitté le portefeuille').toEqual([])
    expect((await lire(m, 'SCN-003')).placements.map((p) => p.lot), 'le portefeuille d\'arrivée n\'est pas touché : elle revient au bac').toEqual(['INI-001'])
    expect((await modifierObjet(m.deps)({ id: 'INI-002' as ObjetId, champs: { portefeuille: 'data' } })).ok).toBe(true)
    expect((await lire(m, 'SCN-001')).placements).toEqual([])
  })
  it('rattacher sans changer de portefeuille, ou depuis aucun, ne touche aucun scénario', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: null }), objets.scenario({ placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 1 }] }))
    await rattacherInitiative(m.deps)({ id: 'INI-001' as IniId, portefeuille: 'digital' })
    expect((await lire(m, 'SCN-001')).placements).toHaveLength(1)
  })
})

describe('lecture : listerScenarios, lireScenario', () => {
  it('tout rôle reconnu voit les brouillons, triés ; filtre par portefeuille et statut', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.scenario({ id: 'SCN-002', portefeuille: 'finance' }), objets.scenario({ id: 'SCN-001' }), objets.scenario({ id: 'SCN-003', statut: 'elu' }))
    const tous = await listerScenarios(m.deps)()
    expect(tous.ok && tous.valeur.map((s) => s.id)).toEqual(['SCN-001', 'SCN-003', 'SCN-002'])
    const digital = await listerScenarios(m.deps)({ portefeuille: 'digital', statut: 'elu' })
    expect(digital.ok && digital.valeur.map((s) => s.id)).toEqual(['SCN-003'])
  })
  it('lireScenario : lignes enrichies, bac, plusieurs élus signalés, modifiable selon le rôle et le statut', async () => {
    const m = monde(['lecteur']); await initiatives(m)
    await m.poser(objets.scenario({ placements: [{ lot: 'INI-002-L1', debut: '2027-T3', duree: 2 }] }), objets.scenario({ id: 'SCN-002', statut: 'elu' }), objets.scenario({ id: 'SCN-003', statut: 'elu' }))
    const r = await lireScenario(m.deps)({ id: S(1) })
    expect(r.ok && r.valeur).toMatchObject({ lignes: [{ lot: 'INI-002-L1', initiative: 'INI-002', titreLot: 'Un', debut: '2027-T3', periode: { debut: '2027-T3', fin: '2027-T4' } }], plusieursElus: true, modifiable: false, election: null })
    expect(r.ok && r.valeur.bac.map((l) => l.cle)).toEqual(['INI-001', 'INI-002-L2'])
    const archi = monde(); await archi.poser(objets.scenario())
    expect((await lireScenario(archi.deps)({ id: S(1) }))).toMatchObject({ valeur: { modifiable: true } })
    expect(await lireScenario(m.deps)({ id: S(9) })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('durée de l\'initiative = somme de ses lots, répercutée dans les scénarios', () => {
  const niveau = async (m: Monde) => (await lire(m, 'INI-001')) as unknown as { dureeTrimestres: number | null; lots: { id: string; dureeTrimestres: number | null }[] }

  it('une initiative de 2 trimestres qui reçoit des lots : le premier garde sa taille, puis la somme suit chaque ajout et chaque réglage', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', dureeTrimestres: 2 }), objets.scenario({ placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }] }))
    await ajouterLot(m.deps)({ initiative: 'INI-001' as IniId, titre: 'Un' })
    expect((await niveau(m)).dureeTrimestres).toBe(2)
    expect((await lire(m, 'SCN-001')).placements).toEqual([{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }])

    await ajouterLot(m.deps)({ initiative: 'INI-001' as IniId, titre: 'Deux', dureeTrimestres: 4 })
    expect((await niveau(m)).dureeTrimestres, '2 + 4 = 6 trimestres').toBe(6)
    expect((await lire(m, 'SCN-001')).placements).toEqual([{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }, { lot: 'INI-001-L2', debut: '2027-T3', duree: 4 }])

    await modifierLot(m.deps)({ lot: 'INI-001-L1' as never, dureeTrimestres: 1 })
    expect((await niveau(m)).dureeTrimestres).toBe(5)
    expect((await lire(m, 'SCN-001')).placements, 'le lot suivant est avancé').toEqual([{ lot: 'INI-001-L1', debut: '2027-T1', duree: 1 }, { lot: 'INI-001-L2', debut: '2027-T2', duree: 4 }])

    await supprimerLot(m.deps)({ lot: 'INI-001-L2' as never })
    expect((await niveau(m)).dureeTrimestres).toBe(1)
  })

  it('un scénario qui ne place pas l\'initiative est laissé tel quel (ses lots restent au bac) ; les archives sont historiques', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', dureeTrimestres: 2 }), objets.scenario({ placements: [] }), objets.scenario({ id: 'SCN-002', statut: 'archive', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }] }))
    await ajouterLot(m.deps)({ initiative: 'INI-001' as IniId, titre: 'Un' })
    await ajouterLot(m.deps)({ initiative: 'INI-001' as IniId, titre: 'Deux', dureeTrimestres: 4 })
    expect((await lire(m, 'SCN-001')).placements).toEqual([])
    expect((await lire(m, 'SCN-002')).placements).toEqual([{ lot: 'INI-001', debut: '2027-T1', duree: 2 }])
  })

  it('la taille ne descend pas sous la somme des lots (refus), mais peut la dépasser : le reste à découper se consomme puis se conserve', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital' }))
    await ajouterLot(m.deps)({ initiative: 'INI-001' as IniId, titre: 'Un', dureeTrimestres: 4 })
    await ajouterLot(m.deps)({ initiative: 'INI-001' as IniId, titre: 'Deux', dureeTrimestres: 6 })
    expect((await niveau(m)).dureeTrimestres, '4 + 6 = 10').toBe(10)
    expect(await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { dureeTrimestres: 9 } })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'dureeTrimestres', detail: 'inferieure_aux_lots' } })
    expect(await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { dureeTrimestres: 15 } })).toMatchObject({ ok: true })
    expect((await niveau(m)).dureeTrimestres, 'sizée à 15 : 5 trimestres restent à découper').toBe(15)
    await ajouterLot(m.deps)({ initiative: 'INI-001' as IniId, titre: 'Trois', dureeTrimestres: 3 })
    expect((await niveau(m)).dureeTrimestres, 'un lot complémentaire consomme le reste : la taille ne bouge pas').toBe(15)
    await modifierLot(m.deps)({ lot: 'INI-001-L1' as never, dureeTrimestres: 2 })
    expect((await niveau(m)).dureeTrimestres, 'un lot raccourci : le reste de 2 est conservé (11 + 2)').toBe(13)
    await modifierLot(m.deps)({ lot: 'INI-001-L2' as never, dureeTrimestres: 9 })
    expect((await niveau(m)).dureeTrimestres, 'la somme (14) dépasse la taille : la taille suit').toBe(14)
  })

  it('sans lot, la taille de l\'initiative est celle de son placement : elle s\'allonge, le scénario suit', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', dureeTrimestres: 2 }), objets.scenario({ placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }] }))
    await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { dureeTrimestres: 5 } })
    expect((await lire(m, 'SCN-001')).placements).toEqual([{ lot: 'INI-001', debut: '2027-T1', duree: 5 }])
  })

  it('la date de démarrage de l\'initiative décale ses placements dans les scénarios modifiables, pas dans l\'élu', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', dateSouhaitee: '2027-T1', dureeTrimestres: 2 }),
      objets.scenario({ placements: [{ lot: 'INI-001', debut: '2027-T2', duree: 2 }] }),
      objets.scenario({ id: 'SCN-002', statut: 'elu', placements: [{ lot: 'INI-001', debut: '2027-T2', duree: 2 }] }),
    )
    await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { dateSouhaitee: '2027-T3' } })
    expect((await lire(m, 'SCN-001')).placements, 'brouillon : décalé de 2 trimestres').toEqual([{ lot: 'INI-001', debut: '2027-T4', duree: 2 }])
    expect((await lire(m, 'SCN-002')).placements, 'élu : plan arbitré, inchangé').toEqual([{ lot: 'INI-001', debut: '2027-T2', duree: 2 }])
  })
})

describe('placerLot : pas sous la durée chiffrée', () => {
  it('un lot ne se place pas sur moins que sa durée chiffrée ; plus long, c\'est permis', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', dureeTrimestres: 3 }), objets.scenario({ placements: [] }))
    expect(await placerLot(m.deps)({ id: 'SCN-001' as ScnId, lot: 'INI-001', debut: '2027-T1', duree: 2 })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'duree', detail: 'inferieure_au_chiffrage' } })
    expect(await placerLot(m.deps)({ id: 'SCN-001' as ScnId, lot: 'INI-001', debut: '2027-T1', duree: 3 })).toMatchObject({ ok: true })
    expect(await placerLot(m.deps)({ id: 'SCN-001' as ScnId, lot: 'INI-001', debut: '2027-T1', duree: 5 })).toMatchObject({ ok: true })
  })
})
