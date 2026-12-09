import type { OutilChat } from './outils-chat.ts'
import { preparerSource } from './tableau/preparer.ts'
import { EntreePreparerMasseSource } from './tableau/schemas.ts'

/**
 * `preparer_masse_source` (UX-E13-L5) : met à jour plusieurs objets depuis un **tableau** (texte collé, classeur xlsx, csv). N'écrit RIEN.
 *
 * Le corps est dans `tableau/preparer.ts` (LLD § 4 à 8) :
 * - droits : `autoriser(deps, 'preparerMasseSource', …)` puis, par ligne, les droits de la commande de chaque champ (comme `proposer_masse`) ;
 * - aucune fuite : une ligne dont l'objet n'est pas visible par l'utilisateur est traitée comme **absente** (`sans_correspondance`), jamais « refusée » ;
 * - le modèle `colonnes_source` ne reçoit que des en-têtes et des profils (`EntreeColonnesSource`), jamais une cellule ;
 * - formules : seule la valeur calculée par Excel est lue (`lire(octets, { formules: 'valeur_en_cache' })`) ;
 * - le résultat rendu au modèle ne porte que des comptes et des codes (aucun titre, aucune valeur de cellule, aucun jeton).
 */
export const preparerMasseSource: OutilChat = {
  nom: 'preparer_masse_source',
  description:
    "Prépare la mise à jour de plusieurs objets depuis un TABLEAU : texte collé dans un message, classeur xlsx ou csv déposé. N'écrit RIEN. Désigne la source, ne la recopie JAMAIS : source = { genre: \"texte_colle\", message: 0 } ou { genre: \"document\", fichier: \"F1\" }. type : seulement si l'utilisateur l'a nommé. champs : seulement si l'utilisateur a nommé des champs. lecture : l'identifiant TAB-n d'une lecture déjà faite (réponse à une question). Un fichier d'arbitrage redéposé se désigne comme tout document ({ genre: \"document\", fichier: \"F2\" }) : le système le reconnaît à son contenu, avec ou sans lecture. Le système lit le tableau, associe les colonnes aux champs, vérifie chaque ligne avec les droits de l'utilisateur, pose lui-même les questions et montre une carte ; l'utilisateur confirme. Une seule demande à la fois ; ne rappelle pas l'outil après la carte.",
  entree: EntreePreparerMasseSource,
  action: 'preparerMasseSource',
  async executer(ctx, brut) {
    return preparerSource(ctx, brut as EntreePreparerMasseSource)
  },
}

export const OUTILS_MASSE_SOURCE: readonly OutilChat[] = [preparerMasseSource]
