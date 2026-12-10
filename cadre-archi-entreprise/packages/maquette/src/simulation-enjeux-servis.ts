import type { creerRouteur } from './routeur.ts'

/**
 * SIMULATION (exception maquette, à concevoir côté serveur) : le lien direct « initiative → enjeu » (stratégique ou opérationnel, sans gap obligatoire).
 * Le vrai serveur ne le porte pas encore : ni type de lien, ni règle de droit, ni écriture dans les fichiers. Ici, les liens directs vivent dans une table en mémoire
 * du navigateur ; les enjeux servis « via un gap » sont, eux, calculés par le vrai serveur (filtre `enjeu` de la liste des initiatives : un gap sert l'enjeu,
 * l'initiative vise ce gap). Rôles : architecte et porteur écrivent, les autres lisent (règle simulée).
 */
type Routeur = ReturnType<typeof creerRouteur>
type Identite = { utilisateur: () => { id: string; roles: readonly string[] } }
export type LigneEnjeuServi = { id: string; code: string; titre: string; niveau: 'strategique' | 'operationnel'; lien: 'direct' | 'via_gap' }
export type StockEnjeuxServis = Map<string, Set<string>>
export const creerStockEnjeuxServis = (): StockEnjeuxServis => new Map()

type ArbreSimple = { strategiques: { id: string; code: string; titre: string; operationnels: { id: string; code: string; titre: string }[] }[] }
const ROLES_ECRITURE = ['architecte', 'porteur']

const lire = async <T>(routeur: Routeur, identite: Identite, chemin: string): Promise<T> => {
  const r = await routeur.appeler('GET', chemin, undefined, identite)
  if (r === undefined || r.statut >= 400) throw Object.assign(new Error('maquette_lecture'), { statusCode: r?.statut ?? 404, data: { erreur: (r?.corps as { erreur?: unknown } | undefined)?.erreur ?? { code: 'introuvable' } } })
  return r.corps as T
}

const tousLesEnjeux = async (routeur: Routeur, identite: Identite): Promise<Map<string, Omit<LigneEnjeuServi, 'lien'>>> => {
  const arbre = await lire<ArbreSimple>(routeur, identite, '/enjeux/arbre')
  const m = new Map<string, Omit<LigneEnjeuServi, 'lien'>>()
  for (const s of arbre.strategiques) {
    m.set(s.id, { id: s.id, code: s.code, titre: s.titre, niveau: 'strategique' })
    for (const o of s.operationnels) m.set(o.id, { id: o.id, code: o.code, titre: o.titre, niveau: 'operationnel' })
  }
  return m
}

export const lireEnjeuxServis = async (routeur: Routeur, identite: Identite, stock: StockEnjeuxServis, initiative: string): Promise<{ lignes: LigneEnjeuServi[] }> => {
  await lire(routeur, identite, `/objets/${encodeURIComponent(initiative)}`)
  const enjeux = await tousLesEnjeux(routeur, identite)
  const directs = stock.get(initiative) ?? new Set<string>()
  const lignes: LigneEnjeuServi[] = []
  for (const e of enjeux.values()) {
    if (directs.has(e.id)) { lignes.push({ ...e, lien: 'direct' }); continue }
    if (e.niveau !== 'operationnel') continue
    const liees = await lire<{ id: string }[]>(routeur, identite, `/objets?type=initiative&enjeu=${encodeURIComponent(e.id)}`)
    if (liees.some((l) => l.id === initiative)) lignes.push({ ...e, lien: 'via_gap' })
  }
  return { lignes }
}

export const ecrireEnjeuServi = async (routeur: Routeur, identite: Identite, stock: StockEnjeuxServis, corps: { initiative: string; enjeu: string; action: 'ajouter' | 'retirer' }): Promise<{ ok: true }> => {
  const roles = identite.utilisateur().roles
  if (!roles.some((r) => ROLES_ECRITURE.includes(r))) throw Object.assign(new Error('maquette_403'), { statusCode: 403, data: { erreur: { code: 'interdit' } } })
  await lire(routeur, identite, `/objets/${encodeURIComponent(corps.initiative)}`)
  if (!(await tousLesEnjeux(routeur, identite)).has(corps.enjeu)) throw Object.assign(new Error('maquette_400'), { statusCode: 400, data: { erreur: { code: 'validation', champ: 'enjeu', raison: 'enjeu_inconnu' } } })
  const set = stock.get(corps.initiative) ?? new Set<string>()
  if (corps.action === 'ajouter') set.add(corps.enjeu)
  else set.delete(corps.enjeu)
  stock.set(corps.initiative, set)
  return { ok: true }
}
