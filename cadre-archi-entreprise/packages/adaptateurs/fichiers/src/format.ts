import { err, ok, Objet, type Result } from '@cadre/domaine'
import { parse, stringify } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'

const DELIMITEUR = '---\n'

/** Texte du fichier : en-tête YAML (clés snake_case, ordre du schéma) puis corps markdown. */
export const serialiser = (objet: Objet): string => {
  const { corps, ...entete } = Objet.parse(objet)
  const yaml = stringify(versSnakeCase(entete), { schema: 'core', lineWidth: 0 })
  return `${DELIMITEUR}${yaml}${DELIMITEUR}${corps}`
}

/** Lit un fichier : sépare l'en-tête et le corps, convertit la casse, valide par le schéma du domaine. */
export const analyser = (texte: string): Result<Objet, string> => {
  const normalise = texte.replace(/\r\n/g, '\n')
  if (!normalise.startsWith(DELIMITEUR)) return err('en-tête manquant')
  const fin = normalise.indexOf(`\n${DELIMITEUR}`, DELIMITEUR.length - 1)
  const finVide = normalise.startsWith(`${DELIMITEUR}${DELIMITEUR}`)
  if (fin === -1 && !finVide) return err('en-tête non fermé')
  const yaml = finVide ? '' : normalise.slice(DELIMITEUR.length, fin + 1)
  const corps = finVide ? normalise.slice(DELIMITEUR.length * 2) : normalise.slice(fin + 1 + DELIMITEUR.length)
  let entete: unknown
  try {
    entete = parse(yaml, { schema: 'core' })
  } catch (e) {
    return err(`YAML invalide : ${e instanceof Error ? e.message : String(e)}`)
  }
  if (entete === null || typeof entete !== 'object' || Array.isArray(entete)) return err('en-tête vide ou invalide')
  const r = Objet.safeParse({ ...(versCamelCase(entete) as object), corps })
  if (!r.success) {
    const p = r.error.issues[0]
    return err(`${p?.path.join('.') ?? ''} : ${p?.message ?? 'invalide'}`)
  }
  return ok(r.data)
}
