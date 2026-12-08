import { ConvId, err, IdProposition, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { DepsChat } from '../chat/deps.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { construireArbitrage } from '../chat/tableau/arbitrage.ts'
import { TEXTES_ARBITRAGE_FR } from '../chat/tableau/textes-arbitrage.ts'

export const EntreeTelechargerArbitrage = z.strictObject({ id: ConvId, proposition: IdProposition })
export type EntreeTelechargerArbitrage = z.input<typeof EntreeTelechargerArbitrage>

/** Le classeur d'arbitrage : octets xlsx et nom de fichier, **servis** par le serveur (le client ne construit rien). */
export type FichierArbitrage = { readonly nom: string; readonly octets: Uint8Array }

/**
 * Le fichier d'arbitrage d'une masse depuis une source (UX-E13-L5, LLD § 7) : **ses lignes à problème seulement**, rien d'autre.
 *
 * Contrat (le corps est écrit par dev-back) :
 * - droits : `autoriser(deps, 'telechargerArbitrage', id)` ; la conversation d'un autre utilisateur est **introuvable**, sans autre indice ;
 * - la proposition doit être une masse de genre `source` avec `fichierDisponible` vrai, sinon `proposition_incoherente` ;
 * - le classeur est écrit par `EcrivainClasseur.ecrire(classeur, miseEnForme)` avec les textes de `TEXTES_ARBITRAGE_FR` ; les libellés de problème (`aProbleme`)
 *   ne sortent que dans ce fichier, jamais dans une vue ;
 * - toute cellule texte qui commence par `=`, `+`, `-` ou `@` est préfixée (aucune injection de formule).
 *
 * Bouchon du contrat : après le droit, la validation de l'entrée et le contrôle propriétaire (déjà posés), rend un classeur **vide** (zéro octet) au nom du fichier. Le back remplace ce
 * corps ; en attendant, la route ne doit pas être exposée comme livrée.
 */
export const telechargerArbitrage =
  (deps: DepsChat) =>
  async (entree: EntreeTelechargerArbitrage): Promise<Result<FichierArbitrage, ErreurCommande>> => {
    const acces = autoriser(deps, 'telechargerArbitrage', entree.id)
    if (!acces.ok) return acces
    const lue = EntreeTelechargerArbitrage.safeParse(entree)
    if (!lue.success) return err(validation(lue.error.issues[0]?.path.join('.') ?? '', 'entree_invalide'))
    // Propriétaire seulement : une conversation d'un autre utilisateur n'est jamais lue (introuvable, sans autre indice), comme `lireLignesMasse`.
    const conversation = await deps.conversations?.lire(acces.valeur.id, lue.data.id)
    const proposition = conversation?.propositions.find((p) => p.id === lue.data.proposition)
    if (proposition === undefined) return err({ code: 'objet_introuvable', id: lue.data.proposition })
    const origine = proposition.masse?.origine
    if (origine?.genre !== 'source' || origine.source.arbitrage !== 'fichier' || deps.ecrivain === undefined) return err(validation('proposition', 'proposition_incoherente'))
    const { classeur, mise } = construireArbitrage(origine.source)
    const nomSource = (origine.source.nom ?? 'tableau').replace(/\.[A-Za-z0-9]+$/, '').replaceAll(/[^\w\- ]/g, '_').slice(0, 60)
    return ok({ nom: `${TEXTES_ARBITRAGE_FR.nomFichier}-${nomSource}.xlsx`, octets: deps.ecrivain.ecrire(classeur, mise) })
  }
