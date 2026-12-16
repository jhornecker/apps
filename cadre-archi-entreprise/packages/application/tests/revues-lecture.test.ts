import { DecisionId, OptionId, RevueIniId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { IdentiteMemoire, lireValidation, soumettreDecision } from '../src/index.ts'
import { preparerRevue } from '../src/commandes/revues-gestion.ts'
import { proposerDecisionRevue, rendreDecisionRevue } from '../src/commandes/revues-decision.ts'
import { definirDocumentDecision, definirOptionsDecision } from '../src/commandes/revues-options.ts'
import { lireDecisionRevue } from '../src/requetes/decision-revue.ts'
import { lireRevues } from '../src/requetes/revues-vue.ts'
import { objets } from './outils.ts'
import { commeAdmin, commeDecideur, INI, mondeBudget, mondeRevues, PORTEUR, revueBrute, SEANCE } from './revues-outils.ts'
import { LotIniId } from '@cadre/domaine'

const E1 = RevueIniId.parse('INI-001-E1')
const O1 = OptionId.parse('O1')
const L1 = LotIniId.parse('INI-001-L1')
const AVEC_MONTANT = { ecart: { montant: 100_000, dureeTrimestres: 2 } }

const lire = async (m: Awaited<ReturnType<typeof mondeRevues>>, roles: readonly string[] = ['lecteur'], qui = 'l.lecteur') => {
  const r = await lireRevues({ ...m.deps, identite: IdentiteMemoire.avecRoles(qui, ...(roles as ['lecteur'])) })({ id: INI })
  if (!r.ok) throw new Error(`lecture refusée : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}

describe('lireRevues : séances proposées pour l\'avis DA', () => {
  it('liste les séances à venir de l\'instance de l\'avis, dont celles à ordre du jour validé', async () => {
    const m = await mondeRevues()
    await m.poser(
      objets.revue({ id: 'INS-31', typeInstance: 'revue_architecture', organe: null, date: '2027-02-10', titre: 'DSI', statut: 'ordre_du_jour_valide' }),
      objets.revue({ id: 'INS-32', typeInstance: 'revue_architecture', organe: null, date: '2027-03-10', titre: 'DSI 2' }),
      objets.revue({ id: 'INS-33', typeInstance: 'revue_architecture', organe: null, date: '2026-01-10', titre: 'DSI passé' }),
    )
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    const v = await lire(m, ['architecte'], 'a.durand')
    expect(v.revues[0]?.avisPrealable.seancesPossibles.map((s) => s.id)).toEqual(['INS-31', 'INS-32'])
  })
})

describe('lireRevues', () => {
  it('sans revue : frise vide, situation de l\'initiative, aucune prochaine action, geste « demander une revue » selon le rôle', async () => {
    const m = await mondeRevues()
    const v = await lire(m)
    expect(v).toMatchObject({ initiative: 'INI-001', revues: [], prochaineAction: null, situation: { code: 'avant_projet', revueEnCours: null, derniereRevue: null, nombreRevues: 0 }, lotsCouverts: { tous: false, lots: [] } })
    expect(v.preparer).toEqual({ permis: false, raison: 'role' })
    expect((await lire(m, ['architecte'], 'a.durand')).preparer.permis).toBe(true)
    expect((await lire(m, ['porteur'], PORTEUR)).preparer.permis).toBe(true)
    expect((await lire(m, ['porteur'], 'p.autre')).preparer.permis).toBe(false)
  })

  it('séances possibles : la charge (points inscrits, minutes, durée de la séance) est servie', async () => {
    const m = await mondeRevues()
    await m.poser(
      objets.adr({ id: 'ADR-041', statut: 'soumise', liens: [{ type: 'inscrit_a', cible: SEANCE, ordre: 1, dureeMin: 30, issue: null }] }),
      objets.adr({ id: 'ADR-042', statut: 'soumise', liens: [{ type: 'inscrit_a', cible: SEANCE, ordre: 2, dureeMin: 45, issue: null }] }),
      objets.adr({ id: 'ADR-043', statut: 'soumise', liens: [{ type: 'inscrit_a', cible: SEANCE, ordre: 3, dureeMin: null, issue: null }] }),
    )
    await preparerRevue(m.deps)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: { ecart: { dureeTrimestres: 2 } } })
    const [revue] = (await lire(m)).revues
    const duree = revue?.seancesPossibles.find((s) => s.id === SEANCE)?.charge.dureeMin
    expect(revue?.seancesPossibles.find((s) => s.id === SEANCE)?.charge).toEqual({ points: 3, minutes: 75, dureeMin: duree })
    expect(duree).toBeGreaterThan(0)
    expect(revue?.seancesPossibles.find((s) => s.id !== SEANCE)?.charge).toMatchObject({ points: 0, minutes: 0 })
  })

  it('une revue ouverte : séances possibles, avis préalable, attendus, gestes calculés par le serveur', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: { ecart: { dureeTrimestres: 2 } } })
    const [revue] = (await lire(m)).revues
    expect(revue).toMatchObject({
      id: 'INI-001-E1', type: 'b', libelle: 'Porte B · Lancement', etat: 'prevue', nature: 'initiale', regularisation: false, instance: 'comite_investissement', score: { fournis: 1, total: 9 },
      avisPrealable: { etat: 'a_demander', position: null, seance: null }, perimetre: { portee: 'initiative', lots: [] }, decision: null, issue: null,
    })
    expect(revue?.seancesPossibles.map((s) => s.id)).toEqual(['INS-01', 'INS-02'])
    expect(revue?.attendus.find((a) => a.code === 'cadrage')).toMatchObject({ auto: true, statut: 'non_demarre', forcer: null })
    expect(revue?.attendus.find((a) => a.code === 'lots')).toMatchObject({ auto: true, statut: 'fourni' })
    // Le lecteur ne peut rien faire ; l'architecte peut tout, dossier compris.
    expect(revue?.gestes.modifier).toEqual({ permis: false, raison: 'role' })
    const gestes = (await lire(m, ['architecte'], 'a.durand')).revues[0]?.gestes
    expect(gestes).toMatchObject({ modifier: { permis: true }, retirer: { permis: true }, demanderAvis: { permis: true }, proposerDecision: { permis: true }, preparerDossier: { permis: true } })
    expect(gestes?.issuesProposables.find((g) => g.issue === 'go')?.geste.permis).toBe(true)
    expect(gestes?.issuesProposables.map((g) => g.issue)).toEqual(['go', 'go_reserves', 'go_partiel', 'ajourne', 'no_go'])
    // Le porteur de l'initiative modifie, mais ne propose pas la décision (architecte seulement).
    const porteur = (await lire(m, ['porteur'], PORTEUR)).revues[0]?.gestes
    expect(porteur).toMatchObject({ modifier: { permis: true }, proposerDecision: { permis: false, raison: 'role' } })
  })

  it('prochaine action : planifier, proposer, soumettre puis rendre', async () => {
    const m = await mondeRevues()
    const a = commeAdmin(m)
    await preparerRevue(a)({ id: INI, type: 'b', budgetPropose: { ecart: { dureeTrimestres: 2 } } })
    expect((await lire(m)).prochaineAction).toEqual({ code: 'planifier_seance', revue: 'INI-001-E1', decision: null })
    await preparerRevue(a)({ id: INI, type: 'a', seance: SEANCE })
    const d = await proposerDecisionRevue(a)({ revue: E1, issue: 'go' })
    if (!d.ok) throw new Error('refusé')
    expect((await lire(m)).prochaineAction).toMatchObject({ code: 'soumettre_decision', decision: d.valeur.id })
    await soumettreDecision(a)({ id: d.valeur.id })
    expect((await lire(m)).prochaineAction).toMatchObject({ code: 'rendre_decision', decision: d.valeur.id })
    const v = await lire(m)
    expect(v.revues[0]?.gestes.proposerDecision).toEqual({ permis: false, raison: 'role' })
    expect((await lire(m, ['architecte'], 'a.durand')).revues[0]?.gestes.proposerDecision).toEqual({ permis: false, raison: 'decision_ouverte' })
  })

  it('une revue tranchée : situation à jour, gestes refusés, instantané figé', async () => {
    const m = await mondeRevues()
    const a = commeAdmin(m)
    await preparerRevue(a)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: { ecart: { dureeTrimestres: 2 } } })
    const d = await proposerDecisionRevue(a)({ revue: E1, issue: 'go' })
    if (!d.ok) throw new Error('refusé')
    await soumettreDecision(a)({ id: d.valeur.id })
    await rendreDecisionRevue(commeDecideur(m))({ decision: d.valeur.id, optionRetenue: O1, choix: 'valide' })
    const v = await lire(m, ['architecte'], 'a.durand')
    expect(v.situation).toMatchObject({ code: 'en_realisation', revueEnCours: null, derniereRevue: { id: 'INI-001-E1', type: 'b', issue: 'go', trancheeLe: '2026-11-29' } })
    expect(v.prochaineAction).toBeNull()
    expect(v.lotsCouverts.tous).toBe(true)
    expect(v.revues[0]).toMatchObject({ etat: 'franchie', issue: 'go', gestes: { modifier: { permis: false, raison: 'revue_tranchee' }, retirer: { permis: false }, proposerDecision: { permis: false, raison: 'revue_tranchee' } } })
    expect(v.revues[0]?.instantane?.volet?.decision).toBe('valide')
  })

  it('les montants sont absents quand le budget n\'est pas visible, présents avec l\'extension Budget', async () => {
    const revue = revueBrute({ budgetPropose: { avantVu: { montant: 300_000, dureeTrimestres: 6 }, ecart: AVEC_MONTANT.ecart } })
    const sans = await mondeRevues(['architecte'], 'a.durand', { revues: [revue], compteurRevues: 1 })
    const vSans = (await lire(sans)).revues[0]
    expect(vSans?.budgetPropose).toMatchObject({ avantVu: { montant: null }, ecart: { montant: null, dureeTrimestres: 2 } })
    expect(vSans?.voletBudget).toMatchObject({ avant: { montant: null }, demande: { ecart: { montant: null, dureeTrimestres: 2 } }, apres: { montant: null } })
    expect(JSON.stringify(vSans)).not.toContain('100000')
    expect(JSON.stringify(vSans)).not.toContain('300000')
    const avec = await mondeBudget(['architecte'], 'a.durand', { revues: [revue], compteurRevues: 1 })
    const vAvec = (await lire(avec)).revues[0]
    expect(vAvec?.budgetPropose).toMatchObject({ avantVu: { montant: 300_000 }, ecart: { montant: 100_000 }, budgetChangeDepuis: false })
    expect(vAvec?.voletBudget).toMatchObject({ avant: { montant: 300_000 }, apres: { montant: 400_000 } })
  })

  it('refuse un utilisateur non authentifié ou sans rôle, et une initiative inconnue', async () => {
    const m = await mondeRevues()
    expect(await lireRevues({ ...m.deps, identite: new IdentiteMemoire() })({ id: INI })).toEqual({ ok: false, erreur: { code: 'non_authentifie' } })
    expect(await lireRevues({ ...m.deps, identite: IdentiteMemoire.avecRoles('x') })({ id: INI })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await lireRevues(m.deps)({ id: 'INI-099' as never })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('lireValidation sert les revues, les lots couverts et la situation (champs ajoutés)', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b', seance: SEANCE })
    const r = await lireValidation(m.deps)({ id: INI })
    expect(r.ok && r.valeur.revues?.map((x) => x.id)).toEqual(['INI-001-E1'])
    expect(r.ok && r.valeur.situation).toMatchObject({ code: 'avant_projet', revueEnCours: 'INI-001-E1' })
    expect(r.ok && r.valeur.lotsCouverts).toEqual({ tous: false, lots: [] })
    expect(r.ok && r.valeur.maturite).toBe('indicative')
  })
})

/** Décision soumise avec deux options (O1 + O2 sur le lot 1) et un document. */
const decisionComplete = async () => {
  const m = await mondeRevues()
  const a = commeAdmin(m)
  await preparerRevue(a)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: { ecart: { dureeTrimestres: 3 } } })
  const d = await proposerDecisionRevue(a)({ revue: E1, issue: 'go' })
  if (!d.ok) throw new Error('refusé')
  const options = await definirOptionsDecision(a)({
    decision: d.valeur.id,
    options: [{ id: O1, titre: 'Demande du projet' }, { titre: 'Socle seul', recommandee: true, demande: { perimetre: { portee: 'lots', lots: [L1] }, ecart: { dureeTrimestres: 1 } } }],
  })
  if (!options.ok) throw new Error(`options refusées : ${JSON.stringify(options.erreur)}`)
  await definirDocumentDecision(a)({ decision: d.valeur.id, document: { nature: 'lien', url: 'https://documents.exemple.fr/revue/note.pptx', libelle: 'Note de lancement' } })
  await soumettreDecision(a)({ id: d.valeur.id })
  return { m, id: d.valeur.id }
}

describe('lireDecisionRevue', () => {
  it('sert la revue, les options avec leur volet, le préremplissage sur l\'option recommandée, le document et ses gestes', async () => {
    const { m, id } = await decisionComplete()
    const r = await lireDecisionRevue({ ...m.deps, identite: IdentiteMemoire.avecRoles('d.leroy', 'decideur') })({ decision: id })
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    const v = r.valeur
    expect(v).toMatchObject({
      decision: { id, statut: 'soumise', titre: 'Porte B · Lancement · Portail distributeur' }, initiative: { id: 'INI-001' }, revue: { id: 'INI-001-E1' }, seance: { id: SEANCE },
      recommandationDifferente: true, optionRetenue: null,
      document: { nature: 'lien', format: 'PPTX', libelle: 'Note de lancement' },
      prerempli: { optionRetenue: 'O2', choix: 'valide', montantAccorde: null, dureeAccordee: 1 },
      gestes: { rendre: { permis: true, raison: null }, modifierOptions: { permis: false, raison: 'role' }, definirDocument: { permis: false, raison: 'role' } },
    })
    expect(v.options.map((o) => [o.id, o.etat, o.recommandee])).toEqual([['O1', 'proposee', false], ['O2', 'proposee', true]])
    expect(v.options[1]?.demande).toMatchObject({ perimetre: { portee: 'lots', lots: [{ id: 'INI-001-L1', titre: 'Socle' }] }, ecart: { dureeTrimestres: 1 } })
    expect(v.options[1]?.horsDemande.map((l) => l.id)).toEqual(['INI-001-L2'])
    expect(v.options[0]?.horsDemande).toEqual([])
    expect(Object.keys(v.voletParOption)).toEqual(['O1', 'O2'])
    expect(v.voletParOption['O1']?.apres.dureeTrimestres).toBe(3)
    expect(v.voletParOption['O2']?.apres.dureeTrimestres).toBe(1)
    expect(v.volet).toEqual(v.voletParOption['O2'])
    expect(v.choix.find((c) => c.choix === 'valide')).toMatchObject({ issue: 'go', geste: { permis: true } })
    expect(v.choix.find((c) => c.choix === 'suspendu')).toMatchObject({ issue: null, geste: { permis: false, raison: 'choix_hors_type' } })
    expect(v.aSavoirAvantDeTrancher.map((s) => s.code)).toEqual(['avis_manquant', 'attendus_incomplets', 'recommandation_differente'])
  })

  it('le geste « rendre » est refusé à l\'architecte, et à tous quand la décision n\'est pas soumise ou est déjà rendue', async () => {
    const { m, id } = await decisionComplete()
    const archi = await lireDecisionRevue({ ...m.deps, identite: IdentiteMemoire.avecRoles('a.durand', 'architecte') })({ decision: id })
    expect(archi.ok && archi.valeur.gestes).toMatchObject({ rendre: { permis: false, raison: 'role_rendre' }, modifierOptions: { permis: true }, definirDocument: { permis: true } })
    const d = commeDecideur(m)
    await rendreDecisionRevue(d)({ decision: id, optionRetenue: OptionId.parse('O2'), choix: 'valide' })
    const rendue = await lireDecisionRevue({ ...m.deps, identite: IdentiteMemoire.avecRoles('a.durand', 'architecte', 'decideur') })({ decision: id })
    expect(rendue.ok && rendue.valeur).toMatchObject({
      prerempli: null, optionRetenue: 'O2', gestes: { rendre: { permis: false, raison: 'decision_rendue' }, modifierOptions: { permis: false, raison: 'decision_figee' }, definirDocument: { permis: false, raison: 'decision_figee' } },
    })
    expect(rendue.ok && rendue.valeur.options.map((o) => [o.id, o.etat])).toEqual([['O1', 'ecartee'], ['O2', 'retenue']])
    expect(rendue.ok && rendue.valeur.volet?.decision).toBe('valide')
  })

  it('les montants sont absents sans l\'extension Budget ; une décision sans revue est refusée ; un identifiant invalide aussi', async () => {
    const m = await mondeBudget()
    const a = commeAdmin(m)
    await preparerRevue(a)({ id: INI, type: 'b', budgetPropose: AVEC_MONTANT })
    const d = await proposerDecisionRevue(a)({ revue: E1, issue: 'go' })
    if (!d.ok) throw new Error('refusé')
    const avec = await lireDecisionRevue(m.deps)({ decision: d.valeur.id })
    expect(avec.ok && avec.valeur.prerempli).toMatchObject({ montantAccorde: 100_000 })
    expect(avec.ok && avec.valeur.demande.ecart.montant).toBe(100_000)
    Object.assign(m.deps, { extensions: [] })
    const sans = await lireDecisionRevue(m.deps)({ decision: d.valeur.id })
    expect(sans.ok && sans.valeur.prerempli).toMatchObject({ montantAccorde: null, dureeAccordee: 2 })
    expect(sans.ok && sans.valeur.demande.ecart).toEqual({ montant: null, dureeTrimestres: 2 })
    expect(JSON.stringify(sans)).not.toContain('100000')
    await m.poser(objets.adr())
    Object.assign(m.deps, { extensions: ['architecture'] })
    expect(await lireDecisionRevue(m.deps)({ decision: DecisionId.parse('ADR-001') })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'decision_sans_revue' } })
    expect(await lireDecisionRevue(m.deps)({ decision: 'x' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireDecisionRevue(m.deps)({ decision: DecisionId.parse('DEC-099') })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('refuse un utilisateur non authentifié', async () => {
    const { m, id } = await decisionComplete()
    expect(await lireDecisionRevue({ ...m.deps, identite: new IdentiteMemoire() })({ decision: id })).toEqual({ ok: false, erreur: { code: 'non_authentifie' } })
  })
})
