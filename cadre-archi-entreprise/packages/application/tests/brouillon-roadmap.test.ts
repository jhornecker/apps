import { describe, expect, it } from 'vitest'
import { creerBrouillonRoadmap, DepotBrouillonRoadmapMemoire, jeterBrouillonRoadmap, lireBrouillonRoadmap } from '../src/index.ts'
import { monde } from './outils.ts'

const avec = (m: ReturnType<typeof monde>, depot = new DepotBrouillonRoadmapMemoire()) => ({ ...m.deps, brouillonRoadmap: depot })

describe('brouillon de roadmap (UX-E02-F01)', () => {
  it('l\'architecte ouvre un brouillon vide, relu à l\'identique', async () => {
    const m = monde(['architecte']); const d = avec(m)
    const r = await creerBrouillonRoadmap(d)({ nom: 'Codir de décembre' })
    expect(r).toMatchObject({ ok: true, valeur: { nom: 'Codir de décembre', version: 1, ecarts: [], journal: [], curseur: 0, postits: [] } })
    expect(await lireBrouillonRoadmap(d)()).toEqual({ ok: true, valeur: r.ok ? r.valeur : null })
  })
  it('un seul brouillon à la fois', async () => {
    const m = monde(['architecte']); const d = avec(m)
    await creerBrouillonRoadmap(d)({ nom: 'A' })
    expect(await creerBrouillonRoadmap(d)({ nom: 'B' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'brouillon_existant' } })
  })
  it('refuse un nom vide et un dépôt absent', async () => {
    const m = monde(['architecte'])
    expect(await creerBrouillonRoadmap(avec(m))({ nom: '  ' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await creerBrouillonRoadmap(m.deps)({ nom: 'A' })).toMatchObject({ ok: false, erreur: { detail: 'depot_absent' } })
  })
  it('sans brouillon la lecture rend null ; jeter le retire et le garde dans l\'historique', async () => {
    const m = monde(['architecte']); const depot = new DepotBrouillonRoadmapMemoire(); const d = avec(m, depot)
    expect(await lireBrouillonRoadmap(d)()).toEqual({ ok: true, valeur: null })
    expect(await jeterBrouillonRoadmap(d)()).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await creerBrouillonRoadmap(d)({ nom: 'A' })
    expect(await jeterBrouillonRoadmap(d)()).toEqual({ ok: true, valeur: { jete: true } })
    expect(await lireBrouillonRoadmap(d)()).toEqual({ ok: true, valeur: null })
    expect(depot.historique).toHaveLength(1)
  })
  it('le lecteur lit mais n\'ouvre ni ne jette', async () => {
    const m = monde(['lecteur']); const d = avec(m)
    expect((await lireBrouillonRoadmap(d)()).ok).toBe(true)
    expect(await creerBrouillonRoadmap(d)({ nom: 'A' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await jeterBrouillonRoadmap(d)()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('écriture concurrente : une version obsolète est refusée', async () => {
    const depot = new DepotBrouillonRoadmapMemoire(); const m = monde(['architecte'])
    const r = await creerBrouillonRoadmap(avec(m, depot))({ nom: 'A' })
    if (!r.ok) throw new Error('création')
    expect(await depot.ecrire({ ...r.valeur, version: 2 }, 0)).toEqual({ ok: false, erreur: { code: 'version_obsolete' } })
    expect((await depot.ecrire({ ...r.valeur, version: 2 }, 1)).ok).toBe(true)
  })
})

// --- Édition, impact et validation (F02 à F05) ---

import { abandonnerInitiative, annulerGesteBrouillon, lireImpactBrouillon, lireVueBrouillon, modifierEcartBrouillon, modifierPostit, poserPostit, previsualiserValidationBrouillon, reinitialiserBrouillon, retablirGesteBrouillon, retirerEcartBrouillon, supprimerPostit, validerBrouillonRoadmap } from '../src/index.ts'
import { objets } from './outils.ts'

const ini = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', ...surcharge })
const elu = (placements: Record<string, [string, number]>) =>
  objets.scenario({ statut: 'elu', placements: Object.entries(placements).map(([lot, [debut, duree]]) => ({ lot, debut, duree })) })

/** INI-002 (prérequis) T1 à T2 2027 ; INI-001 dépend d'INI-002 et démarre en T3 : dépendance tenue en vigueur. */
const jeu = async () => {
  const m = monde(['architecte'])
  await m.poser(ini('INI-001', { liens: [{ type: 'depend_de', cible: 'INI-002', nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null, aConfirmer: false }] }), ini('INI-002'), ini('INI-003'), elu({ 'INI-001': ['2027-T3', 2], 'INI-002': ['2027-T1', 2], 'INI-003': ['2027-T1', 1] }))
  const depot = new DepotBrouillonRoadmapMemoire()
  const d = { ...m.deps, brouillonRoadmap: depot }
  await creerBrouillonRoadmap(d)({ nom: 'Codir' })
  return { m, d, depot }
}

describe('édition du brouillon (F02)', () => {
  it('déplace une initiative : un écart, rien d\'écrit dans le référentiel', async () => {
    const { m, d } = await jeu()
    const r = await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2028-T1' })
    expect(r).toMatchObject({ ok: true, valeur: { ecarts: [{ initiative: 'INI-001', debut: '2028-T1', fin: null, annulee: false }], curseur: 1, version: 2 } })
    const lue = await m.depot.lire('INI-001' as never)
    expect(lue.ok && lue.valeur.modifieLe).toBe('2026-11-28')
  })
  it('annule / rétablit, et « Annuler » sur une ligne retire ses écarts', async () => {
    const { d } = await jeu()
    await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2028-T1' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-002', annulee: true })
    expect((await annulerGesteBrouillon(d)()).ok && (await lireBrouillonRoadmap(d)())).toMatchObject({ valeur: { ecarts: [{ initiative: 'INI-001' }], curseur: 1 } })
    expect(await retablirGesteBrouillon(d)()).toMatchObject({ ok: true, valeur: { ecarts: [{ initiative: 'INI-001' }, { initiative: 'INI-002', annulee: true }] } })
    expect(await retirerEcartBrouillon(d)({ initiative: 'INI-002' })).toMatchObject({ ok: true, valeur: { ecarts: [{ initiative: 'INI-001' }] } })
    expect(await annulerGesteBrouillon(d)()).toMatchObject({ ok: true, valeur: { ecarts: [{ initiative: 'INI-001' }, { initiative: 'INI-002' }] } })
  })
  it('rien à annuler ni à rétablir : refus ; fin avant début, initiative inconnue : refus', async () => {
    const { d } = await jeu()
    expect(await annulerGesteBrouillon(d)()).toMatchObject({ ok: false, erreur: { detail: 'rien_a_annuler' } })
    expect(await retablirGesteBrouillon(d)()).toMatchObject({ ok: false, erreur: { detail: 'rien_a_retablir' } })
    expect(await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2028-T3', fin: '2028-T1' })).toMatchObject({ ok: false, erreur: { detail: 'avant_le_debut' } })
    expect(await modifierEcartBrouillon(d)({ initiative: 'INI-099', debut: '2028-T1' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: 'demain' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('revenir à la roadmap en vigueur : un seul acte défaisable ; les post-it restent', async () => {
    const { d } = await jeu()
    await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2028-T1' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-003', annulee: true })
    await poserPostit(d)({ texte: 'À revoir' })
    expect(await reinitialiserBrouillon(d)()).toMatchObject({ ok: true, valeur: { ecarts: [], postits: [{ texte: 'À revoir' }] } })
    expect(await annulerGesteBrouillon(d)()).toMatchObject({ ok: true, valeur: { ecarts: [{}, {}] } })
  })
  it('sans brouillon : introuvable ; lecteur : refusé', async () => {
    const m = monde(['architecte'])
    expect(await modifierEcartBrouillon({ ...m.deps, brouillonRoadmap: new DepotBrouillonRoadmapMemoire() })({ initiative: 'INI-001', debut: '2028-T1' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const { d } = await jeu()
    const lecteur = monde(['lecteur'])
    expect(await modifierEcartBrouillon({ ...lecteur.deps, brouillonRoadmap: d.brouillonRoadmap })({ initiative: 'INI-001', debut: '2028-T1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('post-it (F03)', () => {
  it('pose, modifie, déplace, supprime, et défait la suppression ; le texte reste du texte brut', async () => {
    const { d } = await jeu()
    const r = await poserPostit(d)({ texte: '<b>Arbitrer</b>', initiative: 'INI-001' })
    expect(r).toMatchObject({ ok: true, valeur: { postits: [{ id: 'PI-001', initiative: 'INI-001', texte: '<b>Arbitrer</b>', auteur: 'a.durand' }] } })
    expect(await poserPostit(d)({ texte: 'Libre', x: 40, y: 80 })).toMatchObject({ ok: true, valeur: { postits: [{ id: 'PI-001' }, { id: 'PI-002', x: 40, y: 80 }] } })
    expect(await modifierPostit(d)({ id: 'PI-002', x: 100 })).toMatchObject({ ok: true, valeur: { postits: [{}, { x: 100, y: 80 }] } })
    expect(await supprimerPostit(d)({ id: 'PI-001' })).toMatchObject({ ok: true, valeur: { postits: [{ id: 'PI-002' }] } })
    expect(await annulerGesteBrouillon(d)()).toMatchObject({ ok: true, valeur: { postits: [{ id: 'PI-001' }, { id: 'PI-002' }] } })
  })
  it('refuse un texte vide, une initiative inconnue, un post-it inconnu', async () => {
    const { d } = await jeu()
    expect(await poserPostit(d)({ texte: '  ' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await poserPostit(d)({ texte: 'x', initiative: 'INI-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await supprimerPostit(d)({ id: 'PI-009' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('impact du brouillon (F04)', () => {
  it('sans brouillon : null', async () => {
    const m = monde()
    expect(await lireImpactBrouillon({ ...m.deps, brouillonRoadmap: new DepotBrouillonRoadmapMemoire() })()).toEqual({ ok: true, valeur: null })
  })
  it('un déplacement qui casse une dépendance : « nouvelle » (+1), résolue si on la remet', async () => {
    const { d } = await jeu()
    const avant = await lireImpactBrouillon(d)()
    expect(avant).toMatchObject({ ok: true, valeur: { dependancesNonTenues: { vigueur: 0, brouillon: 0, ecart: 0 }, nouvelles: [] } })
    await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2027-T1' })
    const r = await lireImpactBrouillon(d)()
    expect(r).toMatchObject({ ok: true, valeur: { dependancesNonTenues: { vigueur: 0, brouillon: 1, ecart: 1 }, nouvelles: [{ a: 'INI-001', b: 'INI-002', niveau: 'rouge' }], resolues: [] } })
  })
  it('un déplacement qui résout une dépendance non tenue en vigueur : « résolue »', async () => {
    const m = monde()
    await m.poser(ini('INI-001', { liens: [{ type: 'depend_de', cible: 'INI-002', nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null, aConfirmer: false }] }), ini('INI-002'), elu({ 'INI-001': ['2027-T1', 2], 'INI-002': ['2027-T1', 2] }))
    const d = { ...m.deps, brouillonRoadmap: new DepotBrouillonRoadmapMemoire() }
    await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2027-T3' })
    expect(await lireImpactBrouillon(d)()).toMatchObject({ ok: true, valeur: { dependancesNonTenues: { vigueur: 1, brouillon: 0, ecart: -1 }, resolues: [{ a: 'INI-001', b: 'INI-002' }], nouvelles: [] } })
  })
  it('une initiative annulée rend ses dépendances caduques', async () => {
    const { d } = await jeu()
    await modifierEcartBrouillon(d)({ initiative: 'INI-002', annulee: true })
    expect(await lireImpactBrouillon(d)()).toMatchObject({ ok: true, valeur: { annulees: ['INI-002'], caduques: [{ a: 'INI-001', b: 'INI-002' }], nouvelles: [] } })
  })
})

describe('validation du brouillon (F05)', () => {
  it('récapitulatif : scénarios, abandons, dépendances non tenues, avertissement de roadmap changée', async () => {
    const { m, d } = await jeu()
    await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2027-T1' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-003', annulee: true })
    const r = await previsualiserValidationBrouillon(d)()
    expect(r).toMatchObject({ ok: true, valeur: { scenarios: [{ portefeuille: 'digital', titre: 'Roadmap Codir' }], abandons: [{ initiative: 'INI-003' }], dependancesNonTenues: 1, roadmapChangee: false } })
    await m.poser(objets.scenario({ id: 'SCN-050', statut: 'elu', placements: [{ lot: 'INI-001', debut: '2030-T1', duree: 1 }] }))
    await m.poser(objets.scenario({ id: 'SCN-001', statut: 'archive' }))
    expect(await previsualiserValidationBrouillon(d)()).toMatchObject({ ok: true, valeur: { roadmapChangee: true } })
  })
  it('valide : scénario brouillon placé selon le brouillon, notes reprises, initiative abandonnée avec décision sans partenaire, brouillon archivé', async () => {
    const { m, d, depot } = await jeu()
    await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2028-T1' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-003', annulee: true })
    await poserPostit(d)({ texte: 'Le codir veut INI-001 en 2028' })
    await poserPostit(d)({ texte: 'Budget à confirmer', initiative: 'INI-002' })
    expect(await validerBrouillonRoadmap(d)({ confirmer: false })).toMatchObject({ ok: false, erreur: { detail: 'confirmation_requise' } })
    const r = await validerBrouillonRoadmap(d)({ confirmer: true })
    expect(r).toMatchObject({ ok: true, valeur: { abandonnees: ['INI-003'] } })
    const scenarios = await m.depot.lister('scenario')
    const cree = scenarios.find((s) => s.type === 'scenario' && s.titre === 'Roadmap Codir')
    expect(cree).toMatchObject({ statut: 'brouillon', portefeuille: 'digital', eluPar: null })
    expect(cree?.type === 'scenario' && cree.placements.find((p) => p.lot === 'INI-001')).toEqual({ lot: 'INI-001', debut: '2028-T1', duree: 2 })
    expect(cree?.type === 'scenario' && cree.placements.some((p) => p.lot === 'INI-003')).toBe(false)
    expect(cree?.type === 'scenario' && cree.corps).toContain('Budget à confirmer')
    const i3 = await m.depot.lire('INI-003' as never)
    expect(i3.ok && i3.valeur).toMatchObject({ statut: 'abandonnee', motifAbandon: 'Annulée en codir, roadmap Codir' })
    const decisions = await m.depot.lister('decision')
    expect(decisions.filter((x) => x.type === 'decision' && x.typeDecision === 'arbitrage')).toHaveLength(1)
    expect(await depot.lire()).toBeUndefined()
    // Un nouveau brouillon peut être créé
    expect((await creerBrouillonRoadmap(d)({ nom: 'Suite' })).ok).toBe(true)
  })
  it('rien à valider, sans brouillon, lecteur : refus', async () => {
    const { d } = await jeu()
    expect(await validerBrouillonRoadmap(d)({ confirmer: true })).toMatchObject({ ok: false, erreur: { detail: 'rien_a_valider' } })
    const m = monde()
    expect(await validerBrouillonRoadmap({ ...m.deps, brouillonRoadmap: new DepotBrouillonRoadmapMemoire() })({ confirmer: true })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const l = monde(['lecteur'])
    expect(await validerBrouillonRoadmap({ ...l.deps, brouillonRoadmap: d.brouillonRoadmap })({ confirmer: true })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('abandon sans partenaire : la décision ne vise que l\'initiative', async () => {
    const m = monde()
    await m.poser(ini('INI-001'))
    const r = await abandonnerInitiative(m.deps)({ initiative: 'INI-001', motif: 'Annulée' })
    expect(r.ok && r.valeur.decision.liens.map((l) => l.cible)).toEqual(['INI-001'])
  })
})

describe('vue du brouillon (F02)', () => {
  it('période en vigueur et période du brouillon, annulée, modifiée, notes', async () => {
    const { d } = await jeu()
    await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2028-T1' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-003', annulee: true })
    await poserPostit(d)({ texte: 'n', initiative: 'INI-001' })
    const r = await lireVueBrouillon(d)()
    expect(r).toMatchObject({ ok: true, valeur: { lignes: [
      { initiative: 'INI-001', vigueur: { debut: '2027-T3', fin: '2027-T4' }, brouillon: { debut: '2028-T1', fin: '2028-T2' }, modifiee: true, annulee: false, notes: 1 },
      { initiative: 'INI-002', vigueur: { debut: '2027-T1', fin: '2027-T2' }, modifiee: false },
      { initiative: 'INI-003', brouillon: null, annulee: true },
    ] } })
  })
})
