<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneEcartEquipesApi } from '~/utils/equipes'

/**
 * Bandes de signal « capacité fixée − coût des équipes », une par portefeuille, sous le tableau de l'exercice (Budget, Suivi). Lecture seule : le serveur
 * calcule l'écart et le statut, la bande ne fait que l'écrire. Un signal, jamais une limite.
 */
const props = defineProps<{ portefeuilles: readonly { code: string; nom: string }[]; ecarts: ReadonlyMap<string, LigneEcartEquipesApi>; trimestre: string }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
const t2 = computed(() => props.trimestre.split('-').toReversed().join(' '))
const montant = (euros: number | null): string => formaterMontantK(Math.abs(euros ?? 0))
const bandes = computed(() => props.portefeuilles.map((p) => {
  const l = props.ecarts.get(p.code)
  const statut = l?.statut ?? 'aucune_equipe'
  const cout = montant(l?.coutTrimestre ?? null)
  const ecart = montant(l?.ecart ?? null)
  const texte = statut === 'aucune_equipe' ? t('equipes.bande_ecart.rien')
    : statut === 'cout_non_renseigne' ? t('equipes.bande_ecart.cout_manquant')
      : statut === 'capacite_non_fixee' ? t('equipes.bande_ecart.sans_capacite', { cout })
        : statut === 'depassement' ? t('equipes.bande_ecart.depassement', { cout, ecart })
          : statut === 'equilibre' ? t('equipes.bande_ecart.equilibre', { cout })
            : t('equipes.bande_ecart.disponible', { cout, ecart })
  return { ...p, statut, texte }
}))
</script>

<template>
  <ul
    class="bandes"
    data-testid="bandes-ecart-equipes"
  >
    <li
      v-for="b in bandes"
      :key="b.code"
      :class="`bande bande--${b.statut}`"
      :data-testid="`ecart-equipes-${b.code}`"
    >
      <strong>{{ b.nom }}</strong>
      <span>{{ t('equipes.bande_ecart.trimestre', { trimestre: t2 }) }} {{ b.texte }}</span>
      <span
        class="info"
        :title="t('equipes.ecart.aide')"
      >{{ t('equipes.glyphe_info') }}</span>
    </li>
  </ul>
</template>

<style scoped>
.bandes { display: grid; gap: 0.4rem; margin: 0.8rem 0 0; padding: 0; list-style: none; }
.bande { display: flex; flex-wrap: wrap; gap: 0.2rem 0.6rem; align-items: baseline; padding: 0.45rem 0.75rem; border-radius: var(--rayon-petit); background: var(--surface-douce); font-size: 0.875rem; }
.bande--disponible, .bande--equilibre { background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); }
.bande--depassement { background: color-mix(in srgb, var(--statut-attente) 18%, var(--surface)); }
.info { margin-left: auto; color: var(--texte-secondaire); cursor: help; }
</style>
