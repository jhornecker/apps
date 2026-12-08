import { err, type ErreurMetier, type Result } from '@cadre/domaine'
import type { Classeur, LecteurClasseur, OptionsLecture } from '@cadre/application'

/**
 * Lecteur csv (UX-E13-L5, F09) : un tableau lu **comme du texte**, jamais interprété (aucune cellule n'est évaluée, aucune formule : `=1+1` reste le texte `=1+1`).
 * Une seule feuille, rendue en `Classeur`. UTF-8 strict d'abord, Windows-1252 sinon (A8) ; séparateur `;`, `,`, tabulation ou `|` choisi par le code ; 2 000 lignes et
 * 100 colonnes au plus (les limites du lecteur xlsx).
 * **Bouchon du contrat** : le corps est écrit par dev-back ; en attendant, tout fichier est refusé (`import_refuse`, `format`).
 */
export class LecteurCsv implements LecteurClasseur {
  lire(octets: Uint8Array, options?: OptionsLecture): Result<Classeur, ErreurMetier> {
    void octets
    void options
    return err({ code: 'import_refuse', raison: 'format' })
  }
}
