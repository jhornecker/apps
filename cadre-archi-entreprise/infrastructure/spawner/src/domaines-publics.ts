/**
 * Messageries grand public : un domaine de cette liste ne peut pas servir à filtrer les comptes d'un client
 * (n'importe qui peut y ouvrir une adresse). Refus `domaine_public` (LLD § 2.4 bis).
 */

/** Domaines exacts (et leurs sous-domaines). */
export const DOMAINES_PUBLICS_EXACTS: ReadonlySet<string> = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'orange.fr',
  'wanadoo.fr',
  'free.fr',
  'sfr.fr',
  'neuf.fr',
  'laposte.net',
  'bbox.fr',
  'aol.com',
  'zoho.com',
  'yandex.com',
  'yandex.ru',
  'mail.com',
  'mail.ru',
  'qq.com',
  '163.com',
  'tutanota.com',
  'tuta.io',
  'fastmail.com',
])

/**
 * Familles à suffixe variable (`hotmail.fr`, `hotmail.co.uk`, `yahoo.com`…) : le premier libellé suffit,
 * quel que soit le suffixe public qui suit (deux libellés au plus : `co.uk`, `com.br`).
 */
export const FAMILLES_PUBLIQUES: ReadonlySet<string> = new Set(['hotmail', 'live', 'outlook', 'yahoo', 'ymail', 'gmx', 'web', 'msn', 'icloud'])

/** Vrai si le domaine (déjà normalisé en minuscules, punycode) est une messagerie grand public ou un de ses sous-domaines. */
export const estDomainePublic = (domaine: string): boolean => {
  const libelles = domaine.split('.')
  for (let i = 0; i < libelles.length - 1; i++) {
    const suffixe = libelles.slice(i).join('.')
    if (DOMAINES_PUBLICS_EXACTS.has(suffixe)) return true
    const famille = libelles[i]
    const reste = libelles.length - i - 1
    if (famille !== undefined && FAMILLES_PUBLIQUES.has(famille) && reste >= 1 && reste <= 2) return true
  }
  return false
}
