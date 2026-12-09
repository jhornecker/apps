import { ConvId, err, IdProposition, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { DepsChat } from '../chat/deps.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { tousVisibles } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { construireArbitrage, type ContexteArbitrage } from '../chat/tableau/arbitrage.ts'
import { champsDuType, type ChampTableau } from '../chat/tableau/colonnes.ts'
import { TEXTES_ARBITRAGE_FR } from '../chat/tableau/textes-arbitrage.ts'

export const EntreeTelechargerArbitrage = z.strictObject({ id: ConvId, proposition: IdProposition })
export type EntreeTelechargerArbitrage = z.input<typeof EntreeTelechargerArbitrage>

/** Le classeur d'arbitrage : octets xlsx et nom de fichier, **servis** par le serveur (le client ne construit rien). */
export type FichierArbitrage = { readonly nom: string; readonly octets: Uint8Array }

/**
 * Le fichier d'arbitrage d'une masse depuis une source (UX-E13-L5, LLD § 6.1) : **ses lignes à problème et ses lignes sans objet**, rien d'autre.
 *
 * - droits : `autoriser(deps, 'telechargerArbitrage', id)` ; la conversation d'un autre utilisateur est **introuvable**, sans autre indice ;
 * - la proposition doit être une masse de genre `source` en mode `fichier`, sinon `proposition_incoherente` ;
 * - le classeur est écrit par `EcrivainClasseur.ecrire(classeur, miseEnForme)` avec les textes de `TEXTES_ARBITRAGE_FR` ; les libellés de problème (`aProbleme`) ne sortent que dans ce
 *   fichier, jamais dans une vue ; les titres des objets viennent de Cadre et ne sont ceux que d'objets **visibles** par l'utilisateur ;
 * - toute cellule texte qui commence par `=`, `+`, `-` ou `@` reçoit le style `quotePrefix` (aucune injection de formule, le texte ne change pas).
 */
/** Valeurs permises d'un champ à liste (codes) : celles de l'énumération, du paramétrage ou des statuts du type ; vide pour tout autre champ. */
const permisesDe = (c: ChampTableau): readonly string[] => {
  if (c.champ.genre === 'code') return c.champ.valeurs ?? []
  if (c.champ.genre === 'statut') return c.ctx.statuts
  if (c.champ.genre === 'code_parametre') return c.ctx.parametre.map((p) => p.code)
  return []
}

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
    const source = origine.source
    const champs = await champsDuType(deps, acces.valeur, source.type)
    const visibles = await tousVisibles(deps, source.type)
    const cibles = new Set(source.aProbleme.flatMap((l) => [...(l.cible === null ? [] : [l.cible]), ...l.candidats.map((c) => c.id)]))
    const contexte: ContexteArbitrage = {
      titres: new Map(visibles.filter((o) => cibles.has(o.id)).map((o) => [o.id as string, o.titre])),
      champs: new Map(champs.map((c) => [c.champ.champ, { libelle: c.libelle, permises: permisesDe(c) }])),
      aujourdhui: deps.horloge.aujourdhui(),
    }
    const { classeur, mise } = construireArbitrage(source, TEXTES_ARBITRAGE_FR, contexte)
    // Le nom garde les accents et les lettres du français : seuls les caractères qui n'ont rien à faire dans un nom de fichier sont remplacés.
    const nomSource = (source.nom ?? 'tableau').replace(/\.[A-Za-z0-9]+$/, '').replaceAll(/[^\p{L}\p{N}\- ]/gu, '_').trim().slice(0, 60)
    return ok({ nom: `${TEXTES_ARBITRAGE_FR.nomFichier}-${nomSource === '' ? 'tableau' : nomSource}.xlsx`, octets: deps.ecrivain.ecrire(classeur, mise) })
  }
