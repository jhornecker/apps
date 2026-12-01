import { HorlogeFixe, IndexMemoire, JournalMemoire, ObservatoireMemoire, RenduFactice, type Observatoire, type RenduDocuments, type Telemetrie, type TraceAppelIa } from '@cadre/application'
import type { EvenementObservabilite, Objet } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { indexObservable, JournalIaObservable, JournalJson, ObservatoireProcessus, RenduObservable } from '../src/index.ts'

const MAINT = '2026-12-01T10:00:00.000Z'
const req = (n: number): EvenementObservabilite => ({ type: 'requete', instant: MAINT, methode: 'GET', route: `/r${String(n)}`, statut: 200, dureeMs: n })
const ia = (): EvenementObservabilite => ({ type: 'ia', instant: MAINT, usage: 'qualification', modele: 'm', statut: 'ok', dureeMs: 1, jetonsEntree: 1, jetonsSortie: 1 })

const fabriques: Record<string, () => Observatoire> = {
  memoire: () => new ObservatoireMemoire(MAINT),
  processus: () => new ObservatoireProcessus({ maintenant: () => MAINT }),
}
describe.each(Object.entries(fabriques))('contrat Mesures / LectureMesures : %s', (_nom, fabrique) => {
  it('garde les mesures dans l\'ordre et expose le démarrage', () => {
    const o = fabrique()
    o.enregistrer(req(1))
    o.enregistrer(ia())
    o.enregistrer(req(2))
    const i = o.instantane()
    expect(i.demarreLe).toBe(MAINT)
    expect(i.evenements.filter((e) => e.type === 'requete').map((e) => e.type === 'requete' && e.route)).toEqual(['/r1', '/r2'])
    expect(i.evenements).toHaveLength(3)
    expect(i.tronque).toEqual([])
  })
  it('l\'instantané est une copie', () => {
    const o = fabrique()
    o.enregistrer(req(1))
    const i = o.instantane()
    o.enregistrer(req(2))
    expect(i.evenements).toHaveLength(1)
  })
})

describe('ObservatoireProcessus', () => {
  it('borne chaque anneau, garde les plus récentes et signale le débordement', () => {
    const o = new ObservatoireProcessus({ maintenant: () => MAINT, capacites: { requete: 10 } })
    for (let n = 1; n <= 25; n++) o.enregistrer(req(n))
    o.enregistrer(ia())
    const i = o.instantane()
    const routes = i.evenements.flatMap((e) => (e.type === 'requete' ? [e.route] : []))
    expect(routes).toHaveLength(10)
    expect(routes[0]).toBe('/r16')
    expect(routes.at(-1)).toBe('/r25')
    expect(i.tronque).toEqual(['requete'])
    expect(i.evenements.some((e) => e.type === 'ia')).toBe(true)
  })
  it('ne lève jamais, même sur une mesure inattendue', () => {
    const o = new ObservatoireProcessus({ maintenant: () => MAINT })
    expect(() => o.enregistrer({ type: 'inconnu' } as unknown as EvenementObservabilite)).not.toThrow()
  })
})

describe('JournalJson', () => {
  const monter = (niveauMin?: 'erreur' | 'avertissement' | 'info') => {
    const lignes: string[] = []
    return { lignes, journal: new JournalJson({ sortie: (l) => lignes.push(l), maintenant: () => MAINT, ...(niveauMin === undefined ? {} : { niveauMin }) }) }
  }
  it('écrit une ligne JSON avec instant, niveau, événement et champs assainis', () => {
    const m = monter()
    m.journal.ecrire('info', 'requete', { route: '/objets/:id', statut: 200, authorization: 'Bearer secret-value-123', instant: 'pirate', niveau: 'x' })
    const ligne = JSON.parse(m.lignes[0] ?? '{}') as Record<string, unknown>
    expect(ligne).toEqual({ instant: MAINT, niveau: 'info', evenement: 'requete', route: '/objets/:id', statut: 200, authorization: '[masque]' })
    expect(m.lignes[0]).not.toContain('secret-value')
  })
  it('respecte le niveau minimal', () => {
    const m = monter('avertissement')
    m.journal.ecrire('info', 'a')
    m.journal.ecrire('avertissement', 'b')
    m.journal.ecrire('erreur', 'c')
    expect(m.lignes.map((l) => (JSON.parse(l) as { evenement: string }).evenement)).toEqual(['b', 'c'])
  })
  it('avale une panne de la sortie', () => {
    const j = new JournalJson({ sortie: () => { throw new Error('disque plein') }, maintenant: () => MAINT })
    expect(() => j.ecrire('erreur', 'x')).not.toThrow()
  })
})

const telemetrie = (): Telemetrie & { obs: ObservatoireMemoire; jrn: JournalMemoire } => {
  const obs = new ObservatoireMemoire()
  const jrn = new JournalMemoire()
  return { mesures: obs, journal: jrn, horloge: new HorlogeFixe(MAINT), obs, jrn }
}

