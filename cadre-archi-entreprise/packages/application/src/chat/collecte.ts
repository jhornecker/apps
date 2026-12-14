import { numeroFinal, FichierId, type Conversation, type Proposition, type SyntheseObjet } from '@cadre/domaine'
import { z } from 'zod'
import { apercevoirCollecte, appliquerCollecte, type BilanCollecte, type BilanLigne } from '../commandes/importer-collecte.ts'
import { LIMITES_CHAT } from './limites.ts'
import type { DepsChat } from './deps.ts'
import type { OutilChat, SortieOutilChat } from './outils-chat.ts'

/**
 * Collecte en masse par l'assistant (UX-E11, décisions du porteur du 7 décembre 2026). Le classeur déposé dans le chat est lu **par le
 * code** (lecteur xlsx, gabarits) ; le modèle ne voit que les comptes et ne réinterprète aucune cellule. L'aperçu devient une proposition
 * (rendu existant : carte de synthèse, Confirmer / Annuler) ; la confirmation relit le fichier et applique ligne par ligne.
 */

const plusMinutes = (instant: string, minutes: number): string => new Date(Date.parse(instant) + minutes * 60_000).toISOString()
const erreur = (code: string): SortieOutilChat => ({ contenu: JSON.stringify({ ok: false, erreur: { code } }), erreur: true })

/**
 * Une ligne du compte rendu dans la carte de synthèse : l'issue et l'identifiant (posés par le code), les cellules remplies (non
 * modifiables : le classeur fait foi), erreurs et avertissements par colonne. Les lignes inchangées ne sont que comptées.
 */
export const syntheseCollecte = (lignes: readonly BilanLigne[]): SyntheseObjet[] =>
  lignes.filter((l) => l.issue !== 'inchange').map((l) => ({
    cle: l.cle,
    type: l.type,
    titre: l.titre,
    // Les cellules ne sont rendues que pour une ligne en erreur (à corriger dans le fichier) : la carte reste légère.
    champs: l.issue === 'erreur' ? l.cellules.map((c) => ({ nom: c.colonne, valeur: c.valeur, genre: 'liste' as const, obligatoire: false })) : [],
    liens: [],
    defauts: [{ nom: 'issue', valeur: l.issue }, { nom: 'identifiant', valeur: l.id ?? '' }],
    avertissements: [
      ...l.erreurs.map((e) => ({ code: `collecte_${e.code}`, detail: e.colonne })),
      ...l.avertissements.map((e) => ({ code: `collecte_${e.code}`, detail: e.detail ?? e.colonne })),
    ],
  }))

/** IDs créés (à recopier dans le classeur avant de le recharger) ; un portefeuille n'a qu'un code, rendu dans la ligne. */
export const resultatCollecte = (lignes: readonly BilanLigne[]): Proposition['resultat'] =>
  lignes.flatMap((l) => (l.issue === 'cree' && l.id !== null && l.type !== 'portefeuille' ? [{ cle: l.cle, id: l.id }] : []))

const lireClasseur = async (deps: DepsChat, proprietaire: string, conv: Conversation, fichier: string): Promise<Uint8Array | undefined> => {
  const meta = conv.fichiers.find((f) => f.id === fichier)
  if (meta?.format !== 'xlsx' || meta.retireLe !== null) return undefined
  return deps.conversations?.lireFichier(proprietaire, conv.id, meta.id)
}

