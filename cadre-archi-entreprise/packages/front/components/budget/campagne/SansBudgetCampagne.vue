<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Accordeon from '~/components/socle/Accordeon.vue'
import { lienFiche } from '~/utils/ids'

/**
 * RV5 (UX-E04-F17) : les initiatives sans budget de la campagne, signalées au-dessus de la grille, chacune avec un lien pour la chiffrer (onglet Budget de sa
 * fiche, dans un nouvel onglet). La liste vient du serveur.
 */
defineProps<{ initiatives: readonly { id: string; titre: string }[]; portee: string }>()
const { t } = useI18n()
</script>

<template>
  <Accordeon
    v-if="initiatives.length > 0"
    class="sans-budget"
    :titre="t('budget.arbitrer.sans_budget.titre', { n: initiatives.length }, initiatives.length)"
    ton="alerte"
    data-testid="sans-budget"
  >
    <template #icone>
      <svg
        class="info"
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      ><circle
        cx="12"
        cy="12"
        r="9"
      /><path d="M12 11v5" /><path d="M12 8h.01" /></svg>
    </template>
    <p>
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
  </Accordeon>
</template>

<style scoped>
/* Accordéon fermé par défaut : seul le titre prend de la place, le détail et les liens s'ouvrent au clic. */
.sans-budget { font-size: 0.88rem; }
.sans-budget p { margin: 0; padding: 0.6rem 1rem; }
.info { flex: none; color: var(--texte-secondaire); }
a { color: var(--couleur-accent); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