describe('JournalIaObservable', () => {
  const trace = (statut: TraceAppelIa['statut']): TraceAppelIa => ({ date: MAINT, utilisateur: 'u', usage: 'qualification', objet: 'INI-001', modele: 'modele-x', versionPrompt: '1', dureeMs: 1234, jetonsEntree: 10, jetonsSortie: 5, statut })
  it('délègue puis mesure l\'appel, sans utilisateur ni objet dans la ligne', async () => {
    const t = telemetrie()
    const recues: TraceAppelIa[] = []
    await new JournalIaObservable({ tracer: async (x) => { recues.push(x) } }, t).tracer(trace('ok'))
    expect(recues).toHaveLength(1)
    expect(t.obs.evenements).toEqual([{ type: 'ia', instant: MAINT, usage: 'qualification', modele: 'modele-x', statut: 'ok', dureeMs: 1234, jetonsEntree: 10, jetonsSortie: 5 }])
    expect(JSON.stringify(t.jrn.lignes)).not.toMatch(/INI-001|"u"/)
  })
  it('compte une erreur pour un échec, pas pour indisponible', async () => {
    const t = telemetrie()
    const j = new JournalIaObservable({ tracer: async () => undefined }, t)
    await j.tracer(trace('quota'))
    await j.tracer(trace('indisponible'))
    expect(t.obs.evenements.filter((e) => e.type === 'erreur')).toHaveLength(1)
  })
  it('mesure même si la trace interne échoue, et relance', async () => {
    const t = telemetrie()
    const j = new JournalIaObservable({ tracer: async () => { throw new Error('io') } }, t)
    await expect(j.tracer(trace('ok'))).rejects.toThrow('io')
    expect(t.obs.evenements).toHaveLength(1)
  })
  it('une mesure défaillante ne casse pas la trace', async () => {
    const t = telemetrie()
    const casse = { ...t, mesures: { enregistrer: () => { throw new Error('x') } } }
    await expect(new JournalIaObservable({ tracer: async () => undefined }, casse).tracer(trace('ok'))).resolves.toBeUndefined()
  })
})

describe('RenduObservable', () => {
  it('mesure durée et issue de chaque génération', async () => {
    const t = telemetrie()
    let top = 0
    const rendu = new RenduObservable(new RenduFactice(), t, () => (top += 250))
    const r = await rendu.roadmap({} as never).catch(() => undefined)
    expect(r === undefined || typeof r === 'object').toBe(true)
    const mesure = t.obs.evenements.find((e) => e.type === 'rendu')
    expect(mesure).toMatchObject({ document: 'roadmap', dureeMs: 250 })
  })
  it('distingue refus, indisponibilité et format du dossier', async () => {
    const t = telemetrie()
    const interne = {
      dossier: async () => ({ ok: false, erreur: { code: 'rendu_refuse' } }),
      packRevue: async () => ({ ok: false, erreur: { code: 'rendu_indisponible' } }),
      schema: async () => ({ ok: true, valeur: new Uint8Array() }),
    } as unknown as RenduDocuments
    const rendu = new RenduObservable(interne, t, () => 0)
    await rendu.dossier({ format: 'docx', dossier: {} as never })
    await rendu.packRevue({} as never)
    await rendu.schema({} as never)
    expect(t.obs.evenements.filter((e) => e.type === 'rendu').map((e) => e.type === 'rendu' && `${e.document}:${e.issue}`)).toEqual(['dossier_docx:refuse', 'pack_revue:indisponible', 'schema:ok'])
    expect(t.obs.evenements.filter((e) => e.type === 'erreur')).toHaveLength(2)
  })
  it('relance une exception du service et la compte indisponible', async () => {
    const t = telemetrie()
    const rendu = new RenduObservable({ schema: async () => { throw new Error('boom') } } as unknown as RenduDocuments, t, () => 0)
    await expect(rendu.schema({} as never)).rejects.toThrow('boom')
    expect(t.obs.evenements.find((e) => e.type === 'rendu')).toMatchObject({ issue: 'indisponible' })
  })
})

describe('indexObservable', () => {
  const objet = { id: 'G-01' } as unknown as Objet
  it('mesure la reconstruction (objets, durée) et délègue le reste', async () => {
    const t = telemetrie()
    const interne = new IndexMemoire()
    let top = 0
    const index = indexObservable(interne, t, () => (top += 40))
    await index.reconstruire(new Set([objet]))
    expect(t.obs.evenements).toEqual([{ type: 'index', instant: MAINT, objets: 1, dureeMs: 40, issue: 'ok' }])
    expect(await index.lister('gap')).toEqual(await interne.lister('gap'))
  })
  it('compte l\'échec et relance', async () => {
    const t = telemetrie()
    const interne = new IndexMemoire()
    interne.reconstruire = async () => { throw new Error('sqlite') }
    const index = indexObservable(interne, t, () => 0)
    await expect(index.reconstruire([])).rejects.toThrow('sqlite')
    expect(t.obs.evenements.map((e) => e.type)).toEqual(['index', 'erreur'])
    expect(t.obs.evenements[0]).toMatchObject({ issue: 'echec' })
    expect(t.jrn.lignes[0]).toMatchObject({ niveau: 'erreur', evenement: 'index_reconstruit' })
  })
})
