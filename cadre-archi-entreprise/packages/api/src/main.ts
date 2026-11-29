import { lireConfiguration } from './configuration.ts'
import { creerServeur } from './serveur.ts'

const configuration = lireConfiguration(process.env)
const serveur = creerServeur()
await serveur.listen({ host: configuration.hote, port: configuration.port })
console.info(`api Cadre à l'écoute sur ${configuration.hote}:${String(configuration.port)}`)
