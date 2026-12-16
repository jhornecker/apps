import { TypeDecision, type DecisionId, type InstanceId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  changerStatut, decisionsEnAttente, deciderAdr, flash, lireAgenda, lireEcheancesInstances, lireAlertesDecision, lireExtensions, listerObjets, modifierObjet, planifierRevue, redigerBrouillonDecision,
  rechercher, chercherReferences, soumettreDecision,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const PAS_D_EXTENSION = { extensions: [] as const }

describe('RedigerBrouillonDecision : types de décision et instance', () => {
  it.each(TypeDecision.options.filter((t) => t !== 'adr' && t !== 'arbitrage_budgetaire' && t !== 'porte'))('crée une décision de type %s en brouillon, ID DEC-NNN', async (typeDecision) => {
    const m = monde()
    const r = await redigerBrouillonDecision(m.deps)({ typeDecision, titre: 'Classer les P1', decideur: 'DSI', corps: 'Contexte', portefeuille: 'digital' })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'DEC-001', type: 'decision', typeDecision, statut: 'brouillon', typeInstance: null, portefeuille: 'digital' } })
  })
  it('sans type, la décision est un ADR (comportement du MVP)', async () => {
    const m = monde()
    expect(await redigerBrouillonDecision(m.deps)({ titre: 'x', decideur: 'DSI' })).toMatchObject({ ok: true, valeur: { typeDecision: 'adr' } })
  })
  it('l\'ID suit le plus grand numéro de tous les ID du type, ADR-NNN compris', async () => {
    const m = monde()
    await m.poser(objets.adr({ id: 'ADR-007' }), objets.adr({ id: 'DEC-002' }))
    expect(await redigerBrouillonDecision(m.deps)({ typeDecision: 'arbitrage', titre: 'x', decideur: 'DSI' })).toMatchObject({ ok: true, valeur: { id: 'DEC-008' } })
  })
  it('un code de portefeuille inconnu est enregistré, jamais refusé ; un code malformé est refusé par le schéma', async () => {
    const m = monde()
    expect((await redigerBrouillonDecision(m.deps)({ typeDecision: 'arbitrage', titre: 'x', decideur: 'DSI', portefeuille: 'fantome' })).ok).toBe(true)
    expect(await redigerBrouillonDecision(m.deps)({ typeDecision: 'arbitrage', titre: 'x', decideur: 'DSI', portefeuille: '../x' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('réservé à l\'architecte', async () => {
    const m = monde(['lecteur'])
    expect(await redigerBrouillonDecision(m.deps)({ titre: 'x', decideur: 'DSI' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('extension Architecture (RG-DEC-02)', () => {
  it('inactive : ni ADR ni revue d\'architecture ne se créent, les autres types oui', async () => {
    const m = monde()
    const deps = { ...m.deps, ...PAS_D_EXTENSION }
    expect(await redigerBrouillonDecision(deps)({ typeDecision: 'adr', titre: 'x', decideur: 'DSI' })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect(await planifierRevue(deps)({ date: '2026-12-03', dureeMin: 60 })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect((await redigerBrouillonDecision(deps)({ typeDecision: 'arbitrage', titre: 'x', decideur: 'DSI' })).ok).toBe(true)
    expect((await planifierRevue(deps)({ typeInstance: 'comite_dsi', date: '2026-12-03', dureeMin: 60 })).ok).toBe(true)
  })
  it('inactive : les objets réservés disparaissent des listes, de la recherche et du Flash ; les données restent', async () => {
    const m = monde(['architecte', 'decideur'])
    await m.poser(
      objets.adr({ id: 'ADR-001', statut: 'soumise', titre: 'Choix du SaaS', corps: 'saas' }),
      objets.adr({ id: 'DEC-002', typeDecision: 'arbitrage', statut: 'soumise', titre: 'Arbitrage du portail', corps: 'portail' }),
      objets.revue({ id: 'REV-2026-12' }),
      objets.revue({ id: 'INS-01', typeInstance: 'comite_dsi', organe: null }),
    )
    const deps = { ...m.deps, ...PAS_D_EXTENSION }
    const decisions = await listerObjets(deps)({ type: 'decision' })
    expect(decisions.ok && decisions.valeur.map((l) => l.id)).toEqual(['DEC-002'])
    const instances = await listerObjets(deps)({ type: 'instance' })
    expect(instances.ok && instances.valeur.map((l) => l.id)).toEqual(['INS-01'])
    const trouves = await rechercher(deps)({ texte: 'saas' })
    expect(trouves.ok && trouves.valeur.map((r) => r.id)).toEqual([])
    const f = await flash(deps)()
    expect(f.ok && f.valeur.aArbitrer.map((a) => a.adr)).toEqual(['DEC-002'])
    const attente = await decisionsEnAttente(deps)({ groupe: 'enjeu' })
    expect(attente.ok && attente.valeur.flatMap((g) => g.adrs.map((a) => a.adr))).toEqual(['DEC-002'])
    const refs = await chercherReferences(deps)({ texte: '', types: ['decision', 'instance'] })
    expect(refs.ok && refs.valeur.map((r) => r.id).sort()).toEqual(['DEC-002', 'INS-01'])
    // Active : tout est visible
    const tout = await listerObjets(m.deps)({ type: 'decision' })
    expect(tout.ok && tout.valeur.map((l) => l.id).sort()).toEqual(['ADR-001', 'DEC-002'])
    expect((await m.depot.lister('decision')).map((o) => o.id).sort()).toEqual(['ADR-001', 'DEC-002'])
  })
  it('on ne change pas le type d\'une séance vers un type réservé quand l\'extension est inactive', async () => {
    const m = monde()
    await m.poser(objets.revue({ id: 'INS-01', typeInstance: 'comite_dsi', organe: null }))
    const deps = { ...m.deps, ...PAS_D_EXTENSION }
    expect(await modifierObjet(deps)({ id: 'INS-01' as never, champs: { typeInstance: 'revue_architecture' } })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect((await modifierObjet(m.deps)({ id: 'INS-01' as never, champs: { typeInstance: 'revue_architecture' } })).ok).toBe(true)
  })
})

describe('soumission et agenda de l\'instance', () => {
  const brouillon = (m: ReturnType<typeof monde>, extra: object = {}) =>
    m.poser(objets.adr({ id: 'DEC-001', typeDecision: 'arbitrage', corps: 'Texte', portefeuille: null, options: [{ id: 'O1', titre: 'Option 1', recommandee: false, effet: null }, { id: 'O2', titre: 'Option 2', recommandee: false, effet: null }], compteurOptions: 2, ...extra }))
  const relire = async (m: ReturnType<typeof monde>, id = 'DEC-001') => {
    const l = await m.depot.lire(id as never)
    if (!l.ok || l.valeur.type !== 'decision') throw new Error('absent')
    return l.valeur
  }

  it('inscrit la décision à la prochaine séance planifiée de son instance', async () => {
    const m = monde()
    await m.poser(
      objets.revue({ id: 'INS-02', typeInstance: 'comite_portefeuille', organe: null, date: '2026-12-10' }),
      objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, date: '2026-12-03' }),
      objets.revue({ id: 'REV-2026-12', date: '2026-12-01' }),
    )
    await brouillon(m)
    expect((await soumettreDecision(m.deps)({ id: 'DEC-001' as DecisionId })).ok).toBe(true)
    const d = await relire(m)
    expect(d.statut).toBe('soumise')
    expect(d.liens).toEqual([{ type: 'inscrit_a', cible: 'INS-01', ordre: null, dureeMin: null, issue: null }])
    expect(d.trace).toMatchObject([{ nature: 'transition', de: 'brouillon', vers: 'soumise' }])
  })
  it('sans séance prévue : soumise, non inscrite, rien ne bloque', async () => {
    const m = monde()
    await m.poser(objets.revue({ id: 'REV-2026-12', date: '2026-12-01' }))
    await brouillon(m)
    expect((await soumettreDecision(m.deps)({ id: 'DEC-001' as DecisionId })).ok).toBe(true)
    expect((await relire(m)).liens).toEqual([])
  })
  it('ignore une séance passée, déjà validée, ou d\'une autre instance', async () => {
    const m = monde()
    await m.poser(
      objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, date: '2026-11-01' }),
      objets.revue({ id: 'INS-02', typeInstance: 'comite_portefeuille', organe: null, date: '2026-12-03', statut: 'ordre_du_jour_valide' }),
      objets.revue({ id: 'INS-03', typeInstance: 'comite_dsi', organe: null, date: '2026-12-03' }),
    )
    await brouillon(m)
    await soumettreDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect((await relire(m)).liens).toEqual([])
  })
  it('un comité de portefeuille est celui du portefeuille de la décision', async () => {
    const m = monde()
    await m.poser(
      objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, portefeuille: 'ope', date: '2026-12-02' }),
      objets.revue({ id: 'INS-02', typeInstance: 'comite_portefeuille', organe: null, portefeuille: 'digital', date: '2026-12-09' }),
    )
    await brouillon(m, { portefeuille: 'digital' })
    await soumettreDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect((await relire(m)).liens).toMatchObject([{ type: 'inscrit_a', cible: 'INS-02' }])
  })
  it('une instance explicite l\'emporte sur celle du type de décision', async () => {
    const m = monde()
    await m.poser(objets.revue({ id: 'INS-01', typeInstance: 'comite_dsi', organe: null, date: '2026-12-03' }))
    await brouillon(m, { typeInstance: 'comite_dsi' })
    await soumettreDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect((await relire(m)).liens).toMatchObject([{ type: 'inscrit_a', cible: 'INS-01' }])
  })
  it('refuse une décision sans texte, ou rejetée ; réservé à l\'architecte', async () => {
    const m = monde()
    await brouillon(m, { corps: '  ' })
    expect(await soumettreDecision(m.deps)({ id: 'DEC-001' as DecisionId })).toMatchObject({ ok: false, erreur: { detail: 'decision_sans_texte' } })
    const s = monde()
    await brouillon(s, { statut: 'rejetee' })
    expect(await soumettreDecision(s.deps)({ id: 'DEC-001' as DecisionId })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
    const l = monde(['lecteur'])
    await brouillon(l)
    expect(await soumettreDecision(l.deps)({ id: 'DEC-001' as DecisionId })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('le clic sur le statut « soumise » inscrit comme la commande', async () => {
    const m = monde()
    await m.poser(objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, date: '2026-12-03' }))
    await brouillon(m)
    expect((await changerStatut(m.deps)({ id: 'DEC-001' as never, vers: 'soumise' })).ok).toBe(true)
    expect((await relire(m)).liens).toMatchObject([{ type: 'inscrit_a', cible: 'INS-01' }])
  })
  it('une décision acceptée garde ses champs d\'engagement ; son texte reste modifiable', async () => {
    const m = monde()
    await m.poser(objets.adr({ id: 'DEC-001', typeDecision: 'arbitrage', statut: 'acceptee', corps: 'Texte' }))
    expect(await modifierObjet(m.deps)({ id: 'DEC-001' as never, champs: { decideur: 'Autre' } })).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
    expect((await modifierObjet(m.deps)({ id: 'DEC-001' as never, champs: { titre: 'Titre corrigé' } })).ok).toBe(true)
  })
  it('une issue posée hors séance sur une décision d\'un autre type que l\'ADR change le statut ; le nouveau cycle est complet', async () => {
    const m = monde(['architecte', 'decideur'])
    await m.poser(objets.adr({ id: 'DEC-001', typeDecision: 'arbitrage', statut: 'soumise', corps: 'Texte' }))
    expect((await deciderAdr(m.deps)({ id: 'DEC-001' as DecisionId, issue: 'accepte', motif: 'Retenu' })).ok).toBe(true)
    expect((await relire(m)).statut).toBe('acceptee')
  })
  it('planifier une séance sans type : revue d\'architecture ; le type d\'instance se choisit', async () => {
    const m = monde()
    const a = await planifierRevue(m.deps)({ organe: 'design_authority', date: '2026-12-03', dureeMin: 60 })
    const b = await planifierRevue(m.deps)({ typeInstance: 'comite_portefeuille', portefeuille: 'digital', date: '2026-12-10', dureeMin: 60 })
    expect(a).toMatchObject({ ok: true, valeur: { id: 'INS-01', typeInstance: 'revue_architecture', organe: 'design_authority' } })
    expect(b).toMatchObject({ ok: true, valeur: { id: 'INS-02', typeInstance: 'comite_portefeuille', portefeuille: 'digital', organe: null } })
    expect(await planifierRevue(m.deps)({ date: '2026-12-03', dureeMin: 60, typeInstance: 'inconnue' as never })).toMatchObject({ ok: false })
  })
  it('l\'ID d\'une séance après une REV-AAAA-NN existante est INS-01 (les REV n\'entrent pas dans la séquence)', async () => {
    const m = monde()
    await m.poser(objets.revue({ id: 'REV-2026-12' }))
    expect(await planifierRevue(m.deps)({ date: '2026-12-03', dureeMin: 60 })).toMatchObject({ ok: true, valeur: { id: 'INS-01' } })
  })
})

void ({} as InstanceId)

describe('lecture : agenda des instances et alertes d\'une décision', () => {
  it('l\'agenda regroupe les séances par instance, triées par date, avec la prochaine séance et les décisions inscrites', async () => {
    const m = monde()
    await m.poser(
      objets.revue({ id: 'INS-02', typeInstance: 'comite_portefeuille', organe: null, portefeuille: 'digital', date: '2026-12-10' }),
      objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, portefeuille: 'digital', date: '2026-11-10', statut: 'close' }),
      objets.revue({ id: 'REV-2026-12', date: '2026-12-03' }),
      objets.adr({ id: 'DEC-001', typeDecision: 'arbitrage', statut: 'soumise', corps: 'x', liens: [{ type: 'inscrit_a', cible: 'INS-02', ordre: null, dureeMin: null, issue: null }] }),
    )
    const r = await lireAgenda(m.deps)()
    expect(r.ok && r.valeur.map((a) => [a.typeInstance, a.portefeuille, a.seances.map((s) => s.id), a.prochaine])).toEqual([
      ['comite_portefeuille', 'digital', ['INS-01', 'INS-02'], 'INS-02'],
      ['revue_architecture', null, ['REV-2026-12'], 'REV-2026-12'],
    ])
    expect(r.ok && r.valeur[0]?.seances[1]?.decisions).toBe(1)
    const filtre = await lireAgenda(m.deps)({ typeInstance: 'comite_dsi' })
    expect(filtre).toEqual({ ok: true, valeur: [] })
    expect(await lireAgenda(m.deps)({ typeInstance: 'inconnue' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('échéances : les séances à tenir dans les 30 jours (bornes comprises), avec les décisions inscrites dans l\'ordre du jour', async () => {
    const m = monde()
    const aujourdhui = m.deps.horloge.aujourdhui()
    const dans = (n: number): string => new Date(Date.parse(aujourdhui) + n * 86_400_000).toISOString().slice(0, 10)
    await m.poser(
      objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, portefeuille: 'digital', date: dans(30) }),
      objets.revue({ id: 'INS-02', typeInstance: 'comite_portefeuille', organe: null, portefeuille: 'digital', date: dans(31) }),
      objets.revue({ id: 'INS-03', typeInstance: 'comite_dsi', organe: null, date: dans(-1) }),
      objets.revue({ id: 'INS-04', typeInstance: 'comite_dsi', organe: null, date: dans(5), statut: 'close' }),
      objets.revue({ id: 'REV-2026-12', date: aujourdhui, statut: 'ordre_du_jour_valide' }),
      objets.adr({ id: 'DEC-002', typeDecision: 'arbitrage', statut: 'soumise', titre: 'Second sujet', corps: 'x', liens: [{ type: 'inscrit_a', cible: 'REV-2026-12', ordre: 2, dureeMin: null, issue: null }] }),
      objets.adr({ id: 'DEC-001', typeDecision: 'arbitrage', statut: 'soumise', titre: 'Premier sujet', corps: 'x', liens: [{ type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1, dureeMin: null, issue: null }] }),
    )
    const r = await lireEcheancesInstances(m.deps)()
    expect(r.ok && r.valeur).toMatchObject({ aujourdhui, jusquau: dans(30), horizonJours: 30 })
    expect(r.ok && r.valeur.seances.map((s) => s.id)).toEqual(['REV-2026-12', 'INS-01'])
    expect(r.ok && r.valeur.seances[0]?.decisions.map((d) => d.id)).toEqual(['DEC-001', 'DEC-002'])
    expect(r.ok && r.valeur.seances[1]?.decisions).toEqual([])
    expect(await lireEcheancesInstances(monde(['lecteur']).deps)()).toMatchObject({ ok: true })
  })
  it('échéances : une décision repassée en brouillon (lien inscrit_a conservé) n\'est plus listée sous la séance', async () => {
    const m = monde()
    const lien = { type: 'inscrit_a' as const, cible: 'REV-2026-12', ordre: 1, dureeMin: null, issue: null }
    await m.poser(
      objets.revue({ id: 'REV-2026-12', date: m.deps.horloge.aujourdhui() }),
      objets.adr({ id: 'DEC-001', typeDecision: 'arbitrage', statut: 'brouillon', titre: 'Retiré', corps: 'x', liens: [lien] }),
      objets.adr({ id: 'DEC-002', typeDecision: 'arbitrage', statut: 'soumise', titre: 'Resté', corps: 'x', liens: [{ ...lien, ordre: 2 }] }),
    )
    const r = await lireEcheancesInstances(m.deps)()
    expect(r.ok && r.valeur.seances[0]?.decisions.map((d) => d.id)).toEqual(['DEC-002'])
  })
  it('échéances, extension inactive : la revue d\'architecture n\'y figure pas', async () => {
    const m = monde()
    await m.poser(objets.revue({ id: 'REV-2026-12', date: m.deps.horloge.aujourdhui() }))
    expect(await lireEcheancesInstances({ ...m.deps, ...PAS_D_EXTENSION })()).toMatchObject({ ok: true, valeur: { seances: [] } })
  })
  it('extension inactive : la revue d\'architecture n\'est pas dans l\'agenda', async () => {
    const m = monde()
    await m.poser(objets.revue({ id: 'REV-2026-12', date: '2026-12-03' }))
    expect(await lireAgenda({ ...m.deps, ...PAS_D_EXTENSION })()).toEqual({ ok: true, valeur: [] })
  })
  it('alertes : aucune séance prévue et portefeuille inconnu, jamais bloquantes', async () => {
    const m = monde()
    await m.poser(objets.adr({ id: 'DEC-001', typeDecision: 'arbitrage', statut: 'soumise', corps: 'x', portefeuille: 'fantome' }))
    expect(await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })).toEqual({ ok: true, valeur: { alertes: ['portefeuille_inconnu', 'aucune_seance_prevue'] } })
    expect(await lireAlertesDecision(m.deps)({ id: 'DEC-099' as DecisionId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('lecture : extensions actives', () => {
  it('rend les extensions actives, par défaut architecture ; vide quand aucune n\'est active', async () => {
    const m = monde(['lecteur'])
    expect(await lireExtensions(m.deps)()).toEqual({ ok: true, valeur: { actives: ['architecture'] } })
    expect(await lireExtensions({ ...m.deps, extensions: [] })()).toEqual({ ok: true, valeur: { actives: [] } })
  })
})
