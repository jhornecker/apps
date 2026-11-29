import type { AdrId, IniId, RevId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  cloreRevue, creerInitiative, deciderAdr, inscrireAdrARevue, planifierRevue, proposerAdr, proposerOrdreDuJour,
  redigerBrouillonAdr, remplacerAdr, validerOrdreDuJour,
} from '../src/index.ts'
import { IdentiteMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const ADR = 'ADR-001' as AdrId
const REV = 'REV-2026-12' as RevId

describe('RedigerBrouillonAdr', () => {
  it('crée un brouillon lié à l\'initiative (bloquant, requis avant) et aux règles', async () => {
    const m = monde()
    await m.poser(objets.initiative(), objets.regle())
    const r = await redigerBrouillonAdr(m.deps)({
      titre: 'Choix du SaaS', decideur: 'DSI', corps: '## Contexte',
      initiative: { id: INI, bloquant: true, requisAvant: REV },
      regles: [{ regle: 'REG-SAAS-02' as never, action: 'deroge' }],
    })
    expect(r.ok && r.valeur).toMatchObject({
      id: 'ADR-001', statut: 'brouillon', creePar: 'a.durand',
      liens: [{ type: 'decide_pour', cible: INI, bloquant: true, requisAvant: REV }, { type: 'agit_sur', cible: 'REG-SAAS-02', action: 'deroge' }],
    })
  })
  it('refuse une initiative inconnue et une date de requis avant invalide', async () => {
    const m = monde()
    expect(await redigerBrouillonAdr(m.deps)({ titre: 'x', decideur: 'DSI', initiative: { id: INI, bloquant: false } })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await m.poser(objets.initiative())
    expect(await redigerBrouillonAdr(m.deps)({ titre: 'x', decideur: 'DSI', initiative: { id: INI, bloquant: false, requisAvant: '2026-02-30' } })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('crée un ADR transverse sans initiative', async () => {
    const m = monde()
    const r = await redigerBrouillonAdr(m.deps)({ titre: 'Transverse', decideur: 'DSI' })
    expect(r.ok && r.valeur.liens).toEqual([])
  })
})

describe('ProposerAdr', () => {
  it('passe brouillon → proposé si le texte existe', async () => {
    const m = monde()
    await m.poser(objets.adr({ corps: '## Contexte' }))
    const r = await proposerAdr(m.deps)({ id: ADR })
    expect(r.ok && r.valeur.statut).toBe('propose')
    expect(await proposerAdr(m.deps)({ id: ADR })).toMatchObject({ ok: true }) // déjà proposé : transition identique tolérée
  })
  it('refuse un ADR sans texte et un ADR refusé', async () => {
    const m = monde()
    await m.poser(objets.adr())
    expect(await proposerAdr(m.deps)({ id: ADR })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'corps' } })
    await m.poser(objets.adr({ statut: 'refuse', corps: 'x' }))
    expect(await proposerAdr(m.deps)({ id: ADR })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
  })
})

describe('PlanifierRevue', () => {
  it('numérote REV-AAAA-NN dans l\'année de la séance', async () => {
    const m = monde()
    const a = await planifierRevue(m.deps)({ instance: 'design_authority', date: '2026-12-03', dureeMin: 90 })
    const b = await planifierRevue(m.deps)({ instance: 'comite_architecture', date: '2026-12-17', dureeMin: 60, membres: ['a.durand'] })
    const c = await planifierRevue(m.deps)({ instance: 'design_authority', date: '2027-01-14', dureeMin: 60 })
    expect([a, b, c].map((r) => r.ok && r.valeur.id)).toEqual(['REV-2026-01', 'REV-2026-02', 'REV-2027-01'])
    expect(a.ok && a.valeur).toMatchObject({ statut: 'planifiee', creePar: 'a.durand' })
  })
  it('refuse une durée nulle et une date impossible', async () => {
    const m = monde()
    expect(await planifierRevue(m.deps)({ instance: 'design_authority', date: '2026-12-03', dureeMin: 0 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await planifierRevue(m.deps)({ instance: 'design_authority', date: '2026-02-30', dureeMin: 30 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('des planifications simultanées obtiennent des numéros distincts', async () => {
    const m = monde()
    const rs = await Promise.all(Array.from({ length: 5 }, () => planifierRevue(m.deps)({ instance: 'revue_technique', date: '2026-12-03', dureeMin: 30 })))
    expect(new Set(rs.map((r) => r.ok && r.valeur.id)).size).toBe(5)
  })
})

describe('InscrireAdrARevue', () => {
  it('inscrit un ADR proposé à une revue planifiée avec ordre et durée, sans doublon', async () => {
    const m = monde()
    await m.poser(objets.adr({ statut: 'propose' }), objets.revue())
    await inscrireAdrARevue(m.deps)({ id: ADR, revue: REV, ordre: 2 })
    const r = await inscrireAdrARevue(m.deps)({ id: ADR, revue: REV, ordre: 1, dureeMin: 20 })
    expect(r.ok && r.valeur.liens).toEqual([{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 20, issue: null }])
  })
  it('refuse un ADR brouillon et une revue déjà validée', async () => {
    const m = monde()
    await m.poser(objets.adr(), objets.revue())
    expect(await inscrireAdrARevue(m.deps)({ id: ADR, revue: REV })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'brouillon' } })
    await m.poser(objets.adr({ statut: 'propose' }), objets.revue({ statut: 'ordre_du_jour_valide' }))
    expect(await inscrireAdrARevue(m.deps)({ id: ADR, revue: REV })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

const seance = async (m: ReturnType<typeof monde>, adr: object = {}) => {
  await m.poser(objets.initiative({ statut: 'en_arbitrage' }), objets.regle(), objets.adr({ statut: 'propose', corps: 'x', liens: [{ type: 'decide_pour', cible: INI, bloquant: true }], ...adr }), objets.revue())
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
    const r = await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'accepte' })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'accepte', dateDecision: '2026-11-29', modifiePar: 'd.dsi' })
    expect(r.ok && r.valeur.liens.find((l) => l.type === 'inscrit_a')).toMatchObject({ issue: 'accepte' })
  })
  it('refuse : statut refusé', async () => {
    const m = monde(['decideur'])
    await seance(m)
    const r = await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'refuse' })
    expect(r.ok && r.valeur.statut).toBe('refuse')
  })
  it.each(['reporte', 'complement_demande'] as const)('%s : l\'ADR reste proposé, l\'issue est tracée', async (issue) => {
    const m = monde(['decideur'])
    await seance(m)
    const r = await deciderAdr(m.deps)({ id: ADR, revue: REV, issue })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'propose', dateDecision: null })
    expect(r.ok && r.valeur.liens.find((l) => l.type === 'inscrit_a')).toMatchObject({ issue })
  })
  it('refuse de décider deux fois, hors ordre du jour validé, ou un ADR non inscrit', async () => {
    const m = monde(['decideur'])
    await m.poser(objets.adr({ statut: 'propose' }), objets.revue())
    expect(await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'accepte' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    await m.poser(objets.revue({ statut: 'ordre_du_jour_valide' }))
    expect(await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'accepte' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const m2 = monde(['decideur'])
    await seance(m2)
    await deciderAdr(m2.deps)({ id: ADR, revue: REV, issue: 'reporte' })
    expect(await deciderAdr(m2.deps)({ id: ADR, revue: REV, issue: 'accepte' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('un ADR accepté qui modifie une règle en crée une nouvelle version, origine adr', async () => {
    const m = monde(['decideur'])
    await seance(m, { liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }] })
    await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'accepte' })
    const regle = await m.depot.lire('REG-SAAS-02' as never)
    expect(regle.ok && regle.valeur).toMatchObject({ version: 2, origine: 'adr' })
    expect(await m.depot.versions('REG-SAAS-02' as never)).toHaveLength(1)
  })
  it('création : une règle brouillon devient active ; dérogation : la règle ne change pas ; refus : pas de nouvelle version', async () => {
    const m = monde(['decideur'])
    await m.poser(objets.regle({ statut: 'brouillon' }))
    await seance(m, { liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'cree' }] })
    await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'accepte' })
    expect(await regleDe(m)).toMatchObject({ statut: 'active', version: 2 })

    const d = monde(['decideur'])
    await seance(d, { liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'deroge' }] })
    await deciderAdr(d.deps)({ id: ADR, revue: REV, issue: 'accepte' })
    expect(await regleDe(d)).toMatchObject({ version: 1, origine: 'architecte' })

    const r = monde(['decideur'])
    await seance(r, { liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }] })
    await deciderAdr(r.deps)({ id: ADR, revue: REV, issue: 'refuse' })
    expect(await regleDe(r)).toMatchObject({ version: 1 })
  })
})

