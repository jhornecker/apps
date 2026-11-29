/** Configuration du BFF, lue depuis les variables `CADRE_*` (mêmes noms que l'API). Aucun secret n'apparaît dans une erreur. */
export type ConfigurationBff = {
  readonly urlPublique: string
  readonly emetteur: string
  readonly clientId: string
  readonly clientSecret: string
  readonly scopes: string
  readonly cleSession: string
  readonly dureeSessionS: number
  /** Cookie `Secure` dès que l'URL publique est en https. */
  readonly securise: boolean
}

type Env = Readonly<Record<string, string | undefined>>

export class ErreurConfigurationBff extends Error {}

const urlSure = (v: string): string | undefined => {
  try {
    const u = new URL(v)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
    return u.protocol === 'https:' || (local && u.protocol === 'http:') ? undefined : 'URL https attendue'
  } catch {
    return 'URL attendue'
  }
}

export const lireConfigurationBff = (env: Env): ConfigurationBff => {
  const manquants: string[] = []
  const invalides: string[] = []
  const lire = (nom: string, valider?: (v: string) => string | undefined, defaut?: string): string => {
    const brut = env[nom]?.trim()
    const v = brut === undefined || brut === '' ? defaut : brut
    if (v === undefined) {
      manquants.push(nom)
      return ''
    }
    const raison = valider?.(v)
    if (raison !== undefined) invalides.push(`${nom} invalide : ${raison}`)
    return v
  }
  const urlPublique = lire('CADRE_URL_PUBLIQUE', urlSure)
  const emetteur = lire('CADRE_OIDC_ISSUER', urlSure)
  const clientId = lire('CADRE_OIDC_CLIENT_ID')
  const clientSecret = lire('CADRE_OIDC_CLIENT_SECRET')
  const scopes = lire('CADRE_OIDC_SCOPES', undefined, 'openid profile email')
  const cleSession = lire('CADRE_SESSION_CLE', (v) => (v.length >= 32 ? undefined : 'au moins 32 caractères'))
  const duree = lire('CADRE_SESSION_DUREE', (v) => (/^\d+$/.test(v) && Number(v) >= 60 ? undefined : 'secondes, au moins 60'), '28800')
  if (manquants.length > 0 || invalides.length > 0) {
    throw new ErreurConfigurationBff(
      [
        'Configuration du BFF invalide, démarrage refusé.',
        ...(manquants.length > 0 ? [`Paramètres obligatoires manquants : ${manquants.join(', ')}.`] : []),
        ...invalides.map((i) => `${i}.`),
      ].join('\n'),
    )
  }
  return {
    urlPublique: urlPublique.replace(/\/+$/, ''),
    emetteur,
    clientId,
    clientSecret,
    scopes,
    cleSession,
    dureeSessionS: Number(duree),
    securise: urlPublique.startsWith('https:'),
  }
}
