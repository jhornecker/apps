import { describe, expect, it } from 'vitest'
import {
  agregerObservations, assainirChampsJournal, centile, CODES_ALERTE_SANTE, evaluerAlertes, EvenementObservabilite, extensionDeRoute, mesureVisible, resumerDurees, SEUILS_SANTE, statutGlobal, VueSante,
  type Extension, type Observations,
} from '../src/index.ts'

const T = (min: number): string => new Date(Date.UTC(2026, 11, 1, 10, min)).toISOString()
const req = (min: number, route: string, statut: number, dureeMs: number, methode = 'GET' as const): EvenementObservabilite => ({ type: 'requete', instant: T(min), methode, route, statut, dureeMs })
const ia = (min: number, statut: 'ok' | 'erreur' | 'indisponible' | 'quota' | 'sortie_invalide', modele: string | null, dureeMs = 1000, usage = 'qualification'): EvenementObservabilite => ({ type: 'ia', instant: T(min), usage, modele, statut, dureeMs, jetonsEntree: 100, jetonsSortie: 50 })
const rendu = (min: number, issue: 'ok' | 'refuse' | 'indisponible', dureeMs = 500): EvenementObservabilite => ({ type: 'rendu', instant: T(min), document: 'roadmap', issue, dureeMs })
const index = (min: number, dureeMs: number, issue: 'ok' | 'echec' = 'ok', objets = 10): EvenementObservabilite => ({ type: 'index', instant: T(min), objets, dureeMs, issue })
const agreger = (evenements: readonly EvenementObservabilite[], extensions: readonly Extension[] = ['architecture'], tronque: Parameters<typeof agregerObservations>[0]['tronque'] = []) =>
  agregerObservations({ evenements, depuis: T(0), extensions, tronque })

describe('assainirChampsJournal (RG-OBS-01)', () => {
  it('masque la valeur texte d\'un champ au nom sensible, pas les nombres', () => {
    const r = assainirChampsJournal({ authorization: 'Bearer abc', Cookie: 'x', jeton: 'y', mot_de_passe: 'z', prompt: 'p', jetonsEntree: 12, utilisateur: 'a.durand', nom: 'Dupont', 'X-Api-Key': 'k' })
    expect(r).toEqual({ authorization: '[masque]', Cookie: '[masque]', jeton: '[masque]', mot_de_passe: '[masque]', prompt: '[masque]', jetonsEntree: 12, utilisateur: 'a.durand', nom: '[masque]', 'X-Api-Key': '[masque]' })
  })
  it('une valeur de 100 000 caractères est traitée vite et les secrets du début restent masqués (S5852)', () => {
    const jwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.c2lnbmF0dXJl'
    const debut = Date.now()
    const r = assainirChampsJournal({ detail: `Bearer abcdef123456 ${jwt} ${'a@'.repeat(50000)}` })
    expect(Date.now() - debut).toBeLessThan(1000)
    expect(String(r['detail'])).not.toMatch(/abcdef123456|eyJ/)
    expect(String(r['detail']).length).toBeLessThanOrEqual(201)
  })
  it('masque les formes sensibles dans un texte libre', () => {
    const jwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.c2lnbmF0dXJl'
    const r = assainirChampsJournal({ detail: `échec avec ${jwt} et Bearer abcdef123456 pour jean.dupont@exemple.fr`, cause: 'a'.repeat(40), url: 'https://u:p@hote.exemple.fr/x' })
    expect(JSON.stringify(r)).not.toMatch(/eyJ|abcdef123456|jean\.dupont|aaaaaaaa|u:p@/)
    expect(r['detail']).toContain('[masque]')
  })
  it('tronque, écarte les objets et normalise les non-finis', () => {
    const r = assainirChampsJournal({ long: 'x y'.repeat(200), obj: { a: 1 }, tab: [1], n: Number.NaN, b: true, vide: null, absent: undefined })
    expect((r['long'] as string).length).toBeLessThanOrEqual(201)
    expect(r).not.toHaveProperty('obj')
    expect(r).not.toHaveProperty('tab')
    expect(r).toMatchObject({ n: null, b: true, vide: null })
    expect(r).not.toHaveProperty('absent')
  })
  it('laisse passer les valeurs ordinaires', () => {
    expect(assainirChampsJournal({ route: '/objets/:id', statut: 200, evenement: 'requete', code: 'http_500' })).toEqual({ route: '/objets/:id', statut: 200, evenement: 'requete', code: 'http_500' })
  })
})

