/* eslint-disable @typescript-eslint/no-explicit-any -- objets lus du dépôt, relus par propriétés dans les assertions */
import { err, type DecisionId, type InstanceId, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { demarrerSeance, lireGesteDecision, lireSeanceGeste, reglerPointSeance } from '../src/index.ts'
import { rendreDecision } from '../src/commandes/rendre-decision.ts'
import { empreinteObjet } from '../src/commandes/empreinte.ts'
import { monde, objets } from './outils.ts'

const ADR = 'ADR-001' as DecisionId
const REV = 'REV-2026-12' as InstanceId
const opt = (id: string, effet: object | null, extra: object = {}) => ({ id, titre: `Option ${id}`, recommandee: false, effet, ...extra })
const liens = [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }, { type: 'decide_pour', cible: 'INI-002', bloquant: false, requisAvant: null }, { type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 10, issue: null }]
const lu = async (m: ReturnType<typeof monde>, id: string) => ((await m.depot.lire(id as unknown as ObjetId)) as unknown as { valeur: Record<string, any> }).valeur

/** Empreintes lues avec le geste : la décision et les initiatives. */
const empreintes = async (m: ReturnType<typeof monde>): Promise<Record<string, string>> => {
  const sortie: Record<string, string> = {}
  for (const id of [ADR, 'INI-001', 'INI-002']) sortie[id] = empreinteObjet((await lu(m, id)) as never)
  return sortie
}
const rd = (m: ReturnType<typeof monde>) => async (e: Omit<Parameters<ReturnType<typeof rendreDecision>>[0], 'empreintes'> & { empreintes?: Record<string, string> }) =>
  rendreDecision(m.deps)({ ...e, empreintes: e.empreintes ?? (await empreintes(m)) })

const prepare = async (options: object[], roles: Parameters<typeof monde>[0] = ['decideur'], revue: object = {}, surcharges: { adr?: object; ini1?: object } = {}) => {
  const m = monde(roles, 'd.dsi')
  await m.poser(
    objets.adr({ statut: 'soumise', corps: 'x', liens, options, compteurOptions: options.length, ...surcharges.adr }),
    objets.revue({ statut: 'ordre_du_jour_valide', ...revue }),
    objets.initiative({ demarrage: '2027-T1', dureeTrimestres: 2, ...surcharges.ini1 }),
    objets.initiative({ id: 'INI-002', demarrage: '2027-T2', dureeTrimestres: 2 }),
  )
  return m
}

