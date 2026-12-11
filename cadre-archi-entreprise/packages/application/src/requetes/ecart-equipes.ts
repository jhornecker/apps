import { CodeParametre, ecartCapaciteEquipes, equipeActiveAuTrimestre, err, ExerciceId, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, TrimestreEquipe, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireExercice, type DepsExerciceRequete } from './exercice.ts'

// Écart entre la capacité fixée par Budget et Arbitrage et le coût facial des équipes actives d'un trimestre, par portefeuille. Un signal de
// pilotage en lecture seule (Roadmap, Budget, Équipes) : rien n'en dépend, rien n'est bloqué. Tout est calculé ici, le front affiche.

/** Le trimestre « AAAA-Tn » porte son exercice (`EXE-AAAA`) : la capacité est l'enveloppe de cet exercice. */
export const EntreeEcartEquipes = z.strictObject({ trimestre: TrimestreEquipe })
export type EntreeEcartEquipes = z.input<typeof EntreeEcartEquipes>

export const LigneEcartEquipes = z.object({
  portefeuille: z.string(), libelle: z.string(),
  coutTrimestre: z.number().int().nullable(), equipesSansCout: z.number().int().min(0), etpStaffes: z.number().min(0),
  coutAnnuel: z.number().int().nullable(), capaciteAnnuelle: z.number().int().nullable(), ecartAnnuel: z.number().int().nullable(),
  capaciteTrimestre: z.number().int().nullable(), ecart: z.number().int().nullable(),
  statut: z.enum(['aucune_equipe', 'cout_non_renseigne', 'capacite_non_fixee', 'disponible', 'depassement', 'equilibre']),
  statutAnnuel: z.enum(['aucune_equipe', 'cout_non_renseigne', 'capacite_non_fixee', 'disponible', 'depassement', 'equilibre']),
})
/** `horsTrimestre` : codes des équipes actives mais hors de leur période ce trimestre (leur coût n'est pas compté) ; le front les grise. */
export const SortieEcartEquipes = z.object({ trimestre: z.string(), portefeuilles: z.array(LigneEcartEquipes), horsTrimestre: z.array(z.string()) })
export type SortieEcartEquipes = z.infer<typeof SortieEcartEquipes>

export const lireEcartEquipes =
  (deps: DepsExerciceRequete) =>
  async (entree: EntreeEcartEquipes): Promise<Result<SortieEcartEquipes, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireEcartEquipes')
    if (!acces.ok) return acces
    const lu = EntreeEcartEquipes.safeParse(entree)
    if (!lu.success) return err(validation('trimestre', 'valeur_invalide'))
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const { equipes, portefeuilles } = etat.parametrage
    // Sans l'extension Budget ou sans droit sur l'exercice, aucune capacité n'est fixée : l'écart le dit au lieu de le calculer.
    const exercice = await lireExercice(deps)({ id: ExerciceId.parse(`EXE-${lu.data.trimestre.slice(0, 4)}`) })
    const enveloppes = exercice.ok ? exercice.valeur.exercice.portefeuilles : []
    return ok({
      trimestre: lu.data.trimestre,
      horsTrimestre: equipes.filter((e) => e.active && !equipeActiveAuTrimestre(e, lu.data.trimestre)).map((e) => e.code),
      portefeuilles: portefeuilles.map((p) => {
        // Capacité = enveloppe du portefeuille pour la campagne (le quart par trimestre) : plus de capacité interne en ETP.
        const annuelle = enveloppes.find((x) => x.portefeuille === p.code)?.enveloppe ?? null
        const ecart = ecartCapaciteEquipes(equipes, p.code, lu.data.trimestre, annuelle === null ? null : Math.round(annuelle / 4), annuelle)
        return { portefeuille: p.code, libelle: p.libelle, ...ecart }
      }),
    })
  }

// --- Aperçu du voyant de la fenêtre d'enveloppe (LLD exercice-budgetaire § 2.3) : rien n'est stocké. ---------------------------------------

export const EntreeApercuEcartEquipes = z.strictObject({
  trimestre: TrimestreEquipe,
  portefeuille: CodeParametre,
  /** Enveloppe annuelle saisie, en euros ; absente : non fixée (voyant gris). */
  enveloppe: z.number().int().min(0).max(100_000_000_000).optional(),
})
export type EntreeApercuEcartEquipes = z.input<typeof EntreeApercuEcartEquipes>

/** Voyant de la fenêtre : `gris` tant que l'enveloppe ou le coût manque, `vert` si l'enveloppe couvre le coût du trimestre, `rouge` sinon. Un signal, jamais une limite. */
export const VoyantEnveloppe = z.enum(['vert', 'rouge', 'gris'])
export const SortieApercuEcartEquipes = z.object({ ligne: LigneEcartEquipes, voyant: VoyantEnveloppe })
export type SortieApercuEcartEquipes = z.infer<typeof SortieApercuEcartEquipes>

export const voyantEcart = (ecart: number | null): z.infer<typeof VoyantEnveloppe> => (ecart === null ? 'gris' : ecart >= 0 ? 'vert' : 'rouge')

/** L'écart du portefeuille comme si l'enveloppe annuelle valait la saisie : même calcul que `lireEcartEquipes`, sans lire l'enveloppe enregistrée. */
export const apercuEcartEquipes =
  (deps: DepsExerciceRequete) =>
  async (entree: EntreeApercuEcartEquipes): Promise<Result<SortieApercuEcartEquipes, ErreurCommande>> => {
    const acces = autoriser(deps, 'apercuEcartEquipes')
    if (!acces.ok) return acces
    const lu = EntreeApercuEcartEquipes.safeParse(entree)
    if (!lu.success) return err(validation(String(lu.error.issues[0]?.path[0] ?? ''), 'valeur_invalide'))
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const p = etat.parametrage.portefeuilles.find((x) => x.code === lu.data.portefeuille)
    if (p === undefined) return err(validation('portefeuille', 'portefeuille_inconnu'))
    const annuelle = lu.data.enveloppe ?? null
    const ecart = ecartCapaciteEquipes(etat.parametrage.equipes, p.code, lu.data.trimestre, annuelle === null ? null : Math.round(annuelle / 4), annuelle)
    return ok({ ligne: { portefeuille: p.code, libelle: p.libelle, ...ecart }, voyant: voyantEcart(ecart.ecart) })
  }
