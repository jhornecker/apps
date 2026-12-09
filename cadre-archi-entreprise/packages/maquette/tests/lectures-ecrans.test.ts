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
]

describe('lectures des écrans Portefeuilles et Applications', () => {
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
    await expect(s.fetcher('/api/gabarits/collecte')).rejects.toMatchObject({ statusCode: 404, data: { erreur: { code: 'maquette_non_disponible' } } })
  })
})