describe('rendreDecision (UX-E29)', () => {
  it('décaler : l\'option retenue est appliquée, la décision acceptée et tracée', async () => {
    const m = await prepare([opt('O1', { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 1 }), opt('O2', null)])
    const r = await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect((await lu(m, 'INI-001')).demarrage).toBe('2027-T2')
    const d = await lu(m, ADR)
    expect(d).toMatchObject({ statut: 'acceptee', optionRetenue: 'O1', validePar: 'd.dsi' })
    expect(d.application.lignes).toMatchObject([{ cle: 'deplace_demarrage', objet: 'INI-001', avant: '2027-T1', apres: '2027-T2' }])
    expect(d.trace.at(-1)).toMatchObject({ nature: 'issue', issue: 'accepte', revue: REV, pour: null })
    expect(d.liens.find((l: any) => l.type === 'inscrit_a').issue).toBe('accepte')
  })
  it('une ligne décochée devient une tâche et n\'est pas appliquée', async () => {
    const m = await prepare([opt('O1', { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 1 }), opt('O2', null)])
    expect((await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1', retirees: ['deplace_demarrage'] })).ok).toBe(true)
    expect((await lu(m, 'INI-001')).demarrage).toBe('2027-T1')
    const d = await lu(m, ADR)
    expect(d.taches).toHaveLength(1)
    expect(d.application.retirees).toEqual(['deplace_demarrage'])
  })
  it('une ligne inconnue est refusée sans rien écrire', async () => {
    const m = await prepare([opt('O1', { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 1 }), opt('O2', null)])
    expect(await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1', retirees: ['abandonne_initiative'] })).toMatchObject({ ok: false })
    expect((await lu(m, ADR)).statut).toBe('soumise')
  })
  it('abandonner : motif requis, l\'initiative est abandonnée', async () => {
    const m = await prepare([opt('O1', { code: 'abandonner', initiative: 'INI-002', jours: null, trimestres: null }), opt('O2', null)])
    expect(await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis' } })
    expect((await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1', motif: 'Doublon' })).ok).toBe(true)
    expect(await lu(m, 'INI-002')).toMatchObject({ statut: 'abandonnee', statutAvantAbandon: 'brouillon' })
  })
  it('option inconnue refusée ; aucune → décision rejetée avec motif', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)])
    expect(await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O7' as never })).toMatchObject({ ok: false, erreur: { chemin: 'optionRetenue' } })
    expect((await rd(m)({ id: ADR, revue: REV, optionRetenue: 'aucune', motif: 'Sans suite' })).ok).toBe(true)
    expect(await lu(m, ADR)).toMatchObject({ statut: 'rejetee', optionRetenue: 'aucune' })
  })
  it('l\'animateur de la séance rend au nom du décideur, tracé ; un autre architecte est refusé', async () => {
    const options = [opt('O1', null), opt('O2', null)]
    const refuse = await prepare(options, ['architecte'], { animateur: 'autre' })
    expect(await rd(refuse)({ id: ADR, revue: REV, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const m = await prepare(options, ['architecte'], { animateur: 'd.dsi' })
    expect((await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })).ok).toBe(true)
    expect((await lu(m, ADR)).trace.at(-1)).toMatchObject({ pour: 'DSI', auteur: 'd.dsi' })
    const horsSeance = await prepare(options, ['architecte'], { animateur: 'd.dsi' })
    expect(await rd(horsSeance)({ id: ADR, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('rendreDecision : une écriture, sans conflit (UX-E29)', () => {
  it('les suites sont écrites avec la décision', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)])
    expect((await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1', taches: [{ libelle: 'Prévenir le métier' }] })).ok).toBe(true)
    expect((await lu(m, ADR)).taches).toMatchObject([{ libelle: 'Prévenir le métier', statut: 'todo' }])
  })
  it('une initiative modifiée depuis la lecture refuse tout (conflit_modification)', async () => {
    const m = await prepare([opt('O1', { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 1 }), opt('O2', null)])
    const vieilles = await empreintes(m)
    await m.poser(objets.initiative({ demarrage: '2027-T3', dureeTrimestres: 2 }))
    expect(await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1', empreintes: vieilles })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
    expect((await lu(m, ADR)).statut).toBe('soumise')
  })
  it('sans empreinte de la décision, rien n\'est écrit', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)])
    expect(await rendreDecision(m.deps)({ id: ADR, revue: REV, optionRetenue: 'O1', empreintes: {} })).toMatchObject({ ok: false })
    expect((await lu(m, ADR)).statut).toBe('soumise')
  })
})

describe('démarrer la séance et régler un point (UX-E29)', () => {
  it('démarrer pose la date et passe à tenue ; la séance tenue accepte la décision', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte', 'decideur'], { date: '2026-11-29' })
    const r = await demarrerSeance(m.deps)({ revue: REV })
    expect(r.ok && r.valeur.statut).toBe('tenue')
    expect((await lu(m, REV)).demarreeLe).toBe('2026-11-29')
    expect((await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })).ok).toBe(true)
  })
  it('démarrer garde les présents et les excusés saisis (C5)', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte'], { date: '2026-11-29' })
    const r = await demarrerSeance(m.deps)({ revue: REV, presents: ['p.morel'], excuses: ['c.bernard'] })
    expect(r.ok).toBe(true)
    const revue = await lu(m, REV)
    expect(revue.presents).toEqual(['p.morel'])
    expect(revue.excuses).toEqual(['c.bernard'])
  })
  it('régler la durée d\'un point', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte'])
    expect((await reglerPointSeance(m.deps)({ revue: REV, decision: ADR, dureeMin: 25 })).ok).toBe(true)
    expect((await lu(m, ADR)).liens.find((l: any) => l.type === 'inscrit_a').dureeMin).toBe(25)
  })
})

const DECALER = opt('O1', { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 1 })

describe('rendreDecision : règles calculées par le serveur (UX-E29)', () => {
  it('Q3 : seuls les lots non commencés glissent ; un lot en cours ou livré garde sa date', async () => {
    const lots = [
      { id: 'INI-001-L1', titre: 'L1', statut: 'livre', demarrage: '2027-T1', dureeTrimestres: 1 },
      { id: 'INI-001-L2', titre: 'L2', statut: 'en_cours', demarrage: '2027-T2', dureeTrimestres: 1 },
      { id: 'INI-001-L3', titre: 'L3', statut: 'a_planifier', demarrage: '2027-T3', dureeTrimestres: 1 },
    ]
    const m = await prepare([DECALER, opt('O2', null)], ['decideur'], {}, { ini1: { dureeTrimestres: 4, lots, compteurLots: 3 } })
    const r = await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    const ini = await lu(m, 'INI-001')
    expect(ini.demarrage).toBe('2027-T2')
    expect(ini.lots.map((l: any) => [l.id, l.demarrage])).toEqual([['INI-001-L1', '2027-T1'], ['INI-001-L2', '2027-T2'], ['INI-001-L3', '2027-T4']])
  })
  it('assumer : les dépendances vers les autres initiatives de la décision sont marquées assumées', async () => {
    const dep = { type: 'depend_de', cible: 'INI-002', justification: null }
    const m = await prepare([opt('O1', { code: 'assumer', initiative: null, jours: null, trimestres: null }), opt('O2', null)], ['decideur'], {}, { ini1: { liens: [dep] } })
    const r = await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1', motif: 'Écart accepté' })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect((await lu(m, 'INI-001')).liens.find((l: any) => l.type === 'depend_de').assumee).toEqual({ decision: ADR, le: '2026-11-29' })
    expect((await lu(m, ADR)).application.lignes).toMatchObject([{ cle: 'dependance_assumee' }])
  })
})

describe('rendreDecision : refus (UX-E29)', () => {
  const OPTIONS = [opt('O1', null), opt('O2', null)]
  it('une décision non soumise est refusée', async () => {
    const m = await prepare(OPTIONS, ['decideur'], {}, { adr: { statut: 'brouillon' } })
    expect(await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await lu(m, ADR)).statut).toBe('brouillon')
  })
  it('une séance close ou planifiée est refusée', async () => {
    for (const statut of ['close', 'planifiee']) {
      const m = await prepare(OPTIONS, ['decideur'], { statut })
      expect(await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut } })
      expect((await lu(m, ADR)).statut).toBe('soumise')
    }
  })
  it('un point déjà tranché dans la séance est refusé', async () => {
    const tranche = [liens[0], liens[1], { ...liens[2], issue: 'reporte' }]
    const m = await prepare(OPTIONS, ['decideur'], {}, { adr: { liens: tranche } })
    expect(await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'reporte' } })
  })
  it('une décision non inscrite à la séance donnée est refusée', async () => {
    const m = await prepare(OPTIONS, ['decideur'], {}, { adr: { liens: [liens[0], liens[1]] } })
    expect(await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('l\'animateur ne rend pas dans une séance close', async () => {
    const m = await prepare(OPTIONS, ['architecte'], { statut: 'close', animateur: 'd.dsi' })
    expect(await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })).toMatchObject({ ok: false })
    expect((await lu(m, ADR)).statut).toBe('soumise')
  })
  it('extension Architecture inactive : un ADR est introuvable, rien n\'est écrit', async () => {
    const m = await prepare(OPTIONS, ['decideur'])
    const r = await rendreDecision({ ...m.deps, extensions: ['budget'] })({ id: ADR, optionRetenue: 'O1', empreintes: await empreintes(m) })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect((await lu(m, ADR)).statut).toBe('soumise')
  })
})

