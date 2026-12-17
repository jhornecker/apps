import type { DecisionId, IniId, InstanceId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  cloreRevue, creerInitiative, deciderAdr, inscrireAdrARevue, planifierRevue, soumettreDecision, proposerOrdreDuJour,
  redigerBrouillonDecision, remplacerAdr, validerOrdreDuJour,
} from '../src/index.ts'
import { ajouterCommentaire, IdentiteMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const ADR = 'ADR-001' as DecisionId
const REV = 'REV-2026-12' as InstanceId

describe('PlanifierRevue : heure', () => {
  it('garde l\'heure de début quand elle est donnée, sinon nulle', async () => {
    const m = monde()
    const a = await planifierRevue(m.deps)({ organe: 'design_authority', date: '2026-12-03', dureeMin: 90, heure: '14:30' })
    const b = await planifierRevue(m.deps)({ organe: 'design_authority', date: '2026-12-10', dureeMin: 90 })
    expect(a.ok && a.valeur.heure).toBe('14:30')
    expect(b.ok && b.valeur.heure).toBeNull()
  })
})

describe('RedigerBrouillonDecision', () => {
  it('crée un brouillon lié à l\'initiative (bloquant, requis avant) et aux règles', async () => {
    const m = monde()
    await m.poser(objets.initiative(), objets.regle())
    const r = await redigerBrouillonDecision(m.deps)({
      titre: 'Choix du SaaS', decideur: 'DSI', corps: '## Contexte',
      initiative: { id: INI, bloquant: true, requisAvant: REV },
      regles: [{ regle: 'REG-SAAS-02' as never, action: 'modifie' }],
    })
    expect(r.ok && r.valeur).toMatchObject({
      id: 'DEC-001', typeDecision: 'adr', statut: 'brouillon', creePar: 'a.durand',
      liens: [{ type: 'decide_pour', cible: INI, bloquant: true, requisAvant: REV }, { type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }],
    })
  })
  it('refuse une initiative inconnue et une date de requis avant invalide', async () => {
    const m = monde()
    expect(await redigerBrouillonDecision(m.deps)({ titre: 'x', decideur: 'DSI', initiative: { id: INI, bloquant: false } })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await m.poser(objets.initiative())
    expect(await redigerBrouillonDecision(m.deps)({ titre: 'x', decideur: 'DSI', initiative: { id: INI, bloquant: false, requisAvant: '2026-02-30' } })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('crée un ADR transverse sans initiative', async () => {
    const m = monde()
    const r = await redigerBrouillonDecision(m.deps)({ titre: 'Transverse', decideur: 'DSI' })
    expect(r.ok && r.valeur.liens).toEqual([])
  })
})

describe('SoumettreDecision', () => {
  it('passe brouillon → proposé si le texte existe', async () => {
    const m = monde()
    await m.poser(objets.adr({ options: [{ id: 'O1', titre: 'Option 1', recommandee: false, effet: null }, { id: 'O2', titre: 'Option 2', recommandee: false, effet: null }], compteurOptions: 2, corps: '## Contexte' }))
    const r = await soumettreDecision(m.deps)({ id: ADR })
    expect(r.ok && r.valeur.statut).toBe('soumise')
    expect(await soumettreDecision(m.deps)({ id: ADR })).toMatchObject({ ok: true }) // déjà proposé : transition identique tolérée
  })
  it('refuse un ADR sans texte et un ADR refusé', async () => {
    const m = monde()
    await m.poser(objets.adr())
    expect(await soumettreDecision(m.deps)({ id: ADR })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'corps' } })
    await m.poser(objets.adr({ statut: 'rejetee', corps: 'x' }))
    expect(await soumettreDecision(m.deps)({ id: ADR })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
  })
})

describe('PlanifierRevue', () => {
  it('numérote INS-NN dans l\'ordre de planification (les REV-AAAA-NN existants gardent leur ID)', async () => {
    const m = monde()
    const a = await planifierRevue(m.deps)({ organe: 'design_authority', date: '2026-12-03', dureeMin: 90 })
    const b = await planifierRevue(m.deps)({ organe: 'comite_architecture', date: '2026-12-17', dureeMin: 60, membres: ['a.durand'] })
    const c = await planifierRevue(m.deps)({ organe: 'design_authority', date: '2027-01-14', dureeMin: 60 })
    expect([a, b, c].map((r) => r.ok && r.valeur.id)).toEqual(['INS-01', 'INS-02', 'INS-03'])
    expect(a.ok && a.valeur).toMatchObject({ statut: 'planifiee', creePar: 'a.durand' })
  })
  it('refuse une durée nulle et une date impossible', async () => {
    const m = monde()
    expect(await planifierRevue(m.deps)({ organe: 'design_authority', date: '2026-12-03', dureeMin: 0 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await planifierRevue(m.deps)({ organe: 'design_authority', date: '2026-02-30', dureeMin: 30 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('des planifications simultanées obtiennent des numéros distincts', async () => {
    const m = monde()
    const rs = await Promise.all(Array.from({ length: 5 }, () => planifierRevue(m.deps)({ organe: 'revue_technique', date: '2026-12-03', dureeMin: 30 })))
    expect(new Set(rs.map((r) => r.ok && r.valeur.id)).size).toBe(5)
  })
})

describe('InscrireAdrARevue', () => {
  it('inscrit un ADR proposé à une revue planifiée avec ordre et durée, sans doublon', async () => {
    const m = monde()
    await m.poser(objets.adr({ statut: 'soumise' }), objets.revue())
    await inscrireAdrARevue(m.deps)({ id: ADR, revue: REV, ordre: 2 })
    const r = await inscrireAdrARevue(m.deps)({ id: ADR, revue: REV, ordre: 1, dureeMin: 20 })
    expect(r.ok && r.valeur.liens).toEqual([{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 20, issue: null }])
  })
  it('refuse un ADR brouillon et une revue déjà validée', async () => {
    const m = monde()
    await m.poser(objets.adr(), objets.revue())
    expect(await inscrireAdrARevue(m.deps)({ id: ADR, revue: REV })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'brouillon' } })
    await m.poser(objets.adr({ statut: 'soumise' }), objets.revue({ statut: 'ordre_du_jour_valide' }))
    expect(await inscrireAdrARevue(m.deps)({ id: ADR, revue: REV })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

const seance = async (m: ReturnType<typeof monde>, adr: object = {}) => {
  await m.poser(objets.initiative({ statut: 'en_arbitrage' }), objets.regle(), objets.adr({ statut: 'soumise', corps: 'x', liens: [{ type: 'decide_pour', cible: INI, bloquant: true }], ...adr }), objets.revue())
  // La mise en séance est le travail de l'architecte, quel que soit l'utilisateur du test.
  const architecte = { ...m.deps, identite: IdentiteMemoire.avecRoles('a.durand', 'architecte') }
  await inscrireAdrARevue(architecte)({ id: ADR, revue: REV, ordre: 1 })
  await validerOrdreDuJour(architecte)({ revue: REV, sujets: [{ id: ADR, ordre: 1 }] })
}

const regleDe = async (m: ReturnType<typeof monde>) => {
  const r = await m.depot.lire('REG-SAAS-02' as never)
  return r.ok ? r.valeur : undefined
}

describe('DeciderAdr', () => {
  it('accepte : statut, date, issue sur le lien ; débloque l\'initiative', async () => {
    const m = monde(['decideur'], 'd.dsi')
    await seance(m)
    const r = await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'acceptee', dateDecision: '2026-11-29', modifiePar: 'd.dsi' })
    expect(r.ok && r.valeur.liens.find((l) => l.type === 'inscrit_a')).toMatchObject({ issue: 'accepte' })
  })
  it('une décision d\'arbitrage acceptée n\'écrit rien hors d\'elle-même (plus d\'effet d\'élection, UX-E12-L3)', async () => {
    const m = monde(['decideur'], 'd.dsi')
    await seance(m, { typeDecision: 'arbitrage' })
    const avant = { ini: await m.depot.lire(INI), regle: await m.depot.lire('REG-SAAS-02' as never), revue: await m.depot.lire(REV) }
    const r = await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })
    expect(r.ok && r.valeur).toMatchObject({ typeDecision: 'arbitrage', statut: 'acceptee' })
    expect(await m.depot.lire(INI)).toEqual(avant.ini)
    expect(await m.depot.lire('REG-SAAS-02' as never)).toEqual(avant.regle)
    expect(await m.depot.lire(REV)).toEqual(avant.revue)
  })
  it('refuse : statut refusé', async () => {
    const m = monde(['decideur'])
    await seance(m)
    const r = await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'refuse' })
    expect(r.ok && r.valeur.statut).toBe('rejetee')
  })
  it.each(['reporte', 'complement_demande'] as const)('%s : l\'ADR reste proposé, l\'issue est tracée', async (issue) => {
    const m = monde(['decideur'])
    await seance(m)
    const r = await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', taches: [{ libelle: 'Compléter l\'étude', responsable: 'm.martin', echeance: '2027-01-15' }], issue })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'soumise', dateDecision: null })
    expect(r.ok && r.valeur.liens.find((l) => l.type === 'inscrit_a')).toMatchObject({ issue })
  })
  it('refuse de décider deux fois, hors ordre du jour validé, ou un ADR non inscrit', async () => {
    const m = monde(['decideur'])
    await m.poser(objets.adr({ statut: 'soumise' }), objets.revue())
    expect(await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    await m.poser(objets.revue({ statut: 'ordre_du_jour_valide' }))
    expect(await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const m2 = monde(['decideur'])
    await seance(m2)
    await deciderAdr(m2.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', taches: [{ libelle: 'Compléter l\'étude', responsable: 'm.martin', echeance: '2027-01-15' }], issue: 'reporte' })
    expect(await deciderAdr(m2.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('un ADR accepté qui modifie une règle en crée une nouvelle version, origine adr', async () => {
    const m = monde(['decideur'])
    await seance(m, { liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }] })
    await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })
    const regle = await m.depot.lire('REG-SAAS-02' as never)
    expect(regle.ok && regle.valeur).toMatchObject({ version: 2, origine: 'adr' })
    expect(await m.depot.versions('REG-SAAS-02' as never)).toHaveLength(1)
  })
  it('création : une règle brouillon devient active ; refus : pas de nouvelle version', async () => {
    const m = monde(['decideur'])
    await m.poser(objets.regle({ statut: 'brouillon' }))
    await seance(m, { liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'cree' }] })
    await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })
    expect(await regleDe(m)).toMatchObject({ statut: 'active', version: 2 })

    const r = monde(['decideur'])
    await seance(r, { liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }] })
    await deciderAdr(r.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'refuse' })
    expect(await regleDe(r)).toMatchObject({ version: 1 })
  })
})

