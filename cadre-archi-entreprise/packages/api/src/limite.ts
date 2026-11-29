/** Limite plus stricte à poser sur une route coûteuse (LLM, import) : `{ config: limiteStricte(5, 60_000) }`. */
export const limiteStricte = (max: number, fenetreMs: number): { rateLimit: { max: number; timeWindow: number } } => ({
  rateLimit: { max, timeWindow: fenetreMs },
})
