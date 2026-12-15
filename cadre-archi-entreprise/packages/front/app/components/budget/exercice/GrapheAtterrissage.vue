<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { geometrieGraphe, moisExercice, sensEcartCampagne } from '~/utils/exercice-campagnes'

/**
 * Graphe cumulé de l'exercice (F16) : disponible (horizontale), rythme du disponible (tirets), retenu en trait plein jusqu'à la fin du trimestre traité le plus
 * avancé (`dernierTraite`, serveur), projection en pointillé jusqu'à la fin de l'exercice. SVG sans `style` en ligne (CSP) ; les montants viennent du serveur.
 */
const props = defineProps<{ annee: number; debutMois: number; disponible: number; engage: number; total: number; ecart: number | null; dernierTraite: number; description?: string | undefined }>()
const { t, locale } = useI18n()
const { formaterK, resteOuDepassement } = useFormatBudget()
const g = computed(() => geometrieGraphe(props.disponible, props.total, props.dernierTraite))
const reperes = computed(() => {
  const f = new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' })
  const mois = moisExercice(props.annee, props.debutMois)
  return [0, 3, 6, 9, 12].map((m) => ({ m, x: g.value.x(m), libelle: f.format(mois[Math.min(m, 11)] ?? new Date(0)) }))
})
const pt = (m: number, v: number): string => `${g.value.x(m)},${g.value.y(v)}`
const sens = computed(() => sensEcartCampagne(props.ecart))
</script>

<template>
  <figure
    class="graphe"
    data-testid="graphe-atterrissage"
  >
    <svg
      :viewBox="`0 0 ${g.largeur} 230`"
      role="img"
      :aria-label="t('budget.exercice_campagnes.graphe.titre')"
      :aria-describedby="description"
    >
      <line
        class="axe"
        :x1="g.gauche"
        :y1="g.bas"
        :x2="g.largeur - g.droite"
        :y2="g.bas"
      />
      <text
        v-for="r in reperes"
        :key="r.m"
        class="lib"
        :x="r.x"
        :y="g.bas + 16"
        text-anchor="middle"
      >{{ r.libelle }}</text>
      <line
        class="dispo"
        :x1="g.gauche"
        :y1="g.y(disponible)"
        :x2="g.largeur - g.droite"
        :y2="g.y(disponible)"
      />
      <text
        class="lib"
        :x="g.gauche - 4"
        :y="g.y(disponible) + 4"
        text-anchor="end"
      >{{ formaterK(disponible) }}</text>
      <polyline
        class="base"
        :points="`${pt(0, 0)} ${pt(12, disponible)}`"
      />
      <polyline
        v-if="g.fin > 0"
        class="reel"
        data-testid="graphe-reel"
        :points="`${pt(0, 0)} ${pt(g.fin, engage)}`"
      />
      <polyline
        class="proj"
        data-testid="graphe-projection"
        :points="`${pt(g.fin, g.fin > 0 ? engage : 0)} ${pt(12, total)}`"
      />
      <circle
        class="point"
        :cx="g.x(12)"
        :cy="g.y(total)"
        r="4"
      />
      <text
        class="lib fort"
        :class="sens"
        :x="g.x(12) - 6"
        :y="g.y(total) - 8"
        text-anchor="end"
      >{{ t('budget.exercice_campagnes.graphe.atterrissage', { montant: formaterK(total), ecart: resteOuDepassement(ecart) }) }}</text>
      <text
        v-if="g.fin > 0"
        class="lib"
        :x="g.x(g.fin) - 4"
        :y="g.y(engage) - 10"
        text-anchor="end"
      >{{ t('budget.exercice_campagnes.graphe.retenus', { montant: formaterK(engage) }) }}</text>
    </svg>
    <figcaption class="legende">
      <span><i class="l-dispo" />{{ t('budget.exercice_campagnes.graphe.disponible') }}</span>
      <span><i class="l-base" />{{ t('budget.exercice_campagnes.graphe.legende_base') }}</span>
      <span><i class="l-reel" />{{ t('budget.exercice_campagnes.graphe.legende_reel') }}</span>
      <span><i class="l-proj" />{{ t('budget.exercice_campagnes.graphe.legende_projection') }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.graphe { margin: 0; }
svg { width: 100%; height: auto; display: block; }
.axe { stroke: var(--graphe-axe); }
.lib { font-size: 11px; fill: var(--texte-secondaire); }
.lib.fort { font-weight: 700; }
.lib.depasse { fill: var(--statut-ecart); }
.lib.sous { fill: var(--statut-conforme); }
.dispo { stroke: var(--statut-ecart); stroke-width: 2; }
.base { fill: none; stroke: var(--couleur-accent); stroke-width: 2; stroke-dasharray: 6 4; }
.reel { fill: none; stroke: var(--texte); stroke-width: 2.5; }
.proj { fill: none; stroke: var(--statut-attente); stroke-width: 2.5; stroke-dasharray: 3 3; }
.point { fill: var(--statut-attente); }
.legende { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; font-size: 0.8rem; color: var(--texte-secondaire); margin-top: 0.4rem; }
.legende i { display: inline-block; width: 1.4rem; margin-right: 0.35rem; vertical-align: middle; border-top: 2px solid var(--texte); }
.legende .l-dispo { border-color: var(--statut-ecart); }
.legende .l-base { border-color: var(--couleur-accent); border-top-style: dashed; }
.legende .l-proj { border-color: var(--statut-attente); border-top-style: dotted; }
</style>
