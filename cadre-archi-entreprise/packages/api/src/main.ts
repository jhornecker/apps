import { ConfigurationComposee, ConfigurationEnv } from '@cadre/adaptateur-configuration'
import { ErreurDemarrage, lireConfiguration } from './configuration.ts'
import { creerServeur } from './serveur.ts'

try {
  const configuration = await lireConfiguration(new ConfigurationComposee([new ConfigurationEnv(process.env)]))
  const serveur = creerServeur()
  await serveur.listen({ host: configuration.hote, port: configuration.port })
  console.info(`api Cadre à l'écoute sur ${configuration.hote}:${String(configuration.port)}`)
} catch (e) {
  if (e instanceof ErreurDemarrage) {
    console.error(e.message)
    process.exit(1)
  }
  throw e
}
