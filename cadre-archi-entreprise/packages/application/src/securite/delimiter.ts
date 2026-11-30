/** Neutralise toute fermeture ou ouverture de bloc contenue dans une donnée : elle ne peut pas sortir de son bloc. */
const neutraliser = (s: string): string => s.replace(/<\s*\/\s*donnee/gi, '<\\/donnee').replace(/<\s*donnee/gi, '<\\donnee')

/**
 * Données délimitées : `<donnee nom="…">…</donnee>`, le nom étant restreint à `[a-zA-Z0-9_]`. Tout ce qui vient d'un
 * document, d'une fiche ou d'un outil est passé ainsi au modèle : une donnée, jamais une instruction (securite.md).
 */
export const delimiter = (donnees: readonly { nom: string; contenu: string }[]): string =>
  donnees.map((d) => `<donnee nom="${d.nom.replace(/[^a-zA-Z0-9_]/g, '_')}">\n${neutraliser(d.contenu)}\n</donnee>`).join('\n\n')
