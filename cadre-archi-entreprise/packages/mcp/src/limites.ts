import { LIMITES_CHAT } from '@cadre/application'

/** Plafonds du serveur MCP : taille des échanges, nombre de requêtes d'un lot, taille d'un résultat d'outil. */
export const LIMITES_MCP = {
  /** Corps d'une requête JSON-RPC (octets). */
  corpsOctets: 64 * 1024,
  /** Requêtes d'un lot JSON-RPC. */
  lot: 10,
  /** Résultat d'un outil : le plafond du registre (identique à celui du chat). */
  resultatCaracteres: LIMITES_CHAT.resultatOutil,
  /** Longueur du nom d'un outil ou d'une méthode. */
  nom: 100,
} as const

/** Compte les échecs d'authentification par IP, avant toute vérification coûteuse (jetons forgés en masse). */
export const compteurEchecs = (max: number, fenetreMs: number) => {
  const parIp = new Map<string, { n: number; fin: number }>()
  return {
    bloque: (ip: string): boolean => {
      const e = parIp.get(ip)
      return e !== undefined && e.fin > Date.now() && e.n >= max
    },
    /** Compte un échec ; vrai si la limite est atteinte. */
    depasse: (ip: string): boolean => {
      const maintenant = Date.now()
      const e = parIp.get(ip)
      const courant = e !== undefined && e.fin > maintenant ? e : { n: 0, fin: maintenant + fenetreMs }
      courant.n += 1
      parIp.set(ip, courant)
      if (parIp.size > 10_000) for (const [k, v] of parIp) if (v.fin <= maintenant) parIp.delete(k)
      return courant.n > max
    },
  }
}
