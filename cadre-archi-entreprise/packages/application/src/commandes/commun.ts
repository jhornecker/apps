import {
  err,
  ok,
  Objet,
  schemaIdDuType,
  typeDepuisId,
  verifierCoherence,
  PREFIXE_PAR_TYPE,
  type Adr,
  type ErreurMetier,
  type ObjetDuType,
  type ObjetId,
  type Result,
  type TypeObjet,
} from '@cadre/domaine'
import type { DepotObjets, ErreurStockage } from '../ports/depot-objets.ts'
import type { Horloge } from '../ports/horloge.ts'
import type { Index } from '../ports/index-objets.ts'
import type { DepsSecurite } from '../securite/autoriser.ts'

export type ErreurCommande = ErreurMetier | ErreurStockage

/** Dépendances d'une commande : écrit dans le dépôt, met l'index à jour, contrôle l'accès. */
export type DepsEcriture = { depot: DepotObjets; index: Index; horloge: Horloge } & DepsSecurite

export const validation = (chemin: string, detail: string): ErreurMetier => ({ code: 'validation', chemin, detail })

/** Lit un objet du type attendu ; l'ID est validé par son motif avant toute lecture. */
export const charger = async <T extends TypeObjet>(
  depot: DepotObjets,
  id: string,
  type: T,
): Promise<Result<ObjetDuType<T>, ErreurCommande>> => {
  const valide = schemaIdDuType(type).safeParse(id)
  if (!valide.success) return err(validation('id', 'id_invalide'))
  const lu = await depot.lire(valide.data as ObjetId)
  if (!lu.ok) return lu
  return lu.valeur.type === type ? ok(lu.valeur as ObjetDuType<T>) : err({ code: 'objet_introuvable', id })
}

/** ADR du référentiel, pour les règles de cohérence (initiative décidée, NC acceptée). */
export const adrsCourants = async (depot: DepotObjets): Promise<readonly Adr[]> =>
  (await depot.lister('adr')).filter((o): o is Adr => o.type === 'adr')

/**
 * Enregistre un objet : schéma zod, cohérence du domaine (avec les ADR courants), liens vers des objets existants,
 * puis écriture et indexation. `modifieLe` et `modifiePar` viennent de l'horloge et de l'identité, jamais de l'appelant.
 */
export const enregistrer = async (deps: DepsEcriture, candidat: object, auteur: string): Promise<Result<Objet, ErreurCommande>> => {
  const lu = Objet.safeParse({ ...candidat, modifieLe: deps.horloge.aujourdhui(), modifiePar: auteur })
  if (!lu.success) {
    const [probleme] = lu.error.issues
    return err(validation(probleme?.path.join('.') ?? '', probleme?.message ?? 'invalide'))
  }
  const objet = lu.data
  const coherent = verifierCoherence(objet, { adrs: await adrsCourants(deps.depot) })
  if (!coherent.ok) return coherent
  for (const lien of objet.liens) {
    const cible = await deps.depot.lire(lien.cible)
    if (!cible.ok) return err({ code: 'objet_introuvable', id: lien.cible })
  }
  const ecrit = await deps.depot.ecrire(objet, auteur)
  if (ecrit.ok) await deps.index.indexer(ecrit.valeur)
  return ecrit
}

const NOMBRE = /(\d+)$/

/** Prochain ID d'un type : plus grand numéro existant + 1, au gabarit `<préfixe>-<n>` (largeur du motif d'ID). */
export const prochainId = async (depot: DepotObjets, type: Exclude<TypeObjet, 'revue' | 'regle'>): Promise<string> => {
  let max = 0
  for (const o of await depot.lister(type)) max = Math.max(max, Number(NOMBRE.exec(o.id)?.[1] ?? 0))
  const largeur = type === 'gap' || type === 'enjeu' ? 2 : 3
  return `${PREFIXE_PAR_TYPE[type]}-${String(max + 1).padStart(largeur, '0')}`
}

export const typeDe = (id: string): TypeObjet | null => typeDepuisId(id)

/** Statuts finals d'une initiative : plus aucune modification. */
export const refuserSiFinal = (objet: { id: string; statut: string }, finals: readonly string[]): Result<null, ErreurMetier> =>
  finals.includes(objet.statut) ? err({ code: 'etat_incompatible', id: objet.id, statut: objet.statut }) : ok(null)
