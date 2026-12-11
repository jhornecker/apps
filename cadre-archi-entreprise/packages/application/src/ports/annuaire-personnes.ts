/** Ce que l'écran montre d'une personne : son nom complet et sa direction (jamais son adresse ni ses rôles). */
export type PersonneAffichee = { readonly nom: string; readonly direction: string | null }

/**
 * Annuaire des noms (UX-E17, LLD ideation § 1.2) : donne le nom affiché des personnes citées par une idée (demandeur, commentateurs), même quand la personne qui lit
 * n'a aucun rôle. Une personne inconnue est absente du résultat : l'écran affiche alors son identifiant. Aucun champ n'est saisi dans Cadre.
 */
export interface AnnuairePersonnes {
  noms(identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>>
}
