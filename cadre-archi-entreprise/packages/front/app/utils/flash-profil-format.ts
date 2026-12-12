/** Montant en euros, forme courte (« 8,4 M € ») par Intl selon la langue. */
export const eurosCompacts = (valeur: number, langue: string): string =>
  new Intl.NumberFormat(langue, { style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: 1 }).format(valeur)
