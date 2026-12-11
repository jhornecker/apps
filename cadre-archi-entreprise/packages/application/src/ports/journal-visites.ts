import type { DateIso, ErreurMetier, Result, VisiteUtilisateur } from '@cadre/domaine'

/**
 * Journal des visites du Flash (LLD flash-profil 2.5) : `parametrage/visites.json`. `lire` rend les visites d'une personne (`null` si elle n'a jamais été notée) ;
 * un fichier invalide donne une erreur (jamais « aucune visite » silencieux). `noter` applique `noterVisite` du domaine dans la file d'écriture ; un fichier
 * invalide n'est jamais écrasé.
 */
export interface JournalVisites {
  lire(utilisateur: string): Promise<Result<VisiteUtilisateur | null, ErreurMetier>>
  noter(utilisateur: string, jour: DateIso): Promise<Result<VisiteUtilisateur, ErreurMetier>>
}
