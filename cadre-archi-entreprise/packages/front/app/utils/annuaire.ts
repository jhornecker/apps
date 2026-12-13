export type EntreeAnnuaire = { id: string; email: string; roles: string[] }
const ROLES: ReadonlySet<string> = new Set(['architecte', 'decideur', 'porteur', 'lecteur'])

/** Annuaire saisi en texte (« identifiant ; adresse ; rôles ») → entrées, ou le numéro de la première ligne invalide. */
export const lireAnnuaire = (texte: string): { entrees: EntreeAnnuaire[] } | { ligneInvalide: number } => {
  const entrees: EntreeAnnuaire[] = []
  const lignes = texte.split('\n')
  for (const [i, brute] of lignes.entries()) {
    if (brute.trim() === '') continue
    const [id = '', email = '', roles = ''] = brute.split(';').map((p) => p.trim())
    const liste = roles === '' ? [] : roles.split(',').map((r) => r.trim())
    if (id === '' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || liste.some((r) => !ROLES.has(r))) return { ligneInvalide: i + 1 }
    entrees.push({ id, email, roles: liste })
  }
  return { entrees }
}

export const ecrireAnnuaire = (entrees: readonly EntreeAnnuaire[]): string =>
  entrees.map((e) => [e.id, e.email, ...(e.roles.length > 0 ? [e.roles.join(',')] : [])].join(' ; ')).join('\n')
