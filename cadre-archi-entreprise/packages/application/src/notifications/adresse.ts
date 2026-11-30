const EST_ADRESSE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/

/** Longueur maximale d'une adresse (RFC 5321) : le plafond évite un temps quadratique sur un identifiant forgé. */
const MAX_ADRESSE = 254

/** Forme `local@domaine.tld` sans espace ni séparateur de liste. */
export const estAdresse = (valeur: string): boolean => valeur.length <= MAX_ADRESSE && EST_ADRESSE.test(valeur)
