import { z } from 'zod'
import { MOTIF_CODE_CLIENT } from './descripteur.ts'

/**
 * Formats échangés entre le hub et le spawner par le registre (LLD § 2.4) : une seule définition, importée par les deux.
 *   - le hub dépose des DEMANDES : `<racine>/demandes/<horodatage>-<code>-<action>.json` ;
 *   - le spawner les traite (`veiller`), les range dans `demandes/traitees/` avec leur résultat, et remonte l'ÉTAT
 *     dans `<racine>/clients/<code>/etat.json`.
 * Aucun secret dans ces fichiers : seulement des noms, des états, des messages maîtrisés.
 */

export const ACTIONS_DEMANDE = ['creer', 'appliquer', 'arreter', 'demarrer', 'mettre-a-jour', 'sauvegarder', 'supprimer'] as const
export type ActionDemande = (typeof ACTIONS_DEMANDE)[number]

const MOTIF_VERSION = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/

export const schemaDemande = z.strictObject({
  version: z.literal(1),
  quand: z.iso.datetime(),
  code: z.string().regex(MOTIF_CODE_CLIENT),
  action: z.enum(ACTIONS_DEMANDE),
  /** Identifiant de l'opérateur qui a demandé (journal). */
  par: z.string().min(1).max(200),
  parametres: z
    .strictObject({
      /** `mettre-a-jour` : tag cible. */
      version: z.string().regex(MOTIF_VERSION).optional(),
      /** `supprimer` : le code retapé par l'opérateur (le spawner le compare une seconde fois). */
      confirmation: z.string().max(60).optional(),
    })
    .prefault({}),
})
export type Demande = z.output<typeof schemaDemande>

export const schemaResultat = z.strictObject({
  demande: schemaDemande.or(z.strictObject({ invalide: z.literal(true) })),
  debut: z.iso.datetime(),
  fin: z.iso.datetime(),
  statut: z.enum(['ok', 'echec']),
  /** Message maîtrisé (jamais de valeur de secret). */
  message: z.string().max(4000),
})
export type Resultat = z.output<typeof schemaResultat>

/** Horodatage triable au format `20261211T143200123Z` (millisecondes : l'ordre de dépôt est l'ordre lexicographique). */
export const horodatageDemande = (d: Date): string => d.toISOString().replace(/[-:]/g, '').replace('.', '')

export const nomFichierDemande = (d: Demande, maintenant: Date): string => `${horodatageDemande(maintenant)}-${d.code}-${d.action}.json`

export const ETATS_REMONTES = ['en-attente', 'actif', 'arrete', 'en-erreur'] as const
export const BRIQUES = ['front', 'api', 'rendu', 'mcp'] as const
export type NomBrique = (typeof BRIQUES)[number]
export const ETATS_BRIQUE = ['repond', 'ne-repond-pas', 'demarrage', 'arretee', 'desactivee', 'inconnu'] as const
export type EtatBriqueValeur = (typeof ETATS_BRIQUE)[number]

export const schemaEtat = z.strictObject({
  version: z.literal(1),
  code: z.string().regex(MOTIF_CODE_CLIENT),
  etat: z.enum(ETATS_REMONTES),
  pilote: z.enum(['compose', 'kubernetes', 'ecs']),
  version_installee: z.string(),
  mis_a_jour: z.iso.datetime(),
  briques: z.array(
    z.strictObject({
      nom: z.enum(BRIQUES),
      etat: z.enum(ETATS_BRIQUE),
      /** Depuis quand la brique est dans cet état. */
      depuis: z.iso.datetime().optional(),
      controle: z.iso.datetime(),
      /** Cause lisible quand la brique ne répond pas (événement ECS, raison du pod…) ; sans secret. */
      detail: z.string().max(400).optional(),
    }),
  ),
  derniere_sauvegarde: z.strictObject({ quand: z.iso.datetime(), fichier: z.string() }).optional(),
  derniere_erreur: z.strictObject({ quand: z.iso.datetime(), message: z.string().max(2000) }).optional(),
  /** Non mesuré par le spawner aujourd'hui : champ réservé. */
  disque_referentiel_octets: z.number().int().nonnegative().optional(),
})
export type Etat = z.output<typeof schemaEtat>
export type EtatBrique = Etat['briques'][number]
