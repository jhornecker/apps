import { Criticite, NiveauCompletude, NiveauContournements, NiveauDette, NiveauSatisfaction, NiveauStabilite } from '@cadre/domaine'
import type { Colonne, FeuilleGabarit } from './gabarits.ts'

// Classeur de notation du parc (UX-E10-F14, LLD docs/lld/UX-E10-F14.md N14-1, N14-2) : une ligne par application non décommissionnée.
// Codes neutres dans les cellules ; les colonnes en lecture seule sont écrites à l'export et ignorées à l'import.

const col = (cle: string, genre: Colonne['genre'], extra: Partial<Colonne> = {}): Colonne => ({ cle, genre, obligatoire: false, ...extra })
const code = (cle: string, valeurs: readonly string[]): Colonne => col(cle, 'code', { valeurs })

export const FEUILLE_NOTATION = {
  nom: 'notation',
  type: 'application',
  colonnes: [
    col('id', 'id', { obligatoire: true }), col('titre', 'texte', { lectureSeule: true }),
    code('criticite', Criticite.options), col('utilisateurs', 'entier'),
    code('dette', NiveauDette.options), code('stabilite', NiveauStabilite.options), code('completude', NiveauCompletude.options),
    code('satisfaction', NiveauSatisfaction.options), code('contournements', NiveauContournements.options),
    col('architecture', 'entier'), col('sante', 'entier'), col('adequation', 'entier'), col('motif', 'texte'), col('avis_fonctionnel', 'texte'), col('avis_technique', 'texte'),
    col('time', 'texte', { lectureSeule: true }), col('revue', 'texte', { lectureSeule: true }),
  ],
} as const satisfies FeuilleGabarit

export const COLONNES_NOTATION: readonly string[] = FEUILLE_NOTATION.colonnes.map((c) => c.cle)
/** Colonnes lues à l'import (ni l'ID, ni les colonnes en lecture seule). */
export const COLONNES_IMPORTEES = FEUILLE_NOTATION.colonnes.filter((c): c is Colonne => !('lectureSeule' in c) && c.cle !== 'id').map((c) => c.cle)