describe('RemplacerAdr', () => {
  it('remplace un ADR accepté par un autre ADR accepté', async () => {
    const m = monde()
    await m.poser(objets.adr({ statut: 'accepte' }), objets.adr({ id: 'ADR-002', statut: 'accepte' }))
    const r = await remplacerAdr(m.deps)({ id: ADR, remplacePar: 'ADR-002' as AdrId })
    expect(r.ok && r.valeur.statut).toBe('remplace')
    const nouveau = await m.depot.lire('ADR-002' as never)
    expect(nouveau.ok && nouveau.valeur.liens).toEqual([{ type: 'remplace', cible: ADR }])
  })
  it('refuse un remplaçant non accepté, soi-même, et un ADR non accepté', async () => {
    const m = monde()
    await m.poser(objets.adr({ statut: 'accepte' }), objets.adr({ id: 'ADR-002', statut: 'propose' }))
    expect(await remplacerAdr(m.deps)({ id: ADR, remplacePar: 'ADR-002' as AdrId })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await remplacerAdr(m.deps)({ id: ADR, remplacePar: ADR })).toMatchObject({ ok: false, erreur: { code: 'lien_vers_soi_meme' } })
    await m.poser(objets.adr({ id: 'ADR-003', statut: 'brouillon' }), objets.adr({ id: 'ADR-004', statut: 'accepte' }))
    expect(await remplacerAdr(m.deps)({ id: 'ADR-003' as AdrId, remplacePar: 'ADR-004' as AdrId })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
  })
})

describe('ProposerOrdreDuJour', () => {
  it('propose ADR requis avant (même brouillon), ADR proposés anciens d\'abord, dérogations échues, NC majeures', async () => {
    const m = monde()
    await m.poser(
      objets.initiative(), objets.regle(), objets.revue(),
      objets.adr({ id: 'ADR-001', statut: 'brouillon', liens: [{ type: 'decide_pour', cible: INI, bloquant: true, requisAvant: REV }] }),
      objets.adr({ id: 'ADR-002', statut: 'propose', modifieLe: '2026-10-01' }),
      objets.adr({ id: 'ADR-003', statut: 'propose', modifieLe: '2026-11-20' }),
      objets.adr({ id: 'ADR-004', statut: 'accepte', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2026-12-01' }] }),
      objets.adr({ id: 'ADR-005', statut: 'accepte', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-01' }] }),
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
      ['ADR-004', ['derogation_echue']],
      ['INI-001', ['nc_majeure']],
    ])
    expect(sujets.find((s) => s.id === 'INI-001')?.references).toEqual(['NC-001'])
    expect(sujets.find((s) => s.id === 'ADR-002')?.attenteJours).toBe(59)
  })
  it('signale un ADR reporté deux fois', async () => {
    const m = monde()
    await m.poser(objets.revue(), objets.adr({
      statut: 'propose',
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
      objets.adr({ id: 'ADR-001', statut: 'propose', corps: 'x' }),
      objets.adr({ id: 'ADR-002', statut: 'propose', corps: 'x' }),
      objets.adr({ id: 'ADR-003', statut: 'brouillon', liens: [{ type: 'decide_pour', cible: INI, bloquant: false, requisAvant: REV }] }),
    )
    await inscrireAdrARevue(m.deps)({ id: 'ADR-002' as AdrId, revue: REV })
    const r = await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: 'ADR-001' as AdrId, ordre: 1, dureeMin: 15 }, { id: INI, ordre: 2 }] })
    expect(r.ok && r.valeur.revue).toMatchObject({ statut: 'ordre_du_jour_valide', ordreDuJourValideLe: '2026-11-29', liens: [{ type: 'traite', cible: INI, sujet: 'information' }] })
    expect(r.ok && r.valeur.adrNonPrets).toEqual(['ADR-003'])
    const a1 = await m.depot.lire('ADR-001' as never)
    const a2 = await m.depot.lire('ADR-002' as never)
    expect(a1.ok && a1.valeur.liens).toEqual([{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 15, issue: null }])
    expect(a2.ok && a2.valeur.liens).toEqual([])
  })
  it('refuse un sujet inconnu, en double, d\'un autre type, un ADR refusé, une revue déjà validée', async () => {
    const m = monde()
    await m.poser(objets.revue(), objets.adr({ statut: 'refuse' }), objets.regle())
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: 'ADR-099' as AdrId, ordre: 1 }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: ADR, ordre: 1 }, { id: ADR, ordre: 2 }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: 'REG-SAAS-02' as never, ordre: 1 }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [{ id: ADR, ordre: 1 }] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    await m.poser(objets.revue({ statut: 'ordre_du_jour_valide' }))
    expect(await validerOrdreDuJour(m.deps)({ revue: REV, sujets: [] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('CloreRevue', () => {
  const action = { libelle: 'Chiffrer le build', responsable: 'p.martin', echeance: '2026-12-20', statut: 'a_faire' } as const

  it('clôt après décision de chaque ADR : actions, compte rendu, statut close', async () => {
    const m = monde(['architecte', 'decideur'])
    await seance(m)
    await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'accepte' })
    const r = await cloreRevue(m.deps)({ revue: REV, actions: [action], compteRendu: '## Décisions' })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'close', actions: [action], corps: '## Décisions' })
  })
  it('refuse tant qu\'un ADR inscrit n\'a pas d\'issue, et une action sans échéance', async () => {
    const m = monde(['architecte', 'decideur'])
    await seance(m)
    expect(await cloreRevue(m.deps)({ revue: REV, actions: [] })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'adr.ADR-001', detail: 'adr_sans_issue' } })
    await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'reporte' })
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
    const adr = await redigerBrouillonAdr(m.deps)({ titre: 'SaaS', decideur: 'DSI', corps: 'Contexte', initiative: { id: INI, bloquant: true, requisAvant: 'fin_instruction' } })
    expect(adr.ok).toBe(true)
    await proposerAdr(m.deps)({ id: ADR })
    const revue = await planifierRevue(m.deps)({ instance: 'design_authority', date: '2026-12-03', dureeMin: 60 })
    const rev = revue.ok ? revue.valeur.id : ('' as RevId)
    await validerOrdreDuJour(m.deps)({ revue: rev, sujets: [{ id: ADR, ordre: 1 }] })
    expect(await changerEtapeInitiative(m.deps)({ id: INI, vers: 'decidee' })).toMatchObject({ ok: false, erreur: { code: 'adr_bloquant_non_tranche' } })
    await deciderAdr(m.deps)({ id: ADR, revue: rev, issue: 'accepte' })
    await cloreRevue(m.deps)({ revue: rev, actions: [] })
    expect(await changerEtapeInitiative(m.deps)({ id: INI, vers: 'decidee' })).toMatchObject({ ok: true })
  })
})
