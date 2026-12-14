import { useApiBudget } from '~/api/budget'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EtapeExercice } from '~/components/budget/EtapesExercice.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'
import type { SyntheseCampagnePeriodeApi } from '~/utils/grille-campagne'

/**
 * Sous-titres du fil de l'exercice budgétaire (UX-E25-F02) : l'état de chacune des quatre étapes, en k€, lu dans `GET .../syntheses-campagnes` et dans la synthèse de la
 * campagne annuelle. Aucune règle : le montant, le reste ou le dépassement et l'état de clôture sont ceux du serveur ; en cas d'échec de lecture, les sous-titres s'effacent.
 */
export const useEtatEtapesExercice = () => {
  const { t } = useI18n()
  const api = useApiBudget()
  const { formaterMontantK } = useFormatBudget()
  const syntheses = ref<SynthesesCampagnesApi | undefined>(undefined)
  const annuelle = ref<SyntheseCampagnePeriodeApi | undefined>(undefined)
  let numero = 0
  const charger = async (exercice: string): Promise<void> => {
    const mien = ++numero
    try {
      const lues = await api.lireSynthesesCampagnes({ exercice })
      const a = lues.campagnes.find((c) => c.nature === 'annuelle')
      const synthese = a === undefined ? undefined : await api.lireSyntheseCampagne({ campagne: a.campagne })
      if (mien !== numero) return
      syntheses.value = lues
      annuelle.value = synthese
    } catch {
      if (mien !== numero) return
      syntheses.value = undefined
      annuelle.value = undefined
    }
  }
  const sousTitres = computed<Partial<Record<EtapeExercice, string>>>(() => {
    const s = syntheses.value
    if (s === undefined) return {}
    const nbAnnuelles = s.campagnes.filter((c) => c.nature === 'annuelle').length
    const b = s.budget
    // L'Arbitrage dit ce que dit le bandeau de l'annuelle : « retenus » et « reste » (ou « dépassement ») de la synthèse unique, pas l'engagé seul.
    const v = annuelle.value?.bandeau.ventilation ?? null
    const retenu = v?.retenus.total ?? annuelle.value?.synthese.retenu ?? b.retenu
    const ecartAnnuel = v === null ? (annuelle.value?.synthese.annuelle?.resteAAffecter ?? null) : v.reste.total
    const depasse = v?.reste.etat === 'depasse'
    const reste = ecartAnnuel === null ? '' : t(depasse ? 'budget.format.depassement' : 'budget.format.reste', { valeur: formaterMontantK(ecartAnnuel) })
    const cloturee = annuelle.value?.synthese.etat === 'cloturee'
    return {
      campagnes: t('budget.etat_etapes.campagnes', { annuelles: t('budget.etat_etapes.annuelles', nbAnnuelles), periodes: s.campagnes.length - nbAnnuelles }),
      enveloppes: b.enveloppes === null ? t('budget.etat_etapes.enveloppes_a_fixer') : t('budget.etat_etapes.enveloppes', { montant: formaterMontantK(b.enveloppes), n: b.portefeuilles.length }),
      arbitrage: [t('budget.etat_etapes.retenu', { montant: formaterMontantK(retenu) }), reste].filter((x) => x !== '').join(' · '),
      cloture: t(cloturee ? 'budget.etat_etapes.cloture_faite' : annuelle.value?.bandeau.clotureEnFinExercice === false ? 'budget.etat_etapes.cloture_possible' : 'budget.etat_etapes.cloture_fin'),
    }
  })
  return { sousTitres, charger }
}
