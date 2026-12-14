import type { ChampEdition } from '~/utils/edition'

/**
 * Formulaire « Modifier » d'une initiative en quatre rubriques (UX-E20, décisions I3 et I5) : identité, rattachement, calendrier, coût et valeur.
 * Le calendrier est une rubrique à part (`CalendrierSaisie`, aperçu et écriture par le serveur) : elle n'a pas de champ de `modifierObjet`.
 * Taille, charge, accompagnement et fin sont calculés par le serveur (`calcules`, `calendrier` de la fiche) ; le coût se saisit dans
 * Planning et budget (le budget fait foi) ; ni échéance ni devise.
 */
export type RubriqueFormulaire = { cle: string; champs: readonly ChampEdition[] }

const RUBRIQUES_INITIATIVE: readonly { cle: string; champs: readonly string[] }[] = [
  { cle: 'identite', champs: ['titre', 'categorie', 'origine', 'corps'] },
  { cle: 'rattachement', champs: ['portefeuille', 'porteur', 'sponsor', 'tags'] },
  { cle: 'calendrier', champs: [] },
  { cle: 'cout', champs: ['valeur.valeurAttendue'] },
]

/** Les rubriques sans champ propre (calendrier, coût) restent : elles portent un composant, pas un champ de `modifierObjet`. */
export const rubriquesInitiative = (champs: readonly ChampEdition[]): readonly RubriqueFormulaire[] =>
  RUBRIQUES_INITIATIVE
    .map((r) => ({ cle: r.cle, champs: r.champs.flatMap((cle) => champs.filter((c) => c.cle === cle)) }))
    .filter((r) => r.champs.length > 0 || r.cle === 'calendrier' || r.cle === 'cout')

/** « 2027-T3 » → « T3 2027 » : mise en forme seule (le calcul des dates est fait par le serveur). */
export const libelleTrimestre = (code: string): string => {
  const m = /^(\d{4})-T([1-4])$/.exec(code)
  return m === null ? code : `T${m[2]} ${m[1]}`
}

/**
 * Fin d'une initiative depuis un début et une durée, pour l'onglet Gouvernance seulement (`VoletBudgetRevue`, UX-E21, simulé jusqu'à R6).
 * Ne sert plus à la fiche initiative : ailleurs, la fin vient du serveur (`calendrier`, aperçu).
 */
export const resoudreCalendrier = (e: { mode: 'debut'; debut: string; fin: string; duree: string; build: string; coutTrimestriel: number | null }): { debut: string; fin: string } => {
  const m = /^(\d{4})-T([1-4])$/.exec(e.debut.trim().toUpperCase())
  const n = Number(e.duree)
  if (m === null || !Number.isInteger(n) || n < 1) return { debut: m === null ? '' : e.debut.trim().toUpperCase(), fin: '' }
  const rang = Number(m[1]) * 4 + (Number(m[2]) - 1) + (n - 1)
  return { debut: e.debut.trim().toUpperCase(), fin: `${Math.floor(rang / 4)}-T${(rang % 4) + 1}` }
}
