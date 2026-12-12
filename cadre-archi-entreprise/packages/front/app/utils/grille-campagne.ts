import type { PeriodeCampagneApi, SynthesePeriodeApi, SynthesesCampagnesApi } from '~/utils/exercice-campagnes'
import type { Ligne } from '~/utils/tableau'
import type { GroupeGrilleCampagneApi, ColonneTriCampagne, CriteresCampagneApi, BlocGrilleCampagneApi, GrilleCampagneApi } from '~/api/budget.types'
export type { GroupeGrilleCampagneApi, ColonneTriCampagne, CriteresCampagneApi, LigneGrilleCampagneApi, ChoixRetentionApi, BlocGrilleCampagneApi, GrilleCampagneApi, LigneResteApi, VentilationAnnuelleApi, VentilationPeriodeApi, BandeauPeriodeApi, SyntheseCampagnePeriodeApi } from '~/api/budget.types'

/**
 * Étape « 1 · Arbitrer » d'une campagne (UX-E04-F17) : contrats de `GET /budget/campagnes/:id/grille` et `.../synthese`, critères dans l'URL, rangement des
 * lignes du tableau. Aucune règle : groupes, poids, cumul, ligne de base, tri et droits viennent du serveur ; ici on ne fait que ranger et nommer.
 */


// --- Campagne courante et étapes ---

export type EtapeCampagne = 'arbitrer' | 'planifier' | 'cloturer'
/** `?vue=grille` est l'étape Arbitrer, `?vue=cloture` l'étape Clôturer (F19) ; les vues Roadmap sont l'étape Planifier (Q4 : la Roadmap ne s'ouvre que par « 2 · Planifier »). */
export const etapeDeVue = (vue: string): EtapeCampagne => (vue === 'grille' ? 'arbitrer' : vue === 'cloture' ? 'cloturer' : 'planifier')
/** Vue ouverte par une étape : la grille, la Simplifiée, la clôture. */
export const vueDEtape = (e: EtapeCampagne): 'grille' | 'simplifiee' | 'cloture' => (e === 'arbitrer' ? 'grille' : e === 'cloturer' ? 'cloture' : 'simplifiee')
/** Campagnes proposées par le sélecteur : celles en cours, dans l'ordre du serveur. */
export const campagnesOuvertes = (s: SynthesesCampagnesApi): readonly SynthesePeriodeApi[] => s.campagnes.filter((c) => c.etat === 'en_cours')
/** La campagne demandée si elle est ouverte ; sinon la première de période en cours, sinon l'annuelle, sinon aucune. */
export const campagneParDefaut = (s: SynthesesCampagnesApi, demandee: unknown): string | null => {
  const ouvertes = campagnesOuvertes(s)
  if (typeof demandee === 'string' && s.campagnes.some((c) => c.campagne === demandee)) return demandee
  return (ouvertes.find((c) => c.nature === 'periode') ?? ouvertes[0] ?? s.campagnes[0])?.campagne ?? null
}
/** Période d'un identifiant de campagne (`EXE-2027-T1` → `t1`, `EXE-2027-A` → `annuelle`) ; nulle s'il n'en est pas un. */
export const periodeDeCampagne = (campagne: string | null): PeriodeCampagneApi | null => {
  const m = campagne === null ? null : /^EXE-\d{4}-(A|T[1-4]|S[12])$/.exec(campagne)
  if (m === null || m[1] === undefined) return null
  return m[1] === 'A' ? 'annuelle' : (m[1].toLowerCase() as PeriodeCampagneApi)
}
/**
 * Premier et dernier mois d'une campagne (fil d'Ariane : « janv. → mars »), d'après ses trimestres d'exercice (`2027-T1`) et le mois de début de l'exercice.
 * Le front ne compte rien : il place les trimestres rendus par le serveur dans le calendrier, pour que `Intl` les nomme.
 */
export const moisDeCampagne = (trimestres: readonly string[], annee: number, debutMois: number): { debut: Date; fin: Date } | null => {
  const rang = (t: string | undefined): number | null => { const m = /-T([1-4])$/.exec(t ?? ''); return m === null ? null : Number(m[1]) }
  const premier = rang(trimestres[0])
  const dernier = rang(trimestres.at(-1))
  if (premier === null || dernier === null) return null
  return { debut: new Date(Date.UTC(annee, debutMois - 1 + (premier - 1) * 3, 1)), fin: new Date(Date.UTC(annee, debutMois - 1 + (dernier - 1) * 3 + 2, 1)) }
}
export const exerciceDeCampagne = (campagne: unknown): string | null => (typeof campagne === 'string' && /^EXE-\d{4}-(A|T[1-4]|S[12])$/.test(campagne) ? campagne.slice(0, 8) : null)

// --- Critères ↔ URL ---

const COLONNES_TRI: readonly ColonneTriCampagne[] = ['initiative', 'titre', 'portefeuille', 'priorite', 'demarrage', 'build']
export const criteresCampagneDeRequete = (q: Record<string, unknown>): CriteresCampagneApi => {
  const [colonne, sens] = (typeof q['tri'] === 'string' ? q['tri'] : '').split(':')
  return {
    affichage: q['affichage'] === 'portefeuille' ? 'portefeuille' : 'classique',
    tri: (COLONNES_TRI as readonly string[]).includes(colonne ?? '') && (sens === 'asc' || sens === 'desc') ? { colonne: colonne as ColonneTriCampagne, sens } : null,
    ...(q['presentation'] === 'cout_valeur' || q['presentation'] === 'grille' ? { presentation: q['presentation'] } : {}),
    ...(typeof q['portefeuille'] === 'string' && q['portefeuille'] !== '' ? { portefeuille: q['portefeuille'] } : {}),
  }
}
export const requeteDeCriteresCampagne = (c: CriteresCampagneApi): Record<string, string> => ({
  ...(c.affichage === 'classique' ? {} : { affichage: c.affichage }),
  ...(c.tri === null ? {} : { tri: `${c.tri.colonne}:${c.tri.sens}` }),
  ...(c.presentation === undefined ? {} : { presentation: c.presentation }),
  ...(c.portefeuille === undefined ? {} : { portefeuille: c.portefeuille }),
})
// --- Colonnes et lignes du tableau ---