describe('RemplacerAdr', () => {
  it('remplace un ADR accepté par un autre ADR accepté', async () => {
    const m = monde()
    await m.poser(objets.adr({ statut: 'acceptee' }), objets.adr({ id: 'ADR-002', statut: 'acceptee' }))
    const r = await remplacerAdr(m.deps)({ id: ADR, remplacePar: 'ADR-002' as DecisionId })
    expect(r.ok && r.valeur.statut).toBe('remplacee')
    const nouveau = await m.depot.lire('ADR-002' as never)
    expect(nouveau.ok && nouveau.valeur.liens).toEqual([{ type: 'remplace', cible: ADR }])
  })
  it('refuse un remplaçant non accepté, soi-même, et un ADR non accepté', async () => {
    const m = monde()
    await m.poser(objets.adr({ statut: 'acceptee' }), objets.adr({ id: 'ADR-002', statut: 'soumise' }))
    expect(await remplacerAdr(m.deps)({ id: ADR, remplacePar: 'ADR-002' as DecisionId })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await remplacerAdr(m.deps)({ id: ADR, remplacePar: ADR })).toMatchObject({ ok: false, erreur: { code: 'lien_vers_soi_meme' } })
    await m.poser(objets.adr({ id: 'ADR-003', statut: 'brouillon' }), objets.adr({ id: 'ADR-004', statut: 'acceptee' }))
    expect(await remplacerAdr(m.deps)({ id: 'ADR-003' as DecisionId, remplacePar: 'ADR-004' as DecisionId })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('ProposerOrdreDuJour', () => {
  it('propose ADR requis avant (même brouillon), ADR proposés anciens d\'abord, écarts acceptés à revoir, NC majeures', async () => {
    const m = monde()
    await m.poser(
      objets.initiative(), objets.regle(), objets.revue(),
      objets.adr({ id: 'ADR-001', statut: 'brouillon', liens: [{ type: 'decide_pour', cible: INI, bloquant: true, requisAvant: REV }] }),
      objets.adr({ id: 'ADR-002', statut: 'soumise', modifieLe: '2026-10-01' }),
      objets.adr({ id: 'ADR-003', statut: 'soumise', modifieLe: '2026-11-20' }),
      objets.adr({ id: 'ADR-004', statut: 'acceptee', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2026-12-01' }] }),
      objets.adr({ id: 'ADR-005', statut: 'acceptee', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-01' }] }),
      objets.nc({ gravite: 'majeure' }),
      objets.nc({ id: 'NC-002', gravite: 'mineure' }),
    )
    const r = await proposerOrdreDuJour(m.deps)({ revue: REV })
    expect(r.ok).toBe(true)
    const sujets = r.ok ? r.valeur.sujets : []
    expect(sujets.map((s) => [s.id, s.raisons])).toEqual([
      ['ADR-002', ['propose_ancien']],
      ['ADR-003', ['propose_ancien']],
      ['ADR-001', ['requis_avant']],
      ['ADR-004', ['ecart_a_revoir']],
      ['INI-001', ['nc_majeure']],
    ])
    expect(sujets.find((s) => s.id === 'INI-001')?.references).toEqual(['NC-001'])
    expect(sujets.find((s) => s.id === 'ADR-002')?.attenteJours).toBe(59)
  })
  it('signale un ADR reporté deux fois', async () => {
    const m = monde()
    await m.poser(objets.revue(), objets.adr({
      statut: 'soumise',
      liens: [{ type: 'inscrit_a', cible: 'REV-2026-10', issue: 'reporte' }, { type: 'inscrit_a', cible: 'REV-2026-11', issue: 'reporte' }],
    }), objets.revue({ id: 'REV-2026-10', statut: 'close' }), objets.revue({ id: 'REV-2026-11', statut: 'close' }))
    const r = await proposerOrdreDuJour(m.deps)({ revue: REV })
    expect(r.ok && r.valeur.sujets[0]).toMatchObject({ id: ADR, reports: 2, signale: true })
  })
  it('ne propose rien d\'écrit et refuse une revue déjà validée', async () => {
    const m = monde()
    await m.poser(objets.revue({ statut: 'ordre_du_jour_valide' }))
    expect(await proposerOrdreDuJour(m.deps)({ revue: REV })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('ValiderOrdreDuJour', () => {
  it('inscrit les ADR retenus, désinscrit les écartés, lie les initiatives, signale les ADR requis non prêts', async () => {
    const m = monde()
    await m.poser(
      objets.initiative(), objets.revue(),
      objets.adr({ id: 'ADR-001', statut: 'soumise', corps: 'x' }),
      objets.adr({ id: 'ADR-002', statut: 'soumise', corps: 'x' }),
      objets.adr({ id: 'ADR-003', statut: 'brouillon', liens: [{ type: 'decide_pour', cible: INI, bloquant: false, requisAvant: REV }] }),
    )
    await inscrireAdrARevue(m.deps)({ id: 'ADR-002' as DecisionId, revue: REV })
    const r = await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: 'ADR-001' as DecisionId, ordre: 1, dureeMin: 15 }, { id: INI, ordre: 2 }] })
    expect(r.ok && r.valeur.revue).toMatchObject({ statut: 'ordre_du_jour_valide', ordreDuJourValideLe: '2026-11-29', liens: [{ type: 'traite', cible: INI, sujet: 'information' }] })
    expect(r.ok && r.valeur.adrNonPrets).toEqual(['ADR-003'])
    const a1 = await m.depot.lire('ADR-001' as never)
    const a2 = await m.depot.lire('ADR-002' as never)
    expect(a1.ok && a1.valeur.liens).toEqual([{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 15, issue: null }])
    expect(a2.ok && a2.valeur.liens).toEqual([])
  })
  it('refuse un sujet inconnu, en double, d\'un autre type, un ADR refusé, une revue déjà validée', async () => {
    const m = monde()
    await m.poser(objets.revue(), objets.adr({ statut: 'rejetee' }), objets.regle())
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: 'ADR-099' as DecisionId, ordre: 1 }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: ADR, ordre: 1 }, { id: ADR, ordre: 2 }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: 'REG-SAAS-02' as never, ordre: 1 }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: ADR, ordre: 1 }] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    await m.poser(objets.revue({ statut: 'ordre_du_jour_valide' }))
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('CloreRevue', () => {
  const action = { libelle: 'Chiffrer le build', responsable: 'p.martin', echeance: '2026-12-20', statut: 'a_faire', release: null } as const

  it('clôt après décision de chaque ADR : actions, compte rendu, statut close', async () => {
    const m = monde(['architecte', 'decideur'])
    await seance(m)
    await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })
    const r = await cloreRevue(m.deps)({ revue: REV, actions: [action], compteRendu: '## Décisions' })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'close', actions: [action], corps: '## Décisions' })
  })
  it('refuse tant qu\'un ADR inscrit n\'a pas d\'issue, et une action sans échéance', async () => {
    const m = monde(['architecte', 'decideur'])
    await seance(m)
    expect(await cloreRevue(m.deps)({ revue: REV, actions: [] })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'adr.ADR-001', detail: 'adr_sans_issue' } })
    await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', taches: [{ libelle: 'Compléter l\'étude', responsable: 'm.martin', echeance: '2027-01-15' }], issue: 'reporte' })
    expect(await cloreRevue(m.deps)({ revue: REV, actions: [{ ...action, echeance: '' }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect((await cloreRevue(m.deps)({ revue: REV, actions: [] })).ok).toBe(true)
  })
  it('refuse une revue seulement planifiée ou déjà close', async () => {
    const m = monde()
    await m.poser(objets.revue())
    expect(await cloreRevue(m.deps)({ revue: REV, actions: [] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    await m.poser(objets.revue({ statut: 'close' }))
    expect(await cloreRevue(m.deps)({ revue: REV, actions: [] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('parcours complet', () => {
  it('initiative bloquée par un ADR : décision en revue, puis passage en décidée', async () => {
    const m = monde(['architecte', 'decideur'])
    const ini = await creerInitiative(m.deps)({ titre: 'Portail', categorie: 'evolution' })
    expect(ini.ok).toBe(true)
    const { changerEtapeInitiative } = await import('../src/index.ts')
    for (const vers of ['en_qualification', 'en_instruction', 'en_arbitrage'] as const) await changerEtapeInitiative(m.deps)({ id: INI, vers })
    const adr = await redigerBrouillonDecision(m.deps)({ titre: 'SaaS', decideur: 'DSI', corps: 'Contexte', initiative: { id: INI, bloquant: true, requisAvant: 'fin_instruction' } })
    expect(adr.ok).toBe(true)
    const ADR = adr.ok ? adr.valeur.id : ('' as DecisionId)
    await (await import('../src/commandes/revues-options.ts')).definirOptionsDecision(m.deps as never)({ decision: ADR, options: [{ titre: 'Option 1' }, { titre: 'Option 2' }] })
    await soumettreDecision(m.deps)({ id: ADR })
    const revue = await planifierRevue(m.deps)({ organe: 'design_authority', date: '2026-12-03', dureeMin: 60 })
    const rev = revue.ok ? revue.valeur.id : ('' as InstanceId)
    await validerOrdreDuJour(m.deps)({ revue: rev, sujets: [{ id: ADR, ordre: 1 }] })
    expect(await changerEtapeInitiative(m.deps)({ id: INI, vers: 'decidee' })).toMatchObject({ ok: false, erreur: { code: 'adr_bloquant_non_tranche' } })
    await deciderAdr(m.deps)({ id: ADR, revue: rev, motif: 'Décision en séance', issue: 'accepte' })
    await cloreRevue(m.deps)({ revue: rev, actions: [] })
    expect(await changerEtapeInitiative(m.deps)({ id: INI, vers: 'decidee' })).toMatchObject({ ok: true })
  })
})

describe('DeciderAdr : audit', () => {
  it('ne laisse rien d\'écrit si une règle visée est retirée ou introuvable', async () => {
    const m = monde(['decideur'])
    await seance(m, { liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }] })
    await m.poser(objets.regle({ statut: 'retiree' }))
    expect(await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const adr = await m.depot.lire(ADR)
    expect(adr.ok && adr.valeur).toMatchObject({ statut: 'soumise', dateDecision: null })
    expect(adr.ok && adr.valeur.liens.find((l) => l.type === 'inscrit_a')).toMatchObject({ issue: null })
    // L'ADR n'est pas écrit non plus quand une règle est introuvable.
    const m2 = monde(['decideur'])
    await m2.poser(objets.adr({ statut: 'soumise', liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }, { type: 'inscrit_a', cible: REV, issue: null }] }), objets.revue({ statut: 'ordre_du_jour_valide' }))
    expect(await deciderAdr(m2.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await m2.depot.versions(ADR)).toHaveLength(0)
  })

  it('refuse toute issue sur un ADR qui n\'est plus décidable (refusé, remplacé)', async () => {
    for (const statut of ['rejetee', 'remplacee', 'depreciee', 'brouillon', 'acceptee'] as const) {
      const m = monde(['decideur'])
      await m.poser(objets.adr({ statut, liens: [{ type: 'inscrit_a', cible: REV, issue: null }] }), objets.revue({ statut: 'ordre_du_jour_valide' }))
      expect(await deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', taches: [{ libelle: 'Compléter l\'étude', responsable: 'm.martin', echeance: '2027-01-15' }], issue: 'reporte' }), statut).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    }
  })

  it('un écart accepté exige une nouvelle date de revue pour être maintenu', async () => {
    const maintenue = monde(['decideur'])
    await maintenue.poser(objets.nc())
    await maintenue.poser(objets.adr({
      id: 'ADR-005', statut: 'acceptee', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2026-12-01' }, { type: 'inscrit_a', cible: REV, issue: null }],
    }), objets.revue({ statut: 'ordre_du_jour_valide' }))
    const id = 'ADR-005' as DecisionId
    expect(await deciderAdr(maintenue.deps)({ id, revue: REV, motif: 'Décision en séance', issue: 'accepte' })).toMatchObject({ ok: false, erreur: { detail: 'date_revue_requise' } })
    expect(await deciderAdr(maintenue.deps)({ id, revue: REV, motif: 'Décision en séance', issue: 'accepte', dateRevue: '2026-12-03' })).toMatchObject({ ok: false, erreur: { detail: 'date_revue_passee' } })
    const r = await deciderAdr(maintenue.deps)({ id, revue: REV, motif: 'Décision en séance', issue: 'accepte', dateRevue: '2027-06-30' })
    expect(r.ok && r.valeur.liens.find((l) => l.type === 'accepte')).toMatchObject({ dateRevue: '2027-06-30' })
    expect(r.ok && r.valeur.statut).toBe('acceptee')
  })

  it('deux décisions simultanées : une seule aboutit', async () => {
    const m = monde(['decideur'])
    await seance(m)
    const [a, b] = await Promise.all([deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'accepte' }), deciderAdr(m.deps)({ id: ADR, revue: REV, motif: 'Décision en séance', issue: 'refuse' })])
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1)
  })
})

describe('Revues : audit', () => {
  it('l\'ancienneté d\'un ADR proposé ne repart pas à zéro après un commentaire ; les ADR reportés deux fois passent devant', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.revue(), objets.revue({ id: 'REV-2026-10', statut: 'close' }), objets.revue({ id: 'REV-2026-11', statut: 'close' }))
    await m.poser(objets.adr({ id: 'ADR-001', statut: 'brouillon', options: [{ id: 'O1', titre: 'Option 1', recommandee: false, effet: null }, { id: 'O2', titre: 'Option 2', recommandee: false, effet: null }], compteurOptions: 2, corps: 'x' }))
    await soumettreDecision(m.deps)({ id: ADR })
    m.horloge.avancer(10 * 86_400)
    await ajouterCommentaire(m.deps)({ id: ADR, texte: 'remarque' })
    await m.poser(objets.adr({
      id: 'ADR-002', statut: 'soumise', modifieLe: '2026-11-28',
      liens: [{ type: 'inscrit_a', cible: 'REV-2026-10', issue: 'reporte' }, { type: 'inscrit_a', cible: 'REV-2026-11', issue: 'reporte' }],
    }))
    const r = await proposerOrdreDuJour(m.deps)({ revue: REV })
    const sujets = r.ok ? r.valeur.sujets : []
    expect(sujets.map((s) => s.id)).toEqual(['ADR-002', 'ADR-001'])
    expect(sujets[1]?.attenteJours).toBe(10)
  })

  it('remonte les ADR requis avant une date échue, une revue passée ou la fin d\'instruction', async () => {
    const m = monde()
    const lien = (requisAvant: string, cible = INI) => [{ type: 'decide_pour', cible, bloquant: false, requisAvant }]
    await m.poser(
      objets.initiative({ statut: 'en_instruction' }), objets.revue({ date: '2026-12-03' }), objets.revue({ id: 'REV-2026-01', date: '2026-10-01', statut: 'close' }),
      objets.adr({ id: 'ADR-001', statut: 'brouillon', liens: lien('2026-12-01') }),
      objets.adr({ id: 'ADR-002', statut: 'brouillon', liens: lien('REV-2026-01') }),
      objets.adr({ id: 'ADR-003', statut: 'brouillon', liens: lien('fin_instruction') }),
      objets.adr({ id: 'ADR-004', statut: 'brouillon', liens: lien('2027-01-01') }),
      objets.adr({ id: 'ADR-005', statut: 'brouillon', liens: lien('REV-2027-03') }),
    )
    const r = await proposerOrdreDuJour(m.deps)({ revue: REV })
    expect((r.ok ? r.valeur.sujets : []).map((s) => s.id)).toEqual(['ADR-001', 'ADR-002', 'ADR-003'])
  })

  it('ne remonte pas une NC acceptée, une initiative terminée ni un écart dont la NC est levée', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ id: 'INI-001' }), objets.initiative({ id: 'INI-002', statut: 'abandonnee' }), objets.regle(), objets.revue(),
      objets.nc({ id: 'NC-001', statut: 'acceptee', gravite: 'majeure' }),
      objets.nc({ id: 'NC-002', gravite: 'majeure', liens: [{ type: 'viole', cible: 'REG-SAAS-02' }, { type: 'concerne', cible: 'INI-002' }] }),
      objets.nc({ id: 'NC-003', statut: 'levee', gravite: 'mineure' }),
      objets.adr({ statut: 'acceptee', liens: [{ type: 'accepte', cible: 'NC-003', dateRevue: '2026-11-01' }] }),
    )
    const r = await proposerOrdreDuJour(m.deps)({ revue: REV })
    expect(r.ok && r.valeur.sujets).toEqual([])
  })

  it('validerOrdreDuJour : ordre en double, initiative terminée, ADR non décidable ; aucune écriture partielle', async () => {
    const m = monde()
    await m.poser(
      objets.revue(), objets.initiative({ statut: 'cloturee' }), objets.adr({ id: 'ADR-001', statut: 'soumise', corps: 'x' }),
      objets.adr({ id: 'ADR-002', statut: 'soumise', liens: [{ type: 'decide_pour', cible: 'INI-077', bloquant: false }] }),
      objets.adr({ id: 'ADR-003', statut: 'acceptee' }),
    )
    const a = 'ADR-001' as DecisionId
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: a, ordre: 1 }, { id: 'ADR-002' as DecisionId, ordre: 1 }] })).toMatchObject({ ok: false, erreur: { detail: 'ordre_en_double' } })
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: INI, ordre: 1 }] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: 'ADR-003' as DecisionId, ordre: 1 }] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    // ADR-002 porte un lien cassé : sa préparation échoue avant que ADR-001 ne soit inscrit.
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: a, ordre: 1 }, { id: 'ADR-002' as DecisionId, ordre: 2 }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const lu = await m.depot.lire(a)
    expect(lu.ok && lu.valeur.liens).toEqual([])
    const revue = await m.depot.lire(REV)
    expect(revue.ok && revue.valeur.statut).toBe('planifiee')
  })

  it('cloreRevue : un ADR refusé depuis son inscription n\'exige plus d\'issue', async () => {
    const m = monde()
    await m.poser(objets.revue({ statut: 'ordre_du_jour_valide' }), objets.adr({ statut: 'rejetee', liens: [{ type: 'inscrit_a', cible: REV, issue: null }] }))
    expect((await cloreRevue(m.deps)({ revue: REV, actions: [] })).ok).toBe(true)
  })

  it('remplacerAdr : refuse un ancien déjà remplacé ; inscrireAdrARevue : refuse une revue inconnue', async () => {
    const m = monde()
    await m.poser(objets.adr({ statut: 'remplacee' }), objets.adr({ id: 'ADR-002', statut: 'acceptee' }), objets.adr({ id: 'ADR-003', statut: 'soumise' }))
    expect(await remplacerAdr(m.deps)({ id: ADR, remplacePar: 'ADR-002' as DecisionId })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await inscrireAdrARevue(m.deps)({ id: 'ADR-003' as DecisionId, revue: 'REV-2026-99' as InstanceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('titre d’une séance créée sans titre', () => {
  it('reprend le libellé du type d’instance, jamais son code', async () => {
    const m = monde()
    const r = await planifierRevue(m.deps)({ typeInstance: 'comite_investissement', date: '2027-01-14', dureeMin: 60 })
    expect(r.ok && r.valeur.titre).toBe("Comité d'investissement du 14/01/2027")
    const da = await planifierRevue(m.deps)({ organe: 'design_authority', date: '2027-01-14', dureeMin: 60 })
    expect(da.ok && da.valeur.titre).toBe('Design Authority du 14/01/2027')
  })
})
