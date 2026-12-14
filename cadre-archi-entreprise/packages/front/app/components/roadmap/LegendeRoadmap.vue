<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Légende des vues Simple (portefeuilles, planifiée / retenue / non retenue, badge) et Détaillée (lot daté, « à la suite », avant le démarrage), UX-E12-L2.
 * Les portefeuilles sont ceux de la page (code et teinte servis) ; sans Budget, ni retenue ni projetée.
 */
defineProps<{ detail: boolean; avecBudget: boolean; portefeuilles: readonly { code: string; libelle: string; teinte: number }[] }>()
const { t } = useI18n()
</script>

<template>
  <ul
    class="legende"
    data-testid="legende-roadmap"
  >
    <template v-if="!detail">
      <li
        v-for="p in portefeuilles"
        :key="p.code"
      >
        <i
          class="point"
          :class="`teinte-${String(p.teinte)}`"
        />{{ p.libelle }}
      </li>
      <template v-if="avecBudget">
        <li><i class="echantillon planifiee" />{{ t('barre_temps.etat.planifiee') }}</li>
        <li><i class="echantillon retenue-contour" />{{ t('barre_temps.etat.retenue') }}</li>
        <li><i class="echantillon non-retenue" />{{ t('barre_temps.etat.non_retenue') }}</li>
      </template>
      <li><span class="badge">{{ t('roadmap.legende.badge_exemple') }}</span>{{ t('roadmap.legende.badge') }}</li>
    </template>
    <template v-else>
      <li><i class="echantillon retenue" />{{ t('roadmap.legende.lot_date') }}</li>
      <li><i class="echantillon retenue suite" />{{ t('roadmap.legende.lot_suite') }}</li>
      <li><i class="echantillon retenue alerte" />{{ t('roadmap.legende.lot_avant') }}</li>
    </template>
  </ul>
</template>

<style scoped>
.legende { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; margin: 0; padding: 0; list-style: none; font-size: 0.82rem; color: var(--texte-secondaire); }
.legende li { display: inline-flex; align-items: center; gap: 0.35rem; }
.point { --c: var(--portefeuille-0); display: inline-block; width: 0.7rem; height: 0.7rem; border-radius: 50%; background: var(--c); }
.teinte-1 { --c: var(--portefeuille-1); }
.teinte-2 { --c: var(--portefeuille-2); }
.teinte-3 { --c: var(--portefeuille-3); }
.teinte-4 { --c: var(--portefeuille-4); }
.teinte-5 { --c: var(--portefeuille-5); }
.teinte-6 { --c: var(--portefeuille-6); }
.echantillon { display: inline-block; width: 1.3rem; height: 0.8rem; border-radius: 3px; background: var(--portefeuille-1); }
.echantillon.retenue-contour { background: transparent; border: 2px solid var(--portefeuille-1); box-sizing: border-box; }
.echantillon.non-retenue { background: transparent; border: 2px dashed var(--portefeuille-1); box-sizing: border-box; }
.echantillon.suite { outline: 2px dashed var(--texte-secondaire); outline-offset: -3px; }
.echantillon.alerte { box-shadow: 0 0 0 2px var(--statut-ecart); }
.badge { display: inline-flex; align-items: center; justify-content: center; min-width: 1.15rem; height: 1.15rem; border-radius: 999px; background: var(--statut-ecart); color: var(--couleur-sur-statut); font-size: 0.7rem; font-weight: 700; }
</style>
