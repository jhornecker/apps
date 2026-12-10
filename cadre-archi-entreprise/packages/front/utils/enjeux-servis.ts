/** Enjeux servis par une initiative (`GET enjeux-servis?initiative=`) : lien direct (stratégique ou opérationnel, sans gap obligatoire) ou « via un gap » (calculé, non modifiable ici). Un code nul s'affiche par l'ID. */
export type LigneEnjeuServi = { id: string; code: string | null; titre: string; niveau: 'strategique' | 'operationnel'; statut: string; lien: 'direct' | 'via_gap' }
export const codeEnjeu = (l: Pick<LigneEnjeuServi, 'id' | 'code'>): string => l.code ?? l.id
/** Corps de `commandes/gererLien` pour ajouter ou retirer un lien direct `initiative sert enjeu` (une commande par enjeu). */
export const corpsLienEnjeu = (initiative: string, enjeu: string, action: 'ajouter' | 'retirer'): { id: string; action: 'ajouter' | 'retirer'; lien: { type: 'sert'; cible: string } } => ({ id: initiative, action, lien: { type: 'sert', cible: enjeu } })
export type ReponseEnjeuxServis = { lignes: readonly LigneEnjeuServi[] }
/** Forme minimale de l'arbre des enjeux (`GET /enjeux/arbre`) utilisée par la fenêtre de rattachement. */
export type ArbreChoixEnjeux = { strategiques: readonly { id: string; code: string; titre: string; operationnels: readonly { id: string; code: string; titre: string }[] }[] }
export type NoeudChoix = { id: string; code: string; titre: string; niveau: 'strategique' | 'operationnel'; parent: string | null }

/** Arbre aplati dans l'ordre d'affichage, filtré par une recherche sur le code ou le titre (un stratégique reste affiché si l'un de ses enfants correspond). */
export const noeudsChoix = (arbre: ArbreChoixEnjeux, recherche: string): readonly NoeudChoix[] => {
  const q = recherche.trim().toLowerCase()
  const ok = (n: { code: string; titre: string }): boolean => q === '' || n.code.toLowerCase().includes(q) || n.titre.toLowerCase().includes(q)
  return arbre.strategiques.flatMap((s) => {
    const enfants = s.operationnels.filter((o) => ok(o) || ok(s))
    if (!ok(s) && enfants.length === 0) return []
    return [
      { id: s.id, code: s.code, titre: s.titre, niveau: 'strategique' as const, parent: null },
      ...enfants.map((o) => ({ id: o.id, code: o.code, titre: o.titre, niveau: 'operationnel' as const, parent: s.id })),
    ]
  })
}
/** Écarts entre la sélection de la fenêtre et les liens directs actuels : ce qu'il faut ajouter et retirer. */
export const ecartsEnjeux = (actuels: ReadonlySet<string>, voulus: ReadonlySet<string>): { ajouter: readonly string[]; retirer: readonly string[] } => ({
  ajouter: [...voulus].filter((id) => !actuels.has(id)),
  retirer: [...actuels].filter((id) => !voulus.has(id)),
})
