import { numeroFinal, Proposition, type DifferenceCommande } from '@cadre/domaine'
import { z } from 'zod'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import type { ResultatSimulation } from '../simulation/jouer.ts'
import { LIMITES_CHAT } from './limites.ts'
import { avecProposition, erreur } from './modification/construire.ts'
import type { OutilChat } from './outils-chat.ts'

/** Entrée de `proposer_commande` : le nom au catalogue et l'entrée de la route, telle que le schéma de la route l'attend. */
export const EntreeProposerCommande = z.strictObject({
  commande: z.string().min(1).max(60),
  entree: z.record(z.string().max(64), z.unknown()),
  resume: z.string().max(300).optional(),
})
export type EntreeProposerCommande = z.infer<typeof EntreeProposerCommande>

const PHRASE_EFFET = { notification: 'Une notification partira.', fichier: 'Un fichier sera produit.', parametrage: 'Un réglage sera modifié.', preparation: 'Le lot d’import en revue sera mis à jour.' } as const
const plusMinutes = (instant: string, minutes: number): string => new Date(Date.parse(instant) + minutes * 60_000).toISOString()

/**
 * `proposer_commande` (UX-E18-F08) : l'assistant propose **n'importe quelle commande du catalogue** que l'utilisateur a le droit de faire. N'écrit RIEN :
 * la commande est jouée à blanc (dépôt de simulation, mêmes droits et mêmes règles), la carte montre ce qu'elle ferait, et seul le clic de l'utilisateur
 * rejoue la vraie commande avec son identité. `simuler` est fourni par la composition ; sans lui, l'outil n'existe pas.
 */
export const creerOutilProposerCommande = (simuler: (nom: string, entree: Record<string, unknown>) => Promise<ResultatSimulation | undefined>): OutilChat => ({
  nom: 'proposer_commande',
  description:
    "Propose une action de Cadre (créer, modifier, lier, changer un statut…) que l'utilisateur pourrait faire lui-même. N'écrit RIEN : l'utilisateur voit une carte de ce qui changerait et confirme lui-même. commande : nom de l'opération (trouvé avec chercher_operation) ; entree : ses paramètres. Une seule commande par appel. Ne rappelle pas l'outil après : attends la confirmation de l'utilisateur.",
  entree: EntreeProposerCommande,
  action: 'proposerCommande',
  async executer(ctx, brut) {
    const e = brut as EntreeProposerCommande
    const { deps, utilisateur, conversation } = ctx
    const catalogue = deps.commandes
    if (catalogue === undefined || deps.aleatoire === undefined) return erreur({ code: 'non_configure' })
    if (conversation.propositions.length >= 100) return erreur({ code: 'trop_de_propositions' })
    // Même réponse pour « inconnue » et « jamais proposable » : aucune fuite sur ce qui existe.
    if (!catalogue.propose(e.commande)) return erreur({ code: 'commande_inconnue' })
    const roles = (PERMISSIONS as Record<string, readonly string[]>)[e.commande]
    if (roles === undefined || !utilisateur.roles.some((r) => roles.includes(r))) return erreur({ code: 'non_autorise' })
    const valide = catalogue.valider(e.commande, e.entree)
    if (!valide.ok) return erreur({ code: 'entree_invalide', chemin: valide.chemin, detail: valide.code })
    const effetsDeclares = catalogue.effets(e.commande)
    let differences: DifferenceCommande[] = []
    let empreintes: Record<string, string> = {}
    let effets = [...effetsDeclares]
    const sansApercu = effetsDeclares.length > 0
    if (!sansApercu) {
      const s = await simuler(e.commande, valide.entree)
      if (s === undefined) return erreur({ code: 'non_simulable' })
      if (!s.resultat.ok) return erreur({ code: s.resultat.erreur.code, refus_simulation: true })
      // Une commande qui n'écrit que hors du dépôt d'objets (réglage, équipe, réaction) a une carte : ses effets, sans objet modifié.
      if (s.differences.length === 0 && s.effets.length === 0) return erreur({ code: 'sans_effet' })
      differences = s.differences.slice(0, 30).map((d) => ({
        id: d.id, type: d.type, titre: ((d.apres ?? d.avant) as { titre?: string } | null)?.titre?.slice(0, 200) ?? d.id,
        nature: d.avant === null ? 'creation' as const : d.apres === null ? 'suppression' as const : 'modification' as const, champs: d.champs.slice(0, 40),
      }))
      empreintes = Object.fromEntries(s.differences.filter((d) => d.avant !== null).slice(0, 30).map((d) => [d.id, empreinteObjet(d.avant as never)]))
      effets = [...new Set(s.effets.map((x) => PHRASE_EFFET[x]))]
    }
    const maintenant = deps.horloge.maintenant()
    const n = conversation.propositions.reduce((m, p) => Math.max(m, numeroFinal(p.id)), 0) + 1
    const candidate = {
      id: `PRO-${String(n)}`, jeton: deps.aleatoire.jeton(24), creeLe: maintenant, expireLe: plusMinutes(maintenant, LIMITES_CHAT.propositionValiditeMin),
      statut: 'en_attente' as const, fondeeSurDonnees: ctx.donneesLues, objets: [], synthese: [], resultat: [], erreur: null, collecte: null, prealables: [], modification: null,
      commande: { commande: e.commande, entree: valide.entree, resume: (e.resume ?? catalogue.resume(e.commande)).slice(0, 300), sansApercu, effets: effets.slice(0, 5), differences, empreintes, bilan: null },
    }
    const p = Proposition.safeParse(candidate)
    if (!p.success) return erreur({ code: 'proposition_invalide' })
    return {
      contenu: JSON.stringify({
        ok: true,
        donnee: {
          proposition: p.data.id, commande: e.commande,
          ...(sansApercu ? { sans_apercu: true } : { objets: differences.map((d) => ({ id: d.id, nature: d.nature, champs: d.champs })) }),
          ...(effets.length === 0 ? {} : { effets }),
          consigne: "La carte est affichée à l'utilisateur ; rien n'est modifié tant qu'il n'a pas confirmé. Résume en une phrase, termine par « Je confirme ? » et attends.",
        },
      }),
      erreur: false,
      blocs: [{ type: 'proposition', proposition: p.data.id }],
      arreter: true,
      transformer: (conv) => avecProposition(conv, p.data),
    }
  },
})
