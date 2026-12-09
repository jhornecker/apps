<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { lienFiche } from '~/utils/ids'

/**
 * RV5 (UX-E04-F17) : les initiatives sans budget de la campagne, signalées au-dessus de la grille, chacune avec un lien pour la chiffrer (onglet Budget de sa
 * fiche, dans un nouvel onglet). La liste vient du serveur.
 */
defineProps<{ initiatives: readonly { id: string; titre: string }[]; portee: string }>()
const { t } = useI18n()
</script>

<template>
  <div
    v-if="initiatives.length > 0"
    class="sans-budget"
    role="status"
    data-testid="sans-budget"
  >
    <span aria-hidden="true">{{ t('budget.symbole.alerte') }}</span>
    <p>
      <b>{{ t('budget.arbitrer.sans_budget.titre', { n: initiatives.length }, initiatives.length) }}</b>
      {{ t('budget.arbitrer.sans_budget.texte', { portee }) }}
      <template
        v-for="(i, n) in initiatives"
        :key="i.id"
      >
        <template v-if="n > 0">
          {{ t('budget.symbole.point') }}
        </template>
        <a
          :href="`${lienFiche(i.id)}?onglet=budget`"
          target="_blank"
          rel="noopener"
          :data-testid="`chiffrer-${i.id}`"
        >{{ t('budget.arbitrer.sans_budget.chiffrer', { id: i.id, titre: i.titre }) }}<span class="visuel-cache"> {{ t('budget.arbitrer.nouvel_onglet') }}</span></a>
      </template>
    </p>
  </div>
</template>

<style scoped>
.sans-budget { display: flex; gap: 0.6rem; padding: 0.6rem 0.85rem; border-radius: var(--rayon); background: var(--bandeau-depasse-fond); color: var(--texte); font-size: 0.88rem; border: 1px solid var(--grille-au-dela-trait); }
.sans-budget p { margin: 0; }
a { color: var(--couleur-accent); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
