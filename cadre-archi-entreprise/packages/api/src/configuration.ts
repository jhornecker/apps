/** Configuration minimale du socle ; le port `Configuration` complet arrive avec MVP-E04-F04. */
export type ConfigurationApi = {
  readonly hote: string
  readonly port: number
  readonly racineReferentiel: string
}

export const lireConfiguration = (env: Readonly<Record<string, string | undefined>>): ConfigurationApi => {
  const port = Number(env['CADRE_API_PORT'] ?? '4000')
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('CADRE_API_PORT invalide')
  }
  return {
    hote: env['CADRE_API_HOTE'] ?? '127.0.0.1',
    port,
    racineReferentiel: env['CADRE_REFERENTIEL'] ?? './referentiel-local',
  }
}
