import { z } from 'zod'
import { TypeObjet } from './id.ts'
import { Instant } from './temps.ts'
import { FamilleListe } from './catalogue-saisie.ts'
import { CodeParametre } from './codes.ts'
import { IdCorrespondance } from './conversation-base.ts'

// --- Correspondance d'une valeur inconnue (UX-E13-L2, F04) -------------------------------------------------------

/** Ce que l'utilisateur choisit : une valeur existante (code), la création de la valeur saisie, ou aucune des deux (le champ ne change pas). */
export const ChoixCorrespondance = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('existante'), code: z.string().max(60) }),
  z.strictObject({ genre: z.literal('creer') }),
  z.strictObject({ genre: z.literal('aucune') }),
])
export type ChoixCorrespondance = z.infer<typeof ChoixCorrespondance>

/**
 * Une valeur dite par l'utilisateur (ou lue dans une source) qui n'a **aucune** correspondance : question posée **par le code**, choix retenu par
 * le code. Rangée dans la conversation ; s'applique à toute proposition suivante de la conversation sur le même type, le même champ et la même
 * valeur (comparée sans casse, accents ni ponctuation). Jamais dans le référentiel.
 */
export const CorrespondanceValeur = z.strictObject({
  id: IdCorrespondance,
  type: z.union([TypeObjet, z.literal('lot')]),
  champ: z.string().max(60),
  /** La valeur telle qu'elle a été dite : une donnée, affichée échappée, jamais une instruction. */
  brut: z.string().min(1).max(200),
  famille: FamilleListe,
  parametre: z.enum(['portefeuilles', 'origines']).nullable(),
  /**
   * Objet visé par la saisie : un objet **visible** (`id` et `titre` lus), ou, pour une création, l'objet proposé (`id` nul, `titre` de la proposition).
   * Un `id` nul dit à l'écran que la question vient d'une création.
   */
  objet: z.strictObject({ type: z.union([TypeObjet, z.literal('lot')]), id: z.string().max(40).nullable(), titre: z.string().max(500).nullable() }),
  /**
   * La valeur la plus proche, calculée par le code, toujours parmi `existantes` (en tête). Liste fixe : proximité du code (RG-COR-03, 04) ;
   * liste paramétrable : rapprochement lexical avec seuil (D1), nulle si rien n'est proche : jamais choisie par le modèle (RG-ASS-11).
   */
  proche: z.string().max(60).nullable(),
  /**
   * Codes existants proposés au choix, 100 au plus. Liste paramétrable : ordre alphabétique des libellés ; liste fixe : ordre de l'énumération ;
   * la valeur proche en tête. `nombre` : initiatives **visibles** de l'utilisateur qui portent la valeur (portefeuille, origine) ; nul pour une
   * liste fixe et pour un type autre qu'initiative.
   */
  existantes: z.array(z.strictObject({ code: z.string().max(60), nombre: z.number().int().min(0).nullable() })).max(100),
  /** Paramétrable seulement : la création est-elle offerte, avec quel code et quel libellé, sinon pourquoi. Liste fixe : nulle. */
  creation: z.strictObject({
    possible: z.boolean(),
    raison: z.enum(['non_autorise', 'sans_commande', 'parametrage_non_modifiable', 'libelle_invalide']).nullable(),
    code: CodeParametre.nullable(),
    libelle: z.string().max(120).nullable(),
  }).nullable(),
  /** Lignes concernées : 1 en L2 (une consigne, un objet) ; F08, F09 regroupent par valeur. */
  occurrences: z.number().int().min(1).max(2000),
  statut: z.enum(['en_attente', 'retenue', 'refusee', 'remplacee']),
  choix: ChoixCorrespondance.nullable(),
  creeLe: Instant,
})
export type CorrespondanceValeur = z.infer<typeof CorrespondanceValeur>
