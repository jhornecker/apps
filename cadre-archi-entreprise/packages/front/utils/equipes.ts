/** Référentiel des équipes tel que `GET /equipes` le rend, et ce que les écrans en lisent (le serveur calcule capacités, usages et niveaux). */
export type EquipeApi = { code: string; libelle: string; portefeuille: string | null; personnes: number; active: boolean; initiatives: number; lots: number
  /** Enveloppe de coût (euros) et période (« AAAA-Tn »), nulles tant qu'elles ne sont pas renseignées ; `coutTrimestriel` est calculé par le serveur. */
  internes: number | null; coutInternes: number | null; externes: number | null; coutExternes: number | null; coutTrimestriel: number | null; debut: string | null; fin: string | null }
export type GroupeEquipesApi = { portefeuille: string | null; libelle: string | null; capacite: number; equipes: readonly EquipeApi[] }
export type TexteNonReconnuApi = { texte: string; lots: number; initiatives: number }
export type EquipesApi = {
  groupes: readonly GroupeEquipesApi[]
  nonReconnues: readonly TexteNonReconnuApi[]
  droits: { declarer: boolean; rattacher: boolean }
  erreur: string | null
  source: 'fichier' | 'defaut'
}

/** Ce que dit la valeur d'équipe stockée sur une initiative ou un lot : une équipe déclarée, ou un ancien texte libre « non reconnu ». */
export type EquipeLueApi =
  | { genre: 'declaree'; code: string; libelle: string; portefeuille: string | null; active: boolean }
  | { genre: 'non_reconnue'; texte: string }

/** Équipe proposée à la saisie ; le serveur dit dans quel groupe elle tombe. */
export type ChoixEquipeApi = { code: string; libelle: string; portefeuille: string | null; groupe: 'portefeuille' | 'transverse' | 'autre' }
export const GROUPES_CHOIX: readonly ChoixEquipeApi['groupe'][] = ['portefeuille', 'transverse', 'autre']

/** Valeur du choix « ancien texte non reconnu » dans une liste d'équipes : il se garde tel quel tant qu'on n'en change pas. */
export const TEXTE_NON_RECONNU = '__texte__'

/** Code d'équipe à mettre dans un champ de saisie : celui de l'équipe déclarée, le repère du texte non reconnu, ou vide (hérité ou aucune). */
export const valeurDeChamp = (e: EquipeLueApi | null | undefined): string => (e === null || e === undefined ? '' : e.genre === 'declaree' ? e.code : TEXTE_NON_RECONNU)

/** Texte lisible d'une équipe lue (libellé ou ancien texte). */
export const texteEquipe = (e: EquipeLueApi | null | undefined): string => (e === null || e === undefined ? '' : e.genre === 'declaree' ? e.libelle : e.texte)

/** Classe de couleur d'un niveau de charge servi par le serveur (`orange`, `rouge`) ; rien d'autre n'est calculé ici. */
export type NiveauChargeApi = 'normal' | 'orange' | 'rouge'

/** Écart entre la capacité fixée (Budget et Arbitrage) et le coût des équipes actives d'un trimestre, tel que `GET /equipes/ecart` le rend : un signal, calculé par le serveur. */
export type StatutEcartEquipes = 'aucune_equipe' | 'cout_non_renseigne' | 'capacite_non_fixee' | 'disponible' | 'depassement' | 'equilibre'
export type LigneEcartEquipesApi = { portefeuille: string; libelle: string; coutTrimestre: number | null; equipesSansCout: number; etpStaffes: number; coutAnnuel: number | null; capaciteAnnuelle: number | null; ecartAnnuel: number | null; statutAnnuel: StatutEcartEquipes; capaciteTrimestre: number | null; ecart: number | null; statut: StatutEcartEquipes }
/** Aperçu du voyant de la fenêtre d'enveloppe (`GET /equipes/ecart/apercu`) : calculé par le serveur, rien n'est stocké. */
export type ApercuEcartEquipesApi = { ligne: LigneEcartEquipesApi; voyant: 'vert' | 'rouge' | 'gris' }
/** Aperçu du coût facial de la fenêtre d'équipe (`GET /equipes/apercu-cout`). */
export type ApercuCoutEquipeApi = { coutTrimestriel: number | null }
/** Délai avant de demander un aperçu au serveur pendant la frappe (ms). */
export const DELAI_APERCU_EQUIPES = 250
export type EcartEquipesApi = { trimestre: string; portefeuilles: readonly LigneEcartEquipesApi[]; horsTrimestre: readonly string[] }

/** Trimestres proposés à la saisie d'une période (affichage seul : le serveur valide « AAAA-Tn »). */
export const trimestresProposes = (anneeCentrale: number): readonly string[] =>
  [anneeCentrale - 1, anneeCentrale, anneeCentrale + 1, anneeCentrale + 2].flatMap((a) => [1, 2, 3, 4].map((q) => `${String(a)}-T${String(q)}`))
/** Trimestre de référence d'une année affichée : le trimestre en cours si l'année est l'actuelle, sinon le premier. */
export const trimestreDeReference = (annee: number, maintenant: Date = new Date()): string =>
  `${String(annee)}-T${String(maintenant.getFullYear() === annee ? Math.floor(maintenant.getMonth() / 3) + 1 : 1)}`
