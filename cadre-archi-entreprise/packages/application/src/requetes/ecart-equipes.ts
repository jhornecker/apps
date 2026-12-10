import { ecartCapaciteEquipes, equipeActiveAuTrimestre, err, ExerciceId, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, TrimestreEquipe, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireExercice, type DepsExerciceRequete } from './exercice.ts'

// Écart entre la capacité fixée par Budget et Arbitrage et le coût facial des équipes actives d'un trimestre, par portefeuille. Un signal de
// pilotage en lecture seule (Roadmap, Budget, Équipes) : rien n'en dépend, rien n'est bloqué. Tout est calculé ici, le front affiche.

/** Le trimestre « AAAA-Tn » porte son exercice (`EXE-AAAA`) : la capacité fixée est celle de cet exercice. */
export const EntreeEcartEquipes = z.strictObject({ trimestre: TrimestreEquipe })
export type EntreeEcartEquipes = z.input<typeof EntreeEcartEquipes>

export const LigneEcartEquipes = z.object({
  portefeuille: z.string(), libelle: z.string(),
  coutTrimestre: z.number().int().nullable(), equipesSansCout: z.number().int().min(0),
  capaciteTrimestre: z.number().int().nullable(), ecart: z.number().int().nullable(),
  statut: z.enum(['aucune_equipe', 'cout_non_renseigne', 'capacite_non_fixee', 'disponible', 'depassement', 'equilibre']),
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
    const capacites = exercice.ok ? exercice.valeur.complements.portefeuilles : {}
    return ok({
      trimestre: lu.data.trimestre,
      horsTrimestre: equipes.filter((e) => e.active && !equipeActiveAuTrimestre(e, lu.data.trimestre)).map((e) => e.code),
      portefeuilles: portefeuilles.map((p) => {
        const annuelle = capacites[p.code]?.capaciteEuros
        const ecart = ecartCapaciteEquipes(equipes, p.code, lu.data.trimestre, annuelle === undefined ? null : Math.round(annuelle / 4))
        return { portefeuille: p.code, libelle: p.libelle, ...ecart }
      }),
    })
  }
