import { err, ok, type ObjetId, type Result } from '@cadre/domaine'
import type { DepsChat } from '../chat/deps.ts'
import type { TraceSaisie } from '../chat/modification/trace.ts'
import { vueProposition, type PropositionVue } from '../requetes/chat.ts'
import { autoriser } from '../securite/autoriser.ts'
import { empreinteObjet } from './empreinte.ts'
import { majConversation } from './chat.ts'
import { prendreProposition, remplacer, repereSaisie, trouver, journaliserConfirmation } from './chat-proposition.ts'
import { validation, type ErreurCommande } from './commun.ts'

/** Joue la vraie commande avec l'identité de l'utilisateur et la trace de la saisie (fourni par la composition). */
export type ExecuterCommande = (nom: string, entree: Record<string, unknown>, trace: TraceSaisie) => Promise<Result<unknown, ErreurCommande> | undefined>

/**
 * Confirme une commande proposée par l'assistant (UX-E18-F08) : **le seul chemin qui écrit** pour ce genre. Jeton à usage unique et expirant, objets relus
 * (une empreinte qui a changé depuis la simulation donne `conflit_modification` et n'écrit rien), puis la vraie commande avec l'identité de l'utilisateur :
 * son contrôle de droits est celui de l'appel direct. Les écritures portent la trace `assistant` et le repère de la saisie.
 */
export const confirmerCommande =
  (deps: DepsChat, executer: ExecuterCommande) =>
  async (entree: { conversation: string; proposition: string; jeton: string; canal?: 'bouton' | 'saisie' }): Promise<Result<PropositionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'confirmerCommande', entree.conversation)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur.id
    const prise = await prendreProposition(deps, utilisateur, entree, 'commande')
    if (!prise.ok) return prise
    const { id, proposition: p } = prise.valeur
    const c = p.commande
    if (c === null) return err(validation('proposition', 'proposition_incoherente'))
    let erreur: { code: string; chemin?: string } | null = null
    for (const [objet, empreinte] of Object.entries(c.empreintes)) {
      const lu = await deps.depot.lire(objet as ObjetId)
      if (!lu.ok) { erreur = { code: 'objet_introuvable' }; break }
      if (empreinteObjet(lu.valeur) !== empreinte) { erreur = { code: 'conflit_modification' }; break }
    }
    if (erreur === null) {
      const r = await executer(c.commande, c.entree, { saisie: repereSaisie(id, p.id), action: c.commande })
      if (r === undefined) erreur = { code: 'commande_inconnue' }
      else if (!r.ok) erreur = { code: r.erreur.code, ...('chemin' in r.erreur && typeof r.erreur.chemin === 'string' ? { chemin: r.erreur.chemin.slice(0, 80) } : {}) }
    }
    const r2 = await majConversation(deps, utilisateur, id, (conv) => {
      const courante = trouver(conv, p.id) ?? p
      return ok(remplacer(conv, {
        ...courante, statut: erreur === null ? 'executee' : 'echec', erreur,
        commande: courante.commande === null ? null : { ...courante.commande, bilan: { statut: erreur === null ? 'appliquee' : 'echec', erreur } },
      }))
    })
    if (!r2.ok) return r2
    const finale = trouver(r2.valeur, p.id)
    journaliserConfirmation(deps, entree.canal ?? 'bouton', erreur === null ? 'executee' : 'echec', 1)
    return finale === undefined ? err({ code: 'objet_introuvable', id: p.id }) : ok(vueProposition(finale, deps.horloge.maintenant()))
  }
