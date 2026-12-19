import type { changerStatut } from '../../commandes/changer-statut.ts'
import type { modifierObjet } from '../../commandes/modifier-objet.ts'
import type { definirPriorite } from '../../commandes/priorite.ts'
import type { modifierRegle, mettreAJourApplication } from '../../commandes/referentiel.ts'
import type { noterValeur } from '../../commandes/valeur.ts'
import type { definirDemarrage, definirRunInitiative, definirSousEnveloppes, definirStatutBudget, definirTransversesInitiative } from '../../commandes/budget-initiative.ts'
import type { chiffrerInitiative } from '../../commandes/chiffrage-wizard.ts'
import type { enregistrerLots } from '../../commandes/lots-wizard.ts'
import type { modulerTrimestres } from '../../commandes/consomme.ts'
import type { changerStatutLot, modifierLot } from '../../commandes/lots.ts'
import type { creerPortefeuille } from '../../commandes/creer-portefeuille.ts'

/**
 * Les commandes par lesquelles passe toute saisie de l'assistant (`COMMANDES_SAISIE`), appelées avec l'identité et les droits de
 * l'utilisateur. Structurel (comme `CasCreation`) : la composition les fournit, sans importer `composition.ts` (pas de cycle).
 * Chaque clé est le nom de l'action de la matrice des droits et du use case.
 */
export type CasSaisie = {
  modifierObjet: ReturnType<typeof modifierObjet>
  modifierRegle: ReturnType<typeof modifierRegle>
  mettreAJourApplication: ReturnType<typeof mettreAJourApplication>
  definirPriorite: ReturnType<typeof definirPriorite>
  noterValeur: ReturnType<typeof noterValeur>
  definirSousEnveloppes: ReturnType<typeof definirSousEnveloppes>
  definirRunInitiative: ReturnType<typeof definirRunInitiative>
  definirDemarrage: ReturnType<typeof definirDemarrage>
  definirStatutBudget: ReturnType<typeof definirStatutBudget>
  changerStatut: ReturnType<typeof changerStatut>
  modifierLot: ReturnType<typeof modifierLot>
  changerStatutLot: ReturnType<typeof changerStatutLot>
  definirTransversesInitiative: ReturnType<typeof definirTransversesInitiative>
  modulerTrimestres: ReturnType<typeof modulerTrimestres>
  chiffrerInitiative: ReturnType<typeof chiffrerInitiative>
  enregistrerLots: ReturnType<typeof enregistrerLots>
}

/**
 * Écritures faites **avant** les commandes de la saisie, à la confirmation (UX-E13-L2) : la création d'une valeur paramétrée retenue par
 * une correspondance. Structurel comme `CasSaisie` ; le rôle est contrôlé par la commande (`creerPortefeuille` : architecte).
 */
export type CasPrealables = { creerPortefeuille: ReturnType<typeof creerPortefeuille> }