describe('rendreDecision : retour arrière (UX-E29)', () => {
  it('une initiative dont l\'écriture échoue : la décision revient à son état d\'avant, la version rendue reste dans l\'historique', async () => {
    const m = await prepare([DECALER, opt('O2', null)])
    const depot = new Proxy(m.depot, {
      get: (cible, nom) => {
        if (nom === 'ecrire') return (o: { id: string }, ...reste: unknown[]) => (o.id === 'INI-001' ? Promise.resolve(err({ code: 'fichier_invalide', id: o.id })) : (cible.ecrire as (...a: unknown[]) => unknown)(o, ...reste))
        const v: unknown = Reflect.get(cible, nom)
        return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(cible) : v
      },
    })
    const r = await rendreDecision({ ...m.deps, depot })({ id: ADR, revue: REV, optionRetenue: 'O1', empreintes: await empreintes(m) })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'fichier_invalide' } })
    const d = await lu(m, ADR)
    expect(d.statut).toBe('soumise')
    expect(d.liens.find((l: any) => l.type === 'inscrit_a').issue).toBeNull()
    expect((await lu(m, 'INI-001')).demarrage).toBe('2027-T1')
    expect(((await m.index.lire(ADR)) as any)?.statut).toBe('soumise')
    expect((await m.depot.versions(ADR as unknown as ObjetId)).length).toBeGreaterThanOrEqual(2)
  })
})