describe('centile et durées', () => {
  it('rang le plus proche', () => {
    expect(centile([], 95)).toBe(0)
    expect(centile([5], 95)).toBe(5)
    expect(centile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50)).toBe(5)
    expect(centile([10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 95)).toBe(10)
    expect(centile(Array.from({ length: 100 }, (_, i) => i + 1), 95)).toBe(95)
  })
  it('résumé vide et rempli', () => {
    expect(resumerDurees([])).toEqual({ n: 0, moyenneMs: 0, p50Ms: 0, p95Ms: 0, maxMs: 0 })
    expect(resumerDurees([10, 20, 30])).toEqual({ n: 3, moyenneMs: 20, p50Ms: 20, p95Ms: 30, maxMs: 30 })
  })
})

describe('agregerObservations (RG-OBS-07)', () => {
  it('compte les requêtes par classe et trie les routes par p95', () => {
    const o = agreger([req(1, '/a', 200, 10), req(2, '/a', 500, 30), req(3, '/b', 404, 500), req(4, '/b', 302, 700)])
    expect(o.requetes).toMatchObject({ total: 4, succes: 2, erreursClient: 1, erreursServeur: 1 })
    expect(o.requetes.routes.map((r) => r.route)).toEqual(['/b', '/a'])
    expect(o.requetes.routes[1]).toMatchObject({ n: 2, erreursServeur: 1, moyenneMs: 20, p95Ms: 30, maxMs: 30 })
  })
  it('respecte la fenêtre, sauf pour l\'index', () => {
    const o = agregerObservations({ evenements: [req(-5, '/a', 200, 1), req(5, '/a', 200, 1), index(-30, 400)], depuis: T(0), extensions: ['architecture'] })
    expect(o.requetes.total).toBe(1)
    expect(o.index.derniere).toMatchObject({ dureeMs: 400, objets: 10 })
  })
  it('agrège l\'IA : échecs, indisponibles à part, jetons, modèles', () => {
    const o = agreger([ia(1, 'ok', 'm1', 1000), ia(2, 'erreur', 'm1', 3000), ia(3, 'quota', null, 10), ia(4, 'indisponible', null, 0), ia(5, 'ok', 'm2', 2000, 'rediger_arbitrage')])
    expect(o.ia).toMatchObject({ appels: 5, echecs: 2, indisponibles: 1, jetonsEntree: 500, jetonsSortie: 250 })
    expect(o.ia.duree.n).toBe(4)
    expect(o.ia.modeles.map((m) => [m.modele, m.appels, m.echecs])).toEqual([['m1', 2, 1], [null, 2, 1], ['m2', 1, 0]])
    expect(o.ia.usages[0]).toMatchObject({ usage: 'qualification', appels: 4 })
  })
  it('agrège rendu, index et erreurs', () => {
    const o = agreger([rendu(1, 'ok', 100), rendu(2, 'refuse', 300), index(1, 50), index(2, 70, 'echec', 12),
      { type: 'erreur', instant: T(3), source: 'requete', code: 'http_500' }, { type: 'erreur', instant: T(4), source: 'requete', code: 'http_500' }, { type: 'erreur', instant: T(1), source: 'ia', code: 'quota' }])
    expect(o.rendu).toMatchObject({ generations: 2, echecs: 1 })
    expect(o.rendu.documents[0]).toMatchObject({ document: 'roadmap', dureeMoyenneMs: 200, dureeMaxMs: 300 })
    expect(o.index).toMatchObject({ reconstructions: 2, echecs: 1, derniere: { objets: 12, issue: 'echec' } })
    expect(o.erreurs[0]).toMatchObject({ source: 'requete', code: 'http_500', n: 2, dernierLe: T(4) })
  })
  it('est vide sans mesure, sans division par zéro', () => {
    const o = agreger([])
    expect(o.requetes.duree.p95Ms).toBe(0)
    expect(o.index.derniere).toBeNull()
    expect(evaluerAlertes(o)).toEqual([])
  })
  it('l\'ordre des mesures est sans effet', () => {
    const e = [req(1, '/a', 200, 5), req(2, '/b', 500, 50), ia(3, 'ok', 'm'), rendu(4, 'ok'), index(5, 10), { type: 'erreur', instant: T(6), source: 'ia', code: 'x' } as const]
    expect(agreger([...e].reverse())).toEqual(agreger(e))
  })
  it('signale une fenêtre tronquée seulement si l\'anneau a débordé et que la mesure la plus ancienne est postérieure', () => {
    expect(agreger([req(5, '/a', 200, 1)], ['architecture'], ['requete']).fenetreTronquee).toBe(true)
    expect(agreger([req(0, '/a', 200, 1)], ['architecture'], ['requete']).fenetreTronquee).toBe(false)
    expect(agreger([req(5, '/a', 200, 1)]).fenetreTronquee).toBe(false)
    expect(agreger([index(5, 1)], ['architecture'], ['index']).fenetreTronquee).toBe(false)
  })
})