export const COLONNES_CAMPAGNE = [
  { cle: 'choix', groupe: 'identite', tri: false },
  { cle: 'initiative', groupe: 'identite', tri: true },
  { cle: 'titre', groupe: 'identite', tri: true },
  { cle: 'portefeuille', groupe: 'identite', tri: true },
  { cle: 'priorite', groupe: 'identite', tri: true },
  { cle: 'demarrage', groupe: 'planification', tri: true },
  { cle: 'build', groupe: 'budget', tri: true },
  { cle: 'cumul', groupe: 'budget', tri: false },
] as const
export const GROUPES_CAMPAGNE = [{ cle: 'identite', colonnes: 5 }, { cle: 'planification', colonnes: 1 }, { cle: 'budget', colonnes: 2 }] as const

/** Une ligne repère (en-tête de bloc, intitulé de groupe, ligne de base, atterrissage) : une seule cellule sur toute la largeur. */
export type RepereCampagne =
  | { genre: 'bloc'; bloc: BlocGrilleCampagneApi }
  | { genre: 'groupe'; groupe: GroupeGrilleCampagneApi; nombre: number; suite: boolean }
  | { genre: 'base'; bloc: BlocGrilleCampagneApi; reste: number | null }
  | { genre: 'atterrissage' }
export type LigneTableauCampagne = Ligne & { _cle: string; _type: 'ligne' | 'repere'; repere?: RepereCampagne }

const intituleVisible = (g: GroupeGrilleCampagneApi, groupes: BlocGrilleCampagneApi['groupes']): boolean => {
  const n = (x: GroupeGrilleCampagneApi): number => groupes.find((y) => y.groupe === x)?.lignes.length ?? 0
  // Maquette : « Retenues dans T1 » ne s'intitule que sous des engagées ; les groupes comptés de l'annuelle ne s'intitulent pas.
  if (g === 'retenues') return n('engagees_avant') > 0 && n('retenues') > 0
  return g !== 'retenues_ou_projetees' && n(g) > 0
}

/**
 * Lignes du `Tableau`, dans l'ordre du serveur : en-tête de bloc (par portefeuille), intitulé de chaque groupe, la ligne de base avant la ligne que le serveur
 * désigne (`ligneBase.avant`) ou après les lignes comptées, avec le reste ; en classique de période, l'atterrissage de l'exercice en dernier.
 */
export const lignesCampagne = (g: GrilleCampagneApi): readonly LigneTableauCampagne[] => {
  const repere = (cle: string, r: RepereCampagne): LigneTableauCampagne => ({ _cle: cle, _type: 'repere', repere: r })
  const lignes = g.blocs.flatMap((bloc, b) => {
    const sortie: LigneTableauCampagne[] = g.criteres.affichage === 'portefeuille' && bloc.portefeuille !== null ? [repere(`bloc-${String(b)}`, { genre: 'bloc', bloc })] : []
    const comptes = bloc.groupes.filter((x) => x.groupe === 'engagees_avant' || x.groupe === 'retenues' || x.groupe === 'retenues_ou_projetees')
    const dernierCompte = comptes.at(-1)?.groupe
    const suiteNonRetenues = bloc.groupes.some((x) => x.groupe === 'a_arbitrer_dabord' && x.lignes.length > 0)
    for (const x of bloc.groupes) {
      if (intituleVisible(x.groupe, bloc.groupes)) sortie.push(repere(`groupe-${String(b)}-${x.groupe}`, { genre: 'groupe', groupe: x.groupe, nombre: x.lignes.length, suite: x.groupe === 'autres' && suiteNonRetenues }))
      for (const l of x.lignes) {
        if (bloc.ligneBase?.avant === l.initiative) sortie.push(repere(`base-${String(b)}`, { genre: 'base', bloc, reste: null }))
        sortie.push({ ...l, _cle: l.initiative, _type: 'ligne' })
      }
      if (x.groupe === dernierCompte && bloc.ligneBase !== null && bloc.ligneBase.avant === null) sortie.push(repere(`base-${String(b)}`, { genre: 'base', bloc, reste: bloc.ligneBase.reste }))
    }
    return sortie
  })
  return g.nature === 'periode' && g.criteres.affichage === 'classique' ? [...lignes, repere('atterrissage', { genre: 'atterrissage' })] : lignes
}

/** Classes d'une ligne : repère, ligne écartée (ni retenue ni projetée), ligne au-delà de la base (période). */
export const classeLigneCampagne = (l: LigneTableauCampagne, nature: GrilleCampagneApi['nature']): string | undefined => {
  if (l._type === 'repere') return `repere ${l.repere?.genre ?? ''}`
  if (l['dedans'] !== true) return 'ecartee'
  return l['auDela'] === true && nature === 'periode' ? 'au-dela' : undefined
}
