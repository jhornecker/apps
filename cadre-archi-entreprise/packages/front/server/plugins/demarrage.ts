import { ErreurConfigurationBff } from '../bff/config'

/** Refuse de démarrer si la configuration est incomplète : message clair, code de sortie 1. */
export default defineNitroPlugin(() => {
  try {
    useBff()
    useSessionEssai()
  } catch (e) {
    if (e instanceof ErreurConfigurationBff) {
      console.error(e.message)
      process.exit(1)
    }
    throw e
  }
})