describe('extensions inactives : aucune trace (RG-OBS-09)', () => {
  it('reconnaît les routes de chaque extension', () => {
    // UX-E12-L3 : l'extension Capacité n'a plus ni route ni commande (la capacité sur scénario est retirée).
    expect(extensionDeRoute('/capacite/parametres')).toBeUndefined()
    expect(extensionDeRoute('/commandes/definirChargeLot')).toBeUndefined()
    expect(extensionDeRoute('/commandes/creerCapacite')).toBe('architecture')
    // UX-E10-F07 : une NC appartient à l'extension Architecture, y compris créée depuis une évaluation.
    expect(extensionDeRoute('/commandes/creerNcDepuisEvaluation')).toBe('architecture')
    expect(extensionDeRoute('/commandes/lancerEvaluation')).toBeUndefined()
    for (const c of ['creerExercice', 'definirParametresExercice', 'definirParametresPortefeuilleExercice', 'definirFonctionTransverse', 'definirSousEnveloppes', 'definirRunInitiative', 'definirDemarrage', 'definirStatutBudget', 'definirTransversesInitiative'])
      expect(extensionDeRoute(`/commandes/${c}`), c).toBe('budget')
    expect(extensionDeRoute('/matrice-gaps')).toBe('architecture')
    expect(extensionDeRoute('/objets/:id')).toBeUndefined()
    expect(extensionDeRoute('/capacites-autres')).toBeUndefined()
  })
  it('écarte routes, erreurs et usages des extensions inactives avant tout compte', () => {
    const e: EvenementObservabilite[] = [req(1, '/budget/exercices', 500, 9000), req(2, '/objets/:id', 200, 5), ia(3, 'ok', 'm', 10, 'lissage_campagne'), { type: 'erreur', instant: T(4), source: 'requete', code: 'http_500', route: '/budget/snapshots' }]
    const inactif = agreger(e)
    expect(inactif.requetes).toMatchObject({ total: 1, erreursServeur: 0 })
    expect(inactif.ia.appels).toBe(0)
    expect(inactif.erreurs).toEqual([])
    expect(JSON.stringify(inactif)).not.toMatch(/budget|lissage/)
    const actif = agreger(e, ['architecture', 'capacite', 'budget'])
    expect(actif.requetes.total).toBe(2)
    expect(actif.ia.appels).toBe(1)
    expect(mesureVisible(e[0] as EvenementObservabilite, ['budget'])).toBe(true)
  })
})

