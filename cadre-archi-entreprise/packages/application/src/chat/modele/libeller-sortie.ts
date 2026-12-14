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
