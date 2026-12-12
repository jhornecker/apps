// Écran « Exercice et campagnes » (UX-E04-F16) : contrats de l'API (`GET /budget/exercices/:id/syntheses-campagnes`, `.../apercu-ouverture`) et aides
// d'affichage. Aucun calcul métier : bases, retenus, écarts, atterrissage et campagnes « prévues » viennent du serveur ; ici, seulement de la mise en page
// (colonnes de la frise, coordonnées du graphe) et la traduction d'un choix du dialogue en paramètres de requête.

import type { PeriodeCampagneApi, EtatCampagneApi, SynthesesCampagnesApi } from '~/api/budget.types'
export type { PeriodeCampagneApi, EtatCampagneApi, PortefeuilleCampagneApi, SynthesePeriodeApi, AtterrissageApi, PeriodeAOuvrirApi, LecturePortefeuilleApi, SynthesesCampagnesApi, ApercuOuvertureApi } from '~/api/budget.types'

/** Une ligne du tableau des campagnes : une campagne ouverte ou clôturée, ou une période « prévue » (calculée par le serveur, jamais stockée). */
export type LigneCampagne = {
  campagne: string
  periode: PeriodeCampagneApi
  annuelle: boolean
  etat: EtatCampagneApi | 'prevue'
  trimestres: readonly string[]
  portefeuilles: readonly string[]
  base: number | null
  retenu: number | null
  ecart: number | null
  resteAAffecter: number | null
  /** Base de chaque portefeuille dans la campagne (serveur, figée si clôturée) ; vide pour une période prévue (seule la base totale est connue). */
  bases: Readonly<Record<string, number | null>>
}

/** Campagnes ouvertes ou clôturées et prévues, dans l'ordre que donne le serveur (`ordre`). */
export const lignesCampagnes = (s: SynthesesCampagnesApi): LigneCampagne[] => {
  const lignes = [
    ...s.campagnes.map((c): LigneCampagne => ({
      campagne: c.campagne, periode: c.periode, annuelle: c.nature === 'annuelle', etat: c.etat, trimestres: c.trimestres,
      portefeuilles: c.portefeuilles.map((p) => p.portefeuille), base: c.base, retenu: c.retenu, ecart: c.nature === 'annuelle' ? null : c.ecart,
      resteAAffecter: c.annuelle?.resteAAffecter ?? null, bases: Object.fromEntries(c.portefeuilles.map((p) => [p.portefeuille, p.base])),
    })),
    ...s.aOuvrir.map((a): LigneCampagne => ({
      campagne: a.campagne, periode: a.periode, annuelle: a.periode === 'annuelle', etat: 'prevue', trimestres: a.trimestres, portefeuilles: a.portefeuilles.map((p) => p.portefeuille),
      base: a.base, retenu: null, ecart: null, resteAAffecter: null, bases: Object.fromEntries(a.portefeuilles.map((p) => [p.portefeuille, p.base])),
    })),
  ]
  return s.ordre.flatMap((id) => lignes.filter((l) => l.campagne === id))
}

/** Position d'une campagne dans la frise de douze mois : mois de début (0 à 11) et nombre de mois, d'après ses trimestres et ceux de l'exercice. */
export const placeDansFrise = (trimestres: readonly string[], exercice: readonly string[]): { debut: number; duree: number } => {
  const premier = exercice.indexOf(trimestres[0] ?? '')
  return { debut: Math.max(0, premier) * 3, duree: Math.max(1, trimestres.length) * 3 }
}

/** Les douze mois de l'exercice (pour les libellés de la frise et du graphe), à partir de son mois de début. */
export const moisExercice = (annee: number, debutMois: number): Date[] => Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(annee, debutMois - 1 + m, 1)))

/** Géométrie du graphe cumulé (viewBox 560 × 230) : axes, disponible, retenu en trait plein jusqu'au dernier trimestre traité, projection en pointillé. */
export type GeometrieGraphe = {
  largeur: number
  bas: number
  gauche: number
  droite: number
  x: (mois: number) => number
  y: (euros: number) => number
  fin: number
}
export const geometrieGraphe = (disponible: number, total: number, dernierTraite: number): GeometrieGraphe => {
  const largeur = 560
  const bas = 200
  const haut = 16
  const gauche = 56
  const droite = 16
  const max = Math.max(disponible, total, 1) * 1.1
  return {
    largeur, bas, gauche, droite, fin: dernierTraite * 3,
    x: (m) => gauche + ((largeur - gauche - droite) * m) / 12,
    y: (v) => bas - ((bas - haut) * Math.max(0, v)) / max,
  }
}

/** Type choisi dans le dialogue d'ouverture. */
export const TYPES_OUVERTURE = ['annuelle', 'semestre', 'trimestre'] as const
export type TypeOuverture = (typeof TYPES_OUVERTURE)[number]
export const estTypeOuverture = (v: string): v is TypeOuverture => TYPES_OUVERTURE.some((t) => t === v)
/** Débuts possibles (rang du premier trimestre) par type. */
export const DEBUTS: Readonly<Record<TypeOuverture, readonly number[]>> = { annuelle: [1], semestre: [1, 3], trimestre: [1, 2, 3, 4] }
/** Période correspondant à un choix (pour les libellés) ; les paramètres envoyés au serveur sont `nature`, `debut`, `dureeTrimestres`. */
export const periodeDuChoix = (type: TypeOuverture, debut: number): PeriodeCampagneApi =>
  type === 'annuelle' ? 'annuelle' : type === 'semestre' ? (debut === 1 ? 's1' : 's2') : (['t1', 't2', 't3', 't4'] as const)[debut - 1] ?? 't1'
export const parametresOuverture = (type: TypeOuverture, debut: number): { nature: 'annuelle' | 'periode'; debut: number; dureeTrimestres: number } =>
  type === 'annuelle' ? { nature: 'annuelle', debut: 1, dureeTrimestres: 4 } : { nature: 'periode', debut, dureeTrimestres: type === 'semestre' ? 2 : 1 }
/** Type et début d'une période « prévue » (geste « Ouvrir » d'une ligne du tableau). */
export const choixDePeriode = (periode: PeriodeCampagneApi): { type: TypeOuverture; debut: number } =>
  periode === 'annuelle' ? { type: 'annuelle', debut: 1 } : periode.startsWith('s') ? { type: 'semestre', debut: periode === 's1' ? 1 : 3 } : { type: 'trimestre', debut: Number(periode.slice(1)) }

/** Paramètres de la requête de l'aperçu d'ouverture (le client y joint le chemin). `portefeuilles` absent : le serveur prend les proposés. */
export const requeteApercu = (type: TypeOuverture, debut: number, portefeuilles: readonly string[] | null): string => {
  const p = parametresOuverture(type, debut)
  const q = new URLSearchParams({ nature: p.nature, debut: String(p.debut), duree: String(p.dureeTrimestres) })
  if (portefeuilles !== null) q.set('portefeuilles', portefeuilles.join(','))
  return q.toString()
}

/** Sens d'un écart pour sa couleur : au-dessus de la base (ou du disponible), en dessous, ou nul. */
export const sensEcartCampagne = (ecart: number | null): 'depasse' | 'sous' | 'nul' => (ecart === null || ecart === 0 ? 'nul' : ecart > 0 ? 'depasse' : 'sous')