/** `apercu_collecte` : aperçu d'un classeur déposé (rien n'est écrit) ; la carte est affichée, l'architecte confirme lui-même. */
export const apercuCollecte: OutilChat = {
  nom: 'apercu_collecte',
  description: "Prépare l'import d'un classeur de collecte déposé (xlsx : portefeuilles, applications, initiatives, lots). Le code lit le fichier ; tu ne lis ni ne corriges aucune cellule. N'écrit RIEN : l'utilisateur voit l'aperçu (créés, mis à jour, inchangés, en erreur) et confirme lui-même.",
  entree: z.strictObject({ fichier: FichierId }),
  action: 'importerCollecte',
  async executer(ctx, brut) {
    const { fichier } = brut as { fichier: FichierId }
    const aleatoire = ctx.deps.aleatoire
    if (aleatoire === undefined) return erreur('non_configure')
    if (ctx.conversation.propositions.length >= 100) return erreur('trop_de_propositions')
    const octets = await lireClasseur(ctx.deps, ctx.utilisateur.id, ctx.conversation, fichier)
    if (octets === undefined) return erreur('fichier_inconnu')
    const apercu = await apercevoirCollecte(ctx.deps, octets)
    if (!apercu.ok) return erreur(apercu.erreur.code)
    const { comptes } = apercu.valeur
    const n = ctx.conversation.propositions.reduce((m, p) => Math.max(m, numeroFinal(p.id)), 0) + 1
    const maintenant = ctx.deps.horloge.maintenant()
    const p: Proposition = {
      id: `PRO-${String(n)}`, jeton: aleatoire.jeton(24), creeLe: maintenant, expireLe: plusMinutes(maintenant, LIMITES_CHAT.propositionValiditeMin),
      statut: 'en_attente', fondeeSurDonnees: false, objets: [], synthese: syntheseCollecte(apercu.valeur.lignes), resultat: [], erreur: null,
      collecte: { fichier, comptes: { ...comptes } }, modification: null, creation: null, masse: null, commande: null, prealables: [], raisonAnnulation: null,
    }
    return {
      contenu: JSON.stringify({ ok: true, donnee: { proposition: p.id, comptes, consigne: "L'aperçu est affiché à l'utilisateur ; rien n'est écrit tant qu'il n'a pas confirmé. Donne les comptes en une phrase et attends." } }),
      erreur: false,
      blocs: [{ type: 'proposition', proposition: p.id }],
      arreter: true,
      transformer: (conv) => ({ ...conv, propositions: [...conv.propositions.map((x) => (x.statut === 'en_attente' ? { ...x, statut: 'remplacee' as const } : x)), p] }),
    }
  },
}

/** Résumé écrit par le code d'un classeur déposé : seul texte que le modèle en reçoit (lignes par feuille, outil à appeler). */
export const resumeClasseur = (fichier: string, lignes: readonly { readonly cle: string }[]): string => {
  const parFeuille = new Map<string, number>()
  for (const l of lignes) {
    const feuille = l.cle.split(':')[0] ?? ''
    parFeuille.set(feuille, (parFeuille.get(feuille) ?? 0) + 1)
  }
  const detail = [...parFeuille].map(([f, n]) => `${f} : ${String(n)} ligne(s)`).join(' ; ')
  return `Classeur de collecte ${fichier} lu par le code (${detail}). Les cellules ne sont pas transmises : appelle apercu_collecte avec le fichier ${fichier}.`
}

export type ExecutionCollecte = { readonly bilan: BilanCollecte | null; readonly erreur: Proposition['erreur'] }

/**
 * Application confirmée : le classeur est relu (jamais l'aperçu) et chaque ligne revalidée. `progres` enregistre le compte rendu par
 * paquets de lignes, pour qu'une relecture de la conversation le montre pendant l'application.
 */
export const executerCollecte = async (
  deps: DepsChat, proprietaire: string, conv: Conversation, p: Proposition, progres: (lignes: readonly BilanLigne[]) => Promise<void>,
): Promise<ExecutionCollecte> => {
  if (p.collecte === null) return { bilan: null, erreur: { code: 'collecte_absente' } }
  const octets = await lireClasseur(deps, proprietaire, conv, p.collecte.fichier)
  if (octets === undefined) return { bilan: null, erreur: { code: 'fichier_indisponible' } }
  const r = await appliquerCollecte(deps, octets, progres)
  return r.ok ? { bilan: r.valeur, erreur: null } : { bilan: null, erreur: { code: r.erreur.code } }
}
