<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneEcartEquipesApi } from '~/utils/equipes'

/**
 * Signal « capacité fixée − coût des équipes » d'un portefeuille pour un trimestre, en lecture seule (Roadmap, Budget, Équipes). Le serveur
 * calcule l'écart et le statut ; ici on ne fait que les écrire. Un signal, jamais une limite : rien n'est bloqué. Sans équipe, la pastille s'efface.
 */
const props = defineProps<{ ligne: LigneEcartEquipesApi | undefined; trimestre: string; court?: boolean; annuel?: boolean }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
const t2 = computed(() => props.trimestre.split('-').toReversed().join(' '))
const montant = (euros: number | null): string => formaterMontantK(Math.abs(euros ?? 0))
const complet = computed(() => {
  const l = props.ligne
  if (l === undefined || l.statut === 'aucune_equipe') return ''
  if (l.statut === 'cout_non_renseigne') return t(props.annuel === true ? 'equipes.ecart.court_cout_non_renseigne' : 'equipes.ecart.cout_non_renseigne')
  if (l.statut === 'capacite_non_fixee') return t('equipes.ecart.capacite_non_fixee', { cout: montant(l.coutTrimestre) })
  if (props.annuel === true && (l.statut === 'depassement' || l.statut === 'disponible')) return t(`equipes.ecart.annuel_${l.statut}`, { ecart: montant(l.ecartAnnuel) })
  if (l.statut === 'depassement') return t('equipes.ecart.depassement', { trimestre: t2.value, ecart: montant(l.ecart) })
  if (l.statut === 'equilibre') return t('equipes.ecart.equilibre', { trimestre: t2.value })
  return t('equipes.ecart.disponible', { trimestre: t2.value, ecart: montant(l.ecart) })
})
// Version courte (étiquette étroite de la Roadmap) : le signe et le montant ; le détail est dans l'infobulle.
const texte = computed(() => {
  const l = props.ligne
  if (props.court !== true || l === undefined || complet.value === '') return complet.value
  if (l.statut === 'disponible') return t('equipes.ecart.court_disponible', { ecart: montant(l.ecart) })
  if (l.statut === 'depassement') return t('equipes.ecart.court_depassement', { ecart: montant(l.ecart) })
  return l.statut === 'cout_non_renseigne' ? t('equipes.ecart.court_cout_non_renseigne') : t('equipes.ecart.court_incomplet')
})
const couleur = computed(() => (props.ligne?.statut === 'depassement' ? 'attente' : props.ligne?.statut === 'disponible' || props.ligne?.statut === 'equilibre' ? 'conforme' : 'brouillon'))
</script>

<template>
  <span
    v-if="texte !== ''"
    class="ecart-equipes"
    :data-testid="`ecart-equipes-${ligne?.portefeuille ?? ''}`"
    :title="`${complet} — ${t('equipes.ecart.aide')}`"
  >
    <Pill
      :libelle="texte"
      :couleur="couleur"
    />
  </span>
</template>
