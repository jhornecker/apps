import { COMPLEMENTS_CREATION, type ChangementNormalise, type TypeObjet, type TypeSaisie } from '@cadre/domaine'

/** Champs à poser **après** la création (UX-E13-L2, RG-CRE-03) : ils ont leur commande dédiée et ne sont pas dans la liste blanche de création. */
export const champsComplements = (type: TypeObjet): readonly string[] => COMPLEMENTS_CREATION[type as TypeSaisie] ?? []

/**
 * Sépare les champs normalisés d'un objet : ceux que la commande de création accepte, et les compléments (`priorite`, `demarrage` d'une initiative),
 * rejoués par leurs commandes une fois l'objet créé. Pure.
 */
export const separerComplements = <V>(type: TypeObjet, champs: Readonly<Record<string, V>>): { readonly champs: Record<string, V>; readonly complements: ChangementNormalise[] } => {
  const liste = champsComplements(type)
  const restants: Record<string, V> = {}
  const complements: ChangementNormalise[] = []
  for (const [nom, valeur] of Object.entries(champs)) {
    if (liste.includes(nom)) complements.push({ champ: nom, valeur: valeur as ChangementNormalise['valeur'] })
    else restants[nom] = valeur
  }
  return { champs: restants, complements }
}
