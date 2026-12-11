/**
 * Scopes OAuth d'un jeton **déjà vérifié** (signature, émetteur, audience, expiration : `authentifier`). Lit la revendication `scope`
 * (texte séparé par des espaces) ou `scp` (liste ou texte). Ne décide d'aucun droit métier : le scope n'ouvre que l'accès aux outils d'écriture,
 * le rôle du porteur reste contrôlé par chaque use case.
 */
export const scopesDuJeton = (jeton: string): readonly string[] => {
  try {
    const charge = jeton.split('.')[1]
    if (charge === undefined) return []
    const p = JSON.parse(Buffer.from(charge, 'base64url').toString('utf8')) as Record<string, unknown>
    const brut = p['scope'] ?? p['scp']
    if (typeof brut === 'string') return brut.split(/\s+/).filter((s) => s !== '')
    return Array.isArray(brut) ? brut.filter((s): s is string => typeof s === 'string') : []
  } catch {
    return []
  }
}
