import { Objet } from '@cadre/domaine'
import jeu from './jeu.json'

/**
 * Objets du jeu fictif, lus par le schéma comme le fait le vrai adaptateur de fichiers : un champ omis au fichier prend sa valeur par défaut
 * (`depreciation` nul, UX-E42). Un objet que le schéma refuserait reste tel quel (le jeu est produit par le vrai lecteur, cela ne doit pas arriver).
 */
export const objetsDuJeu = (): Objet[] => (jeu.objets as unknown[]).map((brut) => {
  const lu = Objet.safeParse(brut)
  return lu.success ? lu.data : (brut as Objet)
})
