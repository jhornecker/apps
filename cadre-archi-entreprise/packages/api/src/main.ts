import { ConfigurationComposee, ConfigurationEnv } from '@cadre/adaptateur-configuration'
import { creerVerificateurJetons } from '@cadre/adaptateur-identite'
import { ErreurDemarrage, lireConfiguration } from './configuration.ts'
import { creerServeur } from './serveur.ts'

try {
  const configuration = await lireConfiguration(new ConfigurationComposee([new ConfigurationEnv(process.env)]))
  const serveur = await creerServeur({
    authentifier: creerVerificateurJetons({
      emetteur: configuration.oidc.emetteur,
      audience: configuration.oidc.audience,
      claimGroupes: configuration.oidc.claimGroupes,
      groupes: configuration.groupes,
    }),
    debit: configuration.debit,
  })
  await serveur.listen({ host: configuration.hote, port: configuration.port })
  console.info(`api Cadre à l'écoute sur ${configuration.hote}:${String(configuration.port)}`)
} catch (e) {
  if (e instanceof ErreurDemarrage) {
    console.error(e.message)
    process.exit(1)
  }
  throw e
}