describe('alertes et statut global (RG-OBS-08)', () => {
  const base = (): Observations => agreger([])
  const avec = (f: (o: Observations) => Observations): readonly string[] => evaluerAlertes(f(base())).map((a) => a.code)
  const requetes = (total: number, serveur: number, p95: number): Observations['requetes'] => ({ total, succes: total - serveur, erreursClient: 0, erreursServeur: serveur, duree: { n: total, moyenneMs: 1, p50Ms: 1, p95Ms: p95, maxMs: p95 }, routes: [] })

  it('requêtes lentes : au-delà du seuil et du minimum de requêtes', () => {
    expect(avec((o) => ({ ...o, requetes: requetes(20, 0, SEUILS_SANTE.p95RequeteMs + 1) }))).toEqual(['requetes_lentes'])
    expect(avec((o) => ({ ...o, requetes: requetes(20, 0, SEUILS_SANTE.p95RequeteMs) }))).toEqual([])
    expect(avec((o) => ({ ...o, requetes: requetes(19, 0, 9999) }))).toEqual([])
  })
  it('erreurs serveur : avertissement puis critique', () => {
    const a1 = evaluerAlertes({ ...base(), requetes: requetes(100, 6, 1) })
    expect(a1).toEqual([{ code: 'erreurs_serveur', gravite: 'avertissement', valeur: 6, seuil: 5 }])
    expect(evaluerAlertes({ ...base(), requetes: requetes(100, 5, 1) })).toEqual([])
    expect(evaluerAlertes({ ...base(), requetes: requetes(100, 30, 1) })[0]).toMatchObject({ gravite: 'critique', seuil: 20 })
  })
  it('IA en échec : hors indisponibles, minimum d\'appels', () => {
    const ia4 = (echecs: number, indisponibles = 0): Observations['ia'] => ({ ...base().ia, appels: 4 + indisponibles, echecs, indisponibles })
    expect(avec((o) => ({ ...o, ia: ia4(2) }))).toEqual(['ia_en_echec'])
    expect(avec((o) => ({ ...o, ia: ia4(1) }))).toEqual([])
    expect(avec((o) => ({ ...o, ia: { ...base().ia, appels: 10, echecs: 0, indisponibles: 10 } }))).toEqual([])
  })
  it('rendu en échec : avertissement, critique si tout échoue', () => {
    expect(evaluerAlertes({ ...base(), rendu: { ...base().rendu, generations: 5, echecs: 1 } })[0]?.gravite).toBe('avertissement')
    expect(evaluerAlertes({ ...base(), rendu: { ...base().rendu, generations: 3, echecs: 3 } })[0]?.gravite).toBe('critique')
    expect(evaluerAlertes({ ...base(), rendu: { ...base().rendu, generations: 2, echecs: 2 } })[0]?.gravite).toBe('avertissement')
  })
  it('index lent ou en échec', () => {
    const i = (issue: 'ok' | 'echec', dureeMs: number): Observations['index'] => ({ ...base().index, reconstructions: 1, derniere: { instant: T(1), objets: 1, dureeMs, issue } })
    expect(avec((o) => ({ ...o, index: i('ok', SEUILS_SANTE.reconstructionIndexMs + 1) }))).toEqual(['index_lent'])
    expect(avec((o) => ({ ...o, index: i('ok', SEUILS_SANTE.reconstructionIndexMs) }))).toEqual([])
    expect(avec((o) => ({ ...o, index: i('echec', 1) }))).toEqual(['index_en_echec'])
  })
  it('statut global', () => {
    expect(statutGlobal([])).toBe('ok')
    expect(statutGlobal([{ code: 'fenetre_tronquee', gravite: 'information' }])).toBe('ok')
    expect(statutGlobal([{ code: 'index_lent', gravite: 'avertissement' }])).toBe('degrade')
    expect(statutGlobal([{ code: 'index_lent', gravite: 'avertissement' }, { code: 'index_en_echec', gravite: 'critique' }])).toBe('critique')
    expect(CODES_ALERTE_SANTE).toContain('fenetre_tronquee')
  })
})

describe('schémas', () => {
  it('une mesure invalide est rejetée', () => {
    expect(EvenementObservabilite.safeParse({ type: 'requete', instant: 'hier', methode: 'GET', route: '/', statut: 200, dureeMs: 1 }).success).toBe(false)
    expect(EvenementObservabilite.safeParse({ type: 'requete', instant: T(1), methode: 'GET', route: '/', statut: 200, dureeMs: 1, url: '/x?y' }).success).toBe(false)
  })
  it('la vue vide est conforme à son schéma', () => {
    const vue = { instant: T(1), demarreLe: T(0), depuis: T(0), fenetreMin: 60, mesuresActives: true, assistantActif: false, statut: 'ok', alertes: [], observations: agreger([]) }
    expect(VueSante.safeParse(vue).success).toBe(true)
  })
})
