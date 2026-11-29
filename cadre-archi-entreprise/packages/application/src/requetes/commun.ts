import { TYPES_OBJET, type DateIso, type Objet, type ObjetDuType, type TypeObjet } from '@cadre/domaine'
import type { DepotObjets } from '../ports/depot-objets.ts'
import type { Horloge } from '../ports/horloge.ts'
import type { Index, ResumeObjet } from '../ports/index-objets.ts'
import type { DepsSecurite } from '../securite/autoriser.ts'

/**
 * Dépendances d'une requête : l'index pour tout, l'identité pour le contrôle d'accès. Le dépôt n'est lu que pour
 * l'historique (date de passage d'un ADR à « proposé »), que l'index ne porte pas.
 */
export type DepsRequete = { index: Index; depot: DepotObjets; horloge: Horloge } & DepsSecurite

/** Tous les objets d'un type, relus dans l'index. */
export const tous = async <T extends TypeObjet>(index: Index, type: T, statut?: string): Promise<readonly ObjetDuType<T>[]> => {
  const objets: ObjetDuType<T>[] = []
  for (const r of await index.lister(type, statut === undefined ? {} : { statut })) {
    const o = await index.lire(r.id)
    if (o?.type === type) objets.push(o as ObjetDuType<T>)
  }
  return objets
}

export const resume = (o: Objet): ResumeObjet => ({ id: o.id, type: o.type, titre: o.titre, statut: o.statut })

export const JOUR_MS = 86_400_000
export const joursEntre = (a: DateIso, b: DateIso): number => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / JOUR_MS))

export const estType = (v: string): v is TypeObjet => (TYPES_OBJET as readonly string[]).includes(v)
