import { err, ok, type Result } from '@cadre/domaine'
import type { Configuration } from '../ports/configuration.ts'
import { Secret } from '../securite/secret.ts'

export type DefParametre = {
  readonly nom: string
  readonly obligatoire?: boolean
  readonly secret?: boolean
  readonly defaut?: string
  /** Retourne un code de raison (sans la valeur) si elle est invalide. */
  readonly valider?: (valeur: string) => string | undefined
}

/** Anomalies de configuration : noms et raisons seulement, jamais une valeur. */
export type ErreurConfiguration = {
  readonly code: 'configuration_invalide'
  readonly manquants: readonly string[]
  readonly invalides: readonly { readonly nom: string; readonly raison: string }[]
}

export type Parametres = {
  texte(nom: string): string
  optionnel(nom: string): string | undefined
  secret(nom: string): Secret
}

/** Lit un lot de paramètres et retourne **toutes** les anomalies d'un coup. */
export const lireParametres = async (
  configuration: Configuration,
  defs: readonly DefParametre[],
): Promise<Result<Parametres, ErreurConfiguration>> => {
  const valeurs = new Map<string, string | Secret>()
  const manquants: string[] = []
  const invalides: { nom: string; raison: string }[] = []
  for (const def of defs) {
    const brut = (await configuration.lire(def.nom)) ?? def.defaut
    if (brut === undefined) {
      if (def.obligatoire === true) manquants.push(def.nom)
      continue
    }
    const raison = def.valider?.(brut)
    if (raison !== undefined) {
      invalides.push({ nom: def.nom, raison })
      continue
    }
    valeurs.set(def.nom, def.secret === true ? new Secret(brut) : brut)
  }
  if (manquants.length > 0 || invalides.length > 0) {
    return err({ code: 'configuration_invalide', manquants, invalides })
  }
  const lire = (nom: string): string | Secret => {
    const v = valeurs.get(nom)
    if (v === undefined) throw new Error(`paramètre non déclaré ou absent : ${nom}`)
    return v
  }
  return ok({
    texte: (nom) => {
      const v = lire(nom)
      if (v instanceof Secret) throw new Error(`${nom} est un secret : utiliser secret()`)
      return v
    },
    optionnel: (nom) => {
      const v = valeurs.get(nom)
      return typeof v === 'string' ? v : undefined
    },
    secret: (nom) => {
      const v = lire(nom)
      if (!(v instanceof Secret)) throw new Error(`${nom} n'est pas un secret`)
      return v
    },
  })
}

/** Message de démarrage lisible, sans aucune valeur. */
export const decrireErreurConfiguration = (e: ErreurConfiguration): string =>
  [
    'Configuration invalide, démarrage refusé.',
    ...(e.manquants.length > 0 ? [`Paramètres obligatoires manquants : ${e.manquants.join(', ')}.`] : []),
    ...e.invalides.map((i) => `Paramètre ${i.nom} invalide : ${i.raison}.`),
  ].join('\n')
