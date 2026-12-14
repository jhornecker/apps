/**
 * Revue d'engagement (UX-E21, étape R1) : chiffres du volet « Validation budgétaire » SIMULÉS dans la maquette.
 * Le serveur n'a pas encore le modèle de la LLD (`budgetPropose`, périmètre de lots, instantané) : les montants sont déduits du coût de build
 * de l'initiative (déjà validé en porte A ≈ 17,5 %, demande de la porte B = le reste, demande d'une revue intermédiaire ≈ 45 %).
 * Rien n'est écrit : choisir un périmètre, une durée ou une décision ne change que l'écran.
 */
export type CodePorteRevue = 'a' | 'b'

const arrondiDixMilles = (n: number): number => Math.round(n / 10_000) * 10_000

/** Budget validé par la porte A (déjà inscrit au projet quand la porte B se prépare). */
export const dejaValidePorteA = (build: number): number => arrondiDixMilles(build * 0.175)
/** Demande de la porte B : le reste du coût de build. */
export const demandePorteB = (build: number): number => Math.max(0, build - dejaValidePorteA(build))
/** Demande supplémentaire d'une revue intermédiaire (exemple : le lot qui reste à engager). */
export const demandeIntermediaire = (build: number): number => arrondiDixMilles(build * 0.45)

/** « 980 k€ », « 1 100 k€ » : milliers d'euros arrondis, espace insécable. */
export const kEuros = (euros: number): string => `${Math.round(euros / 1000).toLocaleString('fr-FR').replaceAll(/\s/g, '\u00a0')}\u00a0k€`
/** Un identifiant de lot « INI-001-L2 » se lit « L2 ». */
export const codeLot = (id: string): string => /-(L\d+)$/.exec(id)?.[1] ?? id
/** Périmètres proposés : toute l'initiative, ou les n premiers lots (« Lots L1 et L2 »). */
export const perimetres = (lots: readonly string[]): readonly { cle: string; libelle: string; lots: readonly string[] }[] => {
  const codes = lots.map(codeLot)
  const sortie = codes.map((_, i) => ({ cle: `n${String(i + 1)}`, lots: codes.slice(0, i + 1) }))
  const prefixes = sortie.map((p) => ({ ...p, libelle: p.lots.length === codes.length ? 'toute' : p.lots.length === 1 ? (p.lots[0] ?? '') : `${p.lots.slice(0, -1).join(', ')} et ${p.lots.at(-1) ?? ''}` }))
  const dernier = codes.at(-1)
  // Le dernier lot seul : ce qui reste à engager après une porte B qui n'a couvert que les premiers.
  return codes.length >= 2 && dernier !== undefined ? [...prefixes, { cle: 'dernier', lots: [dernier], libelle: dernier }] : prefixes
}
