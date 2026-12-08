import { TypeObjet, type ContextePage } from '@cadre/domaine'
import { z } from 'zod'
import type { DepsExtensions } from '../extensions.ts'
import type { CasOutils } from './registre.ts'

/**
 * Contexte de page envoyé par le front (UX-E13-L1, F01) : ce que l'utilisateur a sous les yeux. **Déclaré ici** et réutilisé par la route
 * (une seule source). Jamais un texte libre de la page : le serveur le revalide (`revaliderContexte`) avant de le ranger et de le passer au
 * modèle comme donnée délimitée.
 */
export const ContextePageEntree = z.discriminatedUnion('page', [
  z.strictObject({ page: z.literal('fiche'), objet: z.string().max(40), onglet: z.string().max(30).optional() }),
  z.strictObject({ page: z.literal('liste'), type: TypeObjet, statut: z.string().max(40).optional(), filtres: z.record(z.string().max(40), z.string().max(80)).optional() }),
  z.strictObject({ page: z.literal('campagne'), campagne: z.string().max(20) }),
  z.strictObject({ page: z.literal('autre') }),
])
export type ContextePageEntree = z.infer<typeof ContextePageEntree>

/**
 * **BOUCHON du contrat (dev-back).** Revalide le contexte envoyé : `fiche` (ID parsé puis `lireFiche` avec l'identité ; inconnu, masqué ou
 * refusé : `ignore`), `liste` (filtres hors `COLONNES_LISTE[type]` retirés et listés dans `ignores`, `nombre` par `listerObjets`),
 * `campagne` (`CampagneId` parsé, Budget actif, exercice existant), `autre`. Un contexte invalide n'est **jamais une erreur** : `ignore`.
 * `null` : aucun contexte envoyé. Le bouchon ignore tout contexte envoyé (le plus sûr : rien n'est gardé ni passé au modèle).
 */
export const revaliderContexte = (
  _cas: Pick<CasOutils, 'lireFiche' | 'listerObjets'>,
  _deps: DepsExtensions,
  entree: ContextePageEntree | undefined,
): Promise<ContextePage | null> => Promise.resolve(entree === undefined ? null : { page: 'ignore' })