describe('séance : démarrer et régler (UX-E29)', () => {
  it('démarrer depuis planifiée valide l\'ordre du jour et passe à tenue en une écriture', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte'], { statut: 'planifiee', date: '2026-11-29' })
    const r = await demarrerSeance(m.deps)({ revue: REV })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'tenue', demarreeLe: '2026-11-29', ordreDuJourValideLe: '2026-11-29' })
  })
  it('démarrer une séance future est refusé (M2) ; le jour même, c\'est permis', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte'], { statut: 'planifiee', date: '2026-11-30' })
    expect(await demarrerSeance(m.deps)({ revue: REV })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'date', detail: 'seance_future' } })
    expect((await lu(m, REV)).statut).toBe('planifiee')
  })
  it('démarrer une séance close est refusé', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte'], { statut: 'close' })
    expect(await demarrerSeance(m.deps)({ revue: REV })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('régler l\'ordre d\'un point déplace les autres points', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte'])
    await m.poser(objets.adr({ id: 'ADR-002', statut: 'soumise', corps: 'x', liens: [{ type: 'inscrit_a', cible: REV, ordre: 2, dureeMin: 10, issue: null }] }))
    expect((await reglerPointSeance(m.deps)({ revue: REV, decision: 'ADR-002' as DecisionId, ordre: 1 })).ok).toBe(true)
    const ordre = async (id: string) => (await lu(m, id)).liens.find((l: any) => l.type === 'inscrit_a').ordre
    expect([await ordre('ADR-002'), await ordre(ADR)]).toEqual([1, 2])
  })
  it('régler l\'ordre d\'une séance tenue ou close est refusé', async () => {
    for (const statut of ['tenue', 'close']) {
      const m = await prepare([opt('O1', null), opt('O2', null)], ['architecte'], { statut })
      expect(await reglerPointSeance(m.deps)({ revue: REV, decision: ADR, ordre: 1 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    }
  })
})

describe('non-divulgation (UX-E29)', () => {
  it('extension Architecture inactive : la lecture du geste et de la séance ne divulgue ni l\'ADR ni la revue d\'architecture', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)])
    const deps = { ...m.deps, extensions: ['budget'] as const }
    expect(await lireGesteDecision(deps)({ id: ADR })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: ADR } })
    expect(await lireSeanceGeste(deps)({ id: REV })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: REV } })
  })
})

describe('rendreDecision : remplacement (UX-E36)', () => {
  it('rendre une décision qui en remplace une autre passe l\'ancienne en « remplacée »', async () => {
    const m = await prepare([opt('O1', null), opt('O2', null)], ['decideur'], {}, { adr: { liens: [...liens, { type: 'remplace', cible: 'ADR-000' }] } })
    await m.poser(objets.adr({ id: 'ADR-000', statut: 'acceptee', corps: 'ancienne', options: [opt('O1', null), opt('O2', null)], compteurOptions: 2, optionRetenue: 'O1', dateDecision: '2026-10-01' }))
    const r = await rd(m)({ id: ADR, revue: REV, optionRetenue: 'O1' })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect((await lu(m, 'ADR-000')).statut).toBe('remplacee')
    expect((await lu(m, ADR)).statut).toBe('acceptee')
  })
})
