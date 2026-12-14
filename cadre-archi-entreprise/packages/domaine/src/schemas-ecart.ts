import { libelleNormalise, type ContenuSchema, type ElementSchema, type ModeEchange, type RelationSchema } from './schemas.ts'

/** Champs d'une boîte dont le changement compte dans l'écart (jamais les positions). */
export type ChampBoite = 'nom' | 'type' | 'application' | 'technologies'
const CHAMPS_BOITE: readonly ChampBoite[] = ['nom', 'type', 'application', 'technologies']

export type BoiteNommee = { readonly cle: string; readonly nom: string }
export type FluxNomme = {
  readonly de: string
  readonly vers: string
  readonly deNom: string
  readonly versNom: string
  readonly libelle: string
  readonly technologie: string
  readonly mode: ModeEchange | null
}
export type EcartSchemas = {
  readonly boitesAjoutees: readonly BoiteNommee[]
  readonly boitesRetirees: readonly BoiteNommee[]
  readonly boitesModifiees: readonly (BoiteNommee & { readonly champs: readonly ChampBoite[] })[]
  readonly fluxAjoutes: readonly FluxNomme[]
  readonly fluxRetires: readonly FluxNomme[]
  readonly fluxModifies: readonly { readonly avant: FluxNomme; readonly apres: FluxNomme }[]
}

type Face = Pick<ContenuSchema, 'elements' | 'relations'>

const cleFlux = (r: Pick<RelationSchema, 'de' | 'vers' | 'libelle'>): string => `${r.de}>${r.vers}>${libelleNormalise(r.libelle)}`
const cleBoucle = (r: Pick<RelationSchema, 'de' | 'vers'>): string => `${r.de}>${r.vers}`

/**
 * Écart actuel → cible, fonction pure (rendue par la lecture, jamais stockée). Une boîte se reconnaît à sa clé ; un flux à son
 * couple (départ, arrivée, libellé normalisé). Un flux ajouté et un flux retiré de même départ et même arrivée forment un flux
 * modifié (premier trouvé, dans l'ordre des sources) ; un flux gardé dont la technologie ou le mode change l'est aussi.
 * Les positions ne comptent jamais.
 */
export const ecartSchemas = (actuel: Face, cible: Face): EcartSchemas => {
  const boitesActuel = new Map(actuel.elements.map((e) => [e.cle, e]))
  const boitesCible = new Map(cible.elements.map((e) => [e.cle, e]))
  const nommee = (e: ElementSchema): BoiteNommee => ({ cle: e.cle, nom: e.nom })
  const champsModifies = (a: ElementSchema, c: ElementSchema): ChampBoite[] => CHAMPS_BOITE.filter((champ) => a[champ] !== c[champ])

  const nomDans = (face: Face, cle: string): string => face.elements.find((e) => e.cle === cle)?.nom ?? cle
  const nomme = (face: Face, r: RelationSchema): FluxNomme => ({
    de: r.de, vers: r.vers, deNom: nomDans(face, r.de), versNom: nomDans(face, r.vers), libelle: r.libelle, technologie: r.technologie, mode: r.mode,
  })

  const fluxActuel = new Map<string, RelationSchema>()
  for (const r of actuel.relations) if (!fluxActuel.has(cleFlux(r))) fluxActuel.set(cleFlux(r), r)
  const fluxCible = new Map<string, RelationSchema>()
  for (const r of cible.relations) if (!fluxCible.has(cleFlux(r))) fluxCible.set(cleFlux(r), r)

  const fluxModifies: { avant: FluxNomme; apres: FluxNomme }[] = []
  const nouveaux: RelationSchema[] = []
  for (const [k, apres] of fluxCible) {
    const avant = fluxActuel.get(k)
    if (avant === undefined) nouveaux.push(apres)
    else if (avant.technologie !== apres.technologie || avant.mode !== apres.mode) fluxModifies.push({ avant: nomme(actuel, avant), apres: nomme(cible, apres) })
  }
  const anciens = [...fluxActuel].filter(([k]) => !fluxCible.has(k)).map(([, r]) => r)

  const appariesAvant = new Set<RelationSchema>()
  const fluxAjoutes: FluxNomme[] = []
  for (const apres of nouveaux) {
    const avant = anciens.find((r) => cleBoucle(r) === cleBoucle(apres) && !appariesAvant.has(r))
    if (avant === undefined) fluxAjoutes.push(nomme(cible, apres))
    else {
      appariesAvant.add(avant)
      fluxModifies.push({ avant: nomme(actuel, avant), apres: nomme(cible, apres) })
    }
  }

  return {
    boitesAjoutees: cible.elements.filter((e) => !boitesActuel.has(e.cle)).map(nommee),
    boitesRetirees: actuel.elements.filter((e) => !boitesCible.has(e.cle)).map(nommee),
    boitesModifiees: cible.elements.flatMap((c) => {
      const a = boitesActuel.get(c.cle)
      const champs = a === undefined ? [] : champsModifies(a, c)
      return champs.length === 0 ? [] : [{ ...nommee(c), champs }]
    }),
    fluxAjoutes,
    fluxRetires: anciens.filter((r) => !appariesAvant.has(r)).map((r) => nomme(actuel, r)),
    fluxModifies,
  }
}
