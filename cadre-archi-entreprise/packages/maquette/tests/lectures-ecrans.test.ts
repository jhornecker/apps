import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

/**
 * Lectures (GET) des écrans Portefeuilles et Applications : session, liste, carte TIME, fiche et chacun de ses onglets.
 * Aucune ne doit tomber dans le repli « maquette_non_disponible » : ce repli est réservé aux routes délibérément non simulées, jamais à une panne
 * (adaptateur oublié dans la composition, route absente). Toute autre erreur fait échouer le test.
 */
const LECTURES = [
  '/api/moi',
  '/api/extensions',
  // Portefeuilles
  '/api/portefeuilles',
  '/api/objets?type=initiative',
  // Applications : carte TIME et liste
  '/api/notation/carte-time',
  '/api/objets?type=application',
  '/api/objets?type=application&statut=cible',
  // Fiche application et ses onglets (synthèse, notation, évaluations, commentaires et documents lus dans la fiche, historique)
  '/api/objets/APP-001',
  '/api/objets/INI-001/alertes',
  '/api/objets/APP-001/historique',
  '/api/objets/APP-001/historique?canal=assistant',
  '/api/objets/INI-001/dependances',
  '/api/applications/APP-001/notation/synthese',
  '/api/applications/APP-001/notation/onglet',
  '/api/applications/APP-001/evaluations/onglet',
  '/api/references?texte=app&types=application&limite=8',
  // Initiatives et Lots : liste, vue Lots, vue Portefeuilles, fiche et chacun de ses onglets
  '/api/objets?type=initiative&statut=en_instruction',
  '/api/lots',
  '/api/objets/INI-001',
  '/api/objets/INI-004/lots',
  '/api/objets/INI-007/dependances',
  '/api/dependances/non-tenues',
  '/api/objets/INI-001/validation',
  '/api/objets/INI-001/valeur/apercu',
  '/api/objets/INI-001/historique',
  '/api/objets/INI-001/alertes',
  '/api/jurisprudence/INI-001',
  '/api/schemas/INI-001/c1',
  '/api/schemas/INI-001/c2',
  '/api/references?texte=ini&types=initiative&limite=8',
  // Instances : agenda de toutes les séances (calendrier) et échéances des 30 prochains jours
  '/api/agenda',
  '/api/agenda/echeances',
  '/api/objets?type=instance',
  // Adhérences : la matrice (chaque portée), la liste et le paramétrage
  '/api/adherences/matrice?portee=adherentes',
  '/api/adherences/matrice?portee=non_qualifiees',
  '/api/adherences/matrice?portee=en_difficulte',
  '/api/adherences/matrice?portee=toutes',
  '/api/adherences/matrice?portee=adherentes&portefeuilles=finance&priorites=p1,p2',
  '/api/adherences',
  '/api/adherences/parametrage',
  '/api/adherences/ordre',
]

describe('lectures des écrans Portefeuilles, Applications, Initiatives et Lots, Instances, Adhérences', () => {
  it.each(LECTURES)('%s ne tombe pas dans le repli « non disponible »', async (url) => {
    const s = creerFauxServeur()
    const reponse = await s.fetcher(url).then(
      (corps) => ({ ok: true as const, corps }),
      (e: unknown) => ({ ok: false as const, e: e as { statusCode: number; data: { erreur: { code: string } } } }),
    )
    if (!reponse.ok) expect.fail(`${url} : ${reponse.e.statusCode} ${JSON.stringify(reponse.e.data)}`)
    expect(reponse.corps).toBeDefined()
  })

  it('une panne d’adaptateur n’est pas masquée en « non disponible » : seule une absence déclarée l’est', async () => {
    const s = creerFauxServeur()
    // Adaptateur délibérément absent (gabarits xlsx) : annoncé comme non disponible.
    // Écritures délibérément non simulées (rendu, schémas) : même réponse, par la liste explicite et non par une exception masquée.
    await expect(s.fetcher('/api/commandes/genererDossier', { method: 'POST', body: { initiative: 'INI-001', format: 'pptx' } })).rejects.toMatchObject({ statusCode: 404, data: { erreur: { code: 'maquette_non_disponible' } } })
    await expect(s.fetcher('/api/gabarits/collecte')).rejects.toMatchObject({ statusCode: 404, data: { erreur: { code: 'maquette_non_disponible' } } })
  })
})

describe('écran Instances : le jeu fictif montre des séances utiles, jouées par les vraies commandes', () => {
  type Echeances = { aujourdhui: string; jusquau: string; seances: { id: string; date: string; decisions: unknown[] }[] }
  it('plusieurs séances la semaine du jour de la maquette, dans le mois et dans les 30 jours, avec des décisions inscrites', async () => {
    const s = creerFauxServeur()
    const e = (await s.fetcher('/api/agenda/echeances')) as Echeances
    expect(e.aujourdhui).toBe('2026-11-29')
    expect(e.jusquau).toBe('2026-12-29')
    const semaine = e.seances.filter((x) => x.date >= '2026-11-30' && x.date <= '2026-12-04')
    expect(semaine.length).toBeGreaterThanOrEqual(4)
    expect(e.seances.length).toBeGreaterThanOrEqual(8)
    expect(e.seances.filter((x) => x.decisions.length > 0).length).toBeGreaterThanOrEqual(5)
    expect(e.seances.every((x) => x.date >= e.aujourdhui && x.date <= e.jusquau)).toBe(true)
    const agenda = (await s.fetcher('/api/agenda')) as { seances: { date: string; statut: string }[] }[]
    const novembre = agenda.flatMap((a) => a.seances).filter((x) => x.date.startsWith('2026-11'))
    expect(novembre.length).toBeGreaterThanOrEqual(4)
    expect(novembre.every((x) => x.statut === 'close')).toBe(true)
  })
})
