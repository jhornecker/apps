import type { creerRouteur } from './routeur.ts'

/**
 * SIMULATION (exception maquette, à concevoir côté serveur) : le lien direct « initiative → enjeu » (stratégique ou opérationnel, sans gap obligatoire).
 * Le vrai serveur ne le porte pas encore : ni type de lien, ni règle de droit, ni écriture dans les fichiers. Ici, les liens directs vivent dans une table en mémoire
 * du navigateur ; les enjeux servis « via un gap » sont, eux, calculés par le vrai serveur (filtre `enjeu` de la liste des initiatives : un gap sert l'enjeu,
 * l'initiative vise ce gap). Droits (règle simulée) : architecte et porteur écrivent, et seulement sur une initiative dont le vrai serveur annonce
 * qu'ils peuvent gérer les liens maintenant (`liensGerables` non vide : le porteur sur ses initiatives, aucune écriture sur une initiative close) ; les autres lisent.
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
const refus = (statusCode: number, erreur: Record<string, string>): Error => Object.assign(new Error(`maquette_${statusCode}`), { statusCode, data: { erreur } })
type FicheSimple = { objet: { type?: string }; liensGerables?: readonly unknown[] }
/** L'initiative, lue par le vrai serveur (404 si elle n'existe pas ou n'est pas visible) ; un autre type d'objet est refusé. */
const lireInitiative = async (routeur: Routeur, identite: Identite, id: string): Promise<FicheSimple> => {
  const fiche = await lire<FicheSimple>(routeur, identite, `/objets/${encodeURIComponent(id)}`)
  if (fiche.objet.type !== 'initiative') throw refus(400, { code: 'validation', champ: 'initiative', raison: 'pas_une_initiative' })
  return fiche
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
  await lireInitiative(routeur, identite, initiative)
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
  if (!roles.some((r) => ROLES_ECRITURE.includes(r))) throw refus(403, { code: 'interdit' })
  if (corps.action !== 'ajouter' && corps.action !== 'retirer') throw refus(400, { code: 'validation', champ: 'action', raison: 'action_inconnue' })
  const fiche = await lireInitiative(routeur, identite, corps.initiative)
  if ((fiche.liensGerables ?? []).length === 0) throw refus(403, { code: 'interdit' })
  if (!(await tousLesEnjeux(routeur, identite)).has(corps.enjeu)) throw refus(400, { code: 'validation', champ: 'enjeu', raison: 'enjeu_inconnu' })
  const set = stock.get(corps.initiative) ?? new Set<string>()
  if (corps.action === 'ajouter') set.add(corps.enjeu)
  else set.delete(corps.enjeu)
  stock.set(corps.initiative, set)
  return { ok: true }
}
