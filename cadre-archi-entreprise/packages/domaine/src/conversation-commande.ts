import { z } from 'zod'

// UX-E18-F08 : l'assistant propose une commande du catalogue d'API (la commande elle-même, jouée à blanc), l'utilisateur voit la carte et confirme.

/** Un objet que la commande créerait, modifierait ou supprimerait, tel que la simulation l'a montré. */
export const DifferenceCommande = z.strictObject({
  id: z.string().max(40),
  type: z.string().max(30),
  titre: z.string().max(200),
  /** `creation` : l'objet n'existe pas encore ; `suppression` : il disparaîtrait ; sinon `modification`. */
  nature: z.enum(['creation', 'modification', 'suppression']),
  /** Champs de premier niveau qui changent (modification seulement) ; jamais leur valeur. */
  champs: z.array(z.string().max(60)).max(40),
})
export type DifferenceCommande = z.infer<typeof DifferenceCommande>

export const CommandeProposee = z.strictObject({
  /** Nom de la commande au catalogue (`lierInitiative`…). */
  commande: z.string().min(1).max(60),
  /** Entrée **validée** par le schéma de la route ; rejouée telle quelle à la confirmation. Jamais rendue au client. */
  entree: z.record(z.string().max(64), z.unknown()),
  /** Phrase du modèle ou du catalogue qui dit ce que fait la commande. */
  resume: z.string().max(300),
  /** Vrai : pas d'aperçu possible (la commande a des effets hors du dépôt d'objets) ; la carte affiche les `effets`. */
  sansApercu: z.boolean(),
  effets: z.array(z.string().max(200)).max(5),
  differences: z.array(DifferenceCommande).max(30),
  /** Empreinte de chaque objet existant lu par la simulation : si l'un a changé à la confirmation, `conflit_modification`. */
  empreintes: z.record(z.string().max(40), z.string().max(64)),
  /** Résultat de la confirmation : nul tant qu'elle n'a pas eu lieu. */
  bilan: z.strictObject({ statut: z.enum(['appliquee', 'echec']), erreur: z.strictObject({ code: z.string().max(60), chemin: z.string().max(80).optional() }).nullable() }).nullable().default(null),
})
export type CommandeProposee = z.infer<typeof CommandeProposee>
