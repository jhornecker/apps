<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { EnteteBandeApi } from '~/api/budget.types'

/**
 * La ligne de pilotage du budget, le modèle de l'en-tête de la Roadmap : « N initiatives · enveloppe · engagé · projeté · atterrissage · reste ou dépassement ».
 * Un seul composant pour la Clôture, les bandeaux, le Récapitulatif et le Suivi. Tous les chiffres viennent de la synthèse budgétaire du serveur (`entete`) ;
 * rien n'est calculé ici. Le reste et le dépassement sont toujours en positif et nommés (décision du porteur, 13 déc.).
 */
defineProps<{ entete: EnteteBandeApi; nom?: string; total?: boolean; sansInitiatives?: boolean }>()
const { t } = useI18n()
const f = useFormatBudget()
const k = (v: number | null): string => (v === null ? t('budget.roadmap.indefini') : f.formaterK(v))
</script>

<template>
  <p
    class="entete-budget"
    :class="{ total }"
    data-testid="entete-budget"
  >
    <strong
      v-if="nom"
      class="nom"
    >{{ nom }}</strong>
    <span v-if="!sansInitiatives">{{ t('budget.roadmap.entete.initiatives', { n: entete.initiatives }, entete.initiatives) }}</span>
    <span>{{ t('budget.roadmap.entete.enveloppe') }} <b>{{ k(entete.enveloppe) }}</b></span>
    <span>{{ t('budget.roadmap.entete.engage') }} <b>{{ k(entete.engage) }}</b></span>
    <span>{{ t('budget.roadmap.entete.projete') }} <b>{{ k(entete.projete) }}</b></span>
    <span>{{ t('budget.roadmap.entete.atterrissage') }} <b>{{ k(entete.atterrissage) }}</b></span>
    <b
      v-if="entete.ecart !== null"
      :class="entete.ecart > 0 ? 'depasse' : 'reste'"
      data-testid="entete-ecart"
    >{{ f.resteOuDepassement(entete.ecart) }}</b>
    <span class="extra"><slot /></span>
  </p>
</template>

<style scoped>
.entete-budget { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.3rem 1.1rem; margin: 0.3rem 0; padding: 0.5rem 0.75rem; font-size: 0.8125rem; background: var(--surface-douce); border-left: 3px solid var(--couleur-accent); border-radius: var(--rayon-petit); }
.entete-budget.total { font-weight: 600; background: var(--surface-douce); }
.nom { min-width: 7rem; }
.depasse { color: var(--texte-ecart); }
.reste { color: var(--statut-conforme); }
.extra { margin-left: auto; font-size: 0.75rem; color: var(--texte-secondaire); }
</style>
