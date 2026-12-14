import { err, ok, erreursSchema, SourceSchema, type IniId, type NiveauSchema, type Result } from '@cadre/domaine'
import { versOctets, versTexte } from './utf8.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'

/** Nom des pièces jointes d'un schéma : un schéma par niveau et par initiative (régénérer remplace). */
export const nomPptxSchema = (niveau: NiveauSchema, ini: IniId | string): string => `schema-${niveau}-${ini}.pptx`
export const nomSourceSchema = (niveau: NiveauSchema, ini: IniId | string): string => `schema-${niveau}-${ini}.source.md`
/** Source de la face cible d'un niveau (sans pptx). */
export const nomCibleSchema = (niveau: NiveauSchema, ini: IniId | string): string => `schema-${niveau}-${ini}.cible.source.md`
/** Nom du fichier source d'une face. */
export const nomSourceFace = (niveau: NiveauSchema, ini: IniId | string, face: SourceSchema['face']): string =>
  face === 'cible' ? nomCibleSchema(niveau, ini) : nomSourceSchema(niveau, ini)

/** Plafond de la source relue (fichier modifiable à la main : donnée non fiable). */
export const TAILLE_MAX_SOURCE = 200_000


/** Source en markdown : un titre et un bloc `json`, lisible et modifiable à la main. */
export const sourceVersMarkdown = (source: SourceSchema): Uint8Array =>
  versOctets(`# ${source.titre.replaceAll(/[\r\n]+/g, ' ')}\n\nSource du schéma ${source.niveau.toUpperCase()} (régénérable) :\n\n\`\`\`json\n${JSON.stringify(source, null, 2)}\n\`\`\`\n`)

/** Relit une source : JSON dans le premier bloc `json`, revalidé par zod et par les règles du domaine. */
export const sourceDepuisMarkdown = (octets: Uint8Array, niveau: NiveauSchema, face: SourceSchema['face'] = 'actuel'): Result<SourceSchema, ErreurCommande> => {
  if (octets.byteLength > TAILLE_MAX_SOURCE) return err(validation('source', 'source_invalide'))
  const bloc = /```json\n([\s\S]*?)\n```/.exec(versTexte(octets))
  if (bloc?.[1] === undefined) return err(validation('source', 'source_invalide'))
  let brut: unknown
  try {
    brut = JSON.parse(bloc[1])
  } catch {
    return err(validation('source', 'source_invalide'))
  }
  const lu = SourceSchema.safeParse(brut)
  if (!lu.success || lu.data.niveau !== niveau || lu.data.face !== face || erreursSchema(lu.data.niveau, lu.data).length > 0) return err(validation('source', 'source_invalide'))
  // Un fichier d'avant n'a pas de genèse : la première version est celle que le fichier dit (origine et date de génération).
  return ok(lu.data.genese === null ? { ...lu.data, genese: { origine: lu.data.origine, le: lu.data.genereLe } } : lu.data)
}
