import Fastify, { type FastifyInstance } from 'fastify'

export const creerServeur = (): FastifyInstance => {
  const serveur = Fastify({ logger: false })
  serveur.get('/sante', async () => ({ statut: 'ok' as const }))
  return serveur
}
