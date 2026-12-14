import { LIBELLES_CHAMPS, LIBELLES_STATUTS } from './libelles-codes.ts'
import { libelleValeur, TYPES_LIBELLES } from './libelles-modele.ts'

/**
 * Libellés à côté des codes dans ce que l'assistant lit (outils du chat et du MCP). Le code reste, `<champ>Libelle` s'y ajoute : « statut »
 * → « statutLibelle », « typeInstance » → « typeInstanceLibelle », « type » → « typeLibelle ». Les mots sont ceux de l'application
 * (`libelles-codes.ts`, généré depuis les fichiers de langue de l'écran). Un code inconnu n'ajoute rien : jamais de libellé inventé.
 * Fonction pure, sans droit ni donnée : elle ne fait que nommer ce que l'outil a déjà rendu.
 */

const typeConnu = (t: unknown): t is keyof typeof TYPES_LIBELLES => typeof t === 'string' && t in TYPES_LIBELLES

const libelleChampCode = (champ: string, code: string): string | undefined => {
  const l = LIBELLES_CHAMPS[champ]?.[code]
  if (l !== undefined) return l
  // Priorité d'une initiative : P1, P2, P3.
  return champ === 'priorite' && /^p[123]$/.test(code) ? libelleValeur(code) : undefined
}

const libellerNoeud = (noeud: Record<string, unknown>): Record<string, unknown> => {
  const sortie: Record<string, unknown> = {}
  const type = noeud['type']
  for (const [cle, v] of Object.entries(noeud)) {
    sortie[cle] = libeller(v)
    if (typeof v !== 'string' || cle.endsWith('Libelle') || `${cle}Libelle` in noeud) continue
    let l: string | undefined
    if (cle === 'type') l = typeConnu(v) ? TYPES_LIBELLES[v].libelle : undefined
    else if (cle === 'statut') l = typeConnu(type) ? LIBELLES_STATUTS[type]?.[v] : undefined
    else l = libelleChampCode(cle, v)
    if (l !== undefined) sortie[`${cle}Libelle`] = l
  }
  return sortie
}

/** Copie de la valeur avec les libellés ajoutés à chaque objet qui porte un code connu. */
export const libeller = (valeur: unknown): unknown => {
  if (Array.isArray(valeur)) return valeur.map(libeller)
  if (valeur !== null && typeof valeur === 'object') return libellerNoeud(valeur as Record<string, unknown>)
  return valeur
}

const CODE = /^[a-z][a-z0-9]*(_[a-z0-9]+)+$|^[a-z]+$/

/**
 * Libellé d'un choix cliquable que le modèle a écrit comme un code (`nouveau_produit`). Un texte qui n'est pas un code connu (un objet,
 * une phrase) reste tel quel. Le système accepte le libellé en retour (RG-MOD-04 : code, libellé ou synonyme).
 */
export const libelleChoix = (choix: string): string => {
  if (!CODE.test(choix)) return choix
  for (const table of Object.values(LIBELLES_CHAMPS)) {
    const l = table[choix]
    if (l !== undefined) return l
  }
  return choix.includes('_') ? libelleValeur(choix) : choix
}

/** Identifiants d'objets, par préfixe : le type à chercher pour retrouver le titre. */
const PREFIXES: Readonly<Record<string, string>> = {
  INI: 'initiative', APP: 'application', DEC: 'decision', ADR: 'decision', NC: 'nc', CAP: 'capacite', REG: 'regle', ENJ: 'enjeu', G: 'gap', INS: 'instance', REV: 'instance', IDE: 'idee',
}
const ID_OBJET = /^(INI|APP|DEC|ADR|NC|CAP|REG|ENJ|G|INS|REV|IDE)(?:-[A-Z0-9]+)+$/
export const MAX_TITRES = 20

export type ReferenceTitree = { readonly titre: string; readonly code?: string | undefined }
/** Retrouve le titre d'un objet (type tiré du préfixe de l'identifiant) ; `null` si introuvable ou non lisible par l'utilisateur. */
export type ResoudreTitre = (id: string, type: string) => Promise<ReferenceTitree | null>

const idsSeuls = (valeur: unknown, trouves: Set<string>): void => {
  if (Array.isArray(valeur)) {
    for (const v of valeur) idsSeuls(v, trouves)
    return
  }
  if (valeur === null || typeof valeur !== 'object') return
  for (const [cle, v] of Object.entries(valeur)) {
    if (typeof v === 'string' && cle !== 'id' && ID_OBJET.test(v)) trouves.add(v)
    else if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string' && ID_OBJET.test(x))) for (const x of v as string[]) trouves.add(x)
    else idsSeuls(v, trouves)
  }
}

const ajouterTitres = (valeur: unknown, titres: ReadonlyMap<string, ReferenceTitree>): unknown => {
  if (Array.isArray(valeur)) return valeur.map((v) => ajouterTitres(v, titres))
  if (valeur === null || typeof valeur !== 'object') return valeur
  const noeud = valeur as Record<string, unknown>
  const sortie: Record<string, unknown> = {}
  for (const [cle, v] of Object.entries(noeud)) {
    if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string' && ID_OBJET.test(x))) {
      sortie[cle] = v
      const connus = Object.fromEntries((v as string[]).flatMap((x) => (titres.has(x) ? [[x, titres.get(x)?.titre]] : [])))
      if (Object.keys(connus).length > 0 && !(`${cle}Titres` in noeud)) sortie[`${cle}Titres`] = connus
      continue
    }
    sortie[cle] = ajouterTitres(v, titres)
    const t = typeof v === 'string' && cle !== 'id' && ID_OBJET.test(v) ? titres.get(v) : undefined
    if (t !== undefined) {
      if (!(`${cle}Titre` in noeud)) sortie[`${cle}Titre`] = t.titre
      if (t.code !== undefined && !(`${cle}CodeEcran` in noeud)) sortie[`${cle}CodeEcran`] = t.code
    }
  }
  return sortie
}

/**
 * Ajoute le titre à côté d'un identifiant d'objet rendu seul (`regle: "REG-INT-03"` → `regleTitre`), au plus `MAX_TITRES` identifiants
 * par résultat. Un enjeu reçoit aussi le code de l'écran (`…CodeEcran`, S1, O1.1). Un objet que l'utilisateur ne peut pas lire n'a pas de
 * titre : la résolution passe par les use cases, donc par ses droits.
 */
export const titrer = async (valeur: unknown, resoudre: ResoudreTitre): Promise<unknown> => {
  const ids = new Set<string>()
  idsSeuls(valeur, ids)
  if (ids.size === 0) return valeur
  const titres = new Map<string, ReferenceTitree>()
  await Promise.all(
    [...ids].slice(0, MAX_TITRES).map(async (id) => {
      const type = PREFIXES[id.split('-')[0] ?? '']
      if (type === undefined) return
      const t = await resoudre(id, type).catch(() => null)
      if (t !== null) titres.set(id, t)
    }),
  )
  return titres.size === 0 ? valeur : ajouterTitres(valeur, titres)
}
