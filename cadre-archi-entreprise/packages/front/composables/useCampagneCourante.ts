import { computed, ref, type Ref } from 'vue'
import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'
import { campagneParDefaut, campagnesOuvertes, urlGrilleCampagne, type CriteresCampagneApi, type GrilleCampagneApi, type SyntheseCampagnePeriodeApi } from '~/utils/grille-campagne'

/**
 * Campagne courante de la page Arbitrage (UX-E04-F17) : les campagnes de l'exercice (`listerSynthesesCampagnes`, pour le sélecteur), la synthèse de la
 * campagne choisie (bandeau) et sa grille. Une réponse périmée (exercice, campagne ou critères changés entre-temps) est jetée. Aucune règle ici.
 */
export const useCampagneCourante = (criteres: Ref<CriteresCampagneApi>) => {
  const api = useApi()
  const syntheses = ref<SynthesesCampagnesApi | undefined>(undefined)
  const campagne = ref<string | null>(null)
  const synthese = ref<SyntheseCampagnePeriodeApi | undefined>(undefined)
  const grille = ref<GrilleCampagneApi | undefined>(undefined)
  const erreur = ref(false)
  let numero = 0
  let lecture = 0
  const ouvertes = computed(() => (syntheses.value === undefined ? [] : campagnesOuvertes(syntheses.value)))

  /** Relit la synthèse et la grille de la campagne courante (après une écriture, un changement de critères). */
  const relire = async (avecGrille = true): Promise<void> => {
    const id = campagne.value
    if (id === null) return
    const mien = ++numero
    try {
      const [s, g] = await Promise.all([
        api.lire<SyntheseCampagnePeriodeApi>(`budget/campagnes/${encodeURIComponent(id)}/synthese`),
        avecGrille ? api.lire<GrilleCampagneApi>(urlGrilleCampagne(id, criteres.value)) : Promise.resolve(undefined),
      ])
      if (mien !== numero) return
      synthese.value = s
      if (g !== undefined) grille.value = g
      erreur.value = false
    } catch {
      if (mien !== numero) return
      erreur.value = true
    }
  }
  /** Lit les campagnes de l'exercice, retient la campagne demandée (ou celle par défaut), puis sa synthèse et sa grille. */
  const charger = async (exercice: string, demandee: unknown, avecGrille = true): Promise<void> => {
    const mienne = ++lecture
    let lues: SynthesesCampagnesApi
    try {
      lues = await api.lire<SynthesesCampagnesApi>(`budget/exercices/${encodeURIComponent(exercice)}/syntheses-campagnes`)
    } catch {
      if (mienne === lecture) erreur.value = true
      return
    }
    // Un autre exercice a été demandé entre-temps : cette lecture est périmée.
    if (mienne !== lecture) return
    syntheses.value = lues
    const choisie = campagneParDefaut(lues, demandee)
    if (choisie !== campagne.value) grille.value = undefined
    campagne.value = choisie
    await relire(avecGrille)
  }
  const choisir = async (id: string, avecGrille = true): Promise<void> => {
    campagne.value = id
    grille.value = undefined
    synthese.value = undefined
    await relire(avecGrille)
  }
  return { syntheses, ouvertes, campagne, synthese, grille, erreur, charger, choisir, relire }
}
