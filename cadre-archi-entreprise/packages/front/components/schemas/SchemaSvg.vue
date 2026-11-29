<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { couper, points, type DispositionApi } from '~/utils/schemas'

/**
 * Aperçu d'un schéma C1 ou C2 : la géométrie vient du serveur (même disposition que le pptx), dessinée en SVG par
 * des éléments Vue. Les textes sont interpolés (échappés), jamais injectés en HTML. Couleurs par variables CSS.
 */
const props = defineProps<{ disposition: DispositionApi; titre: string }>()
const { t } = useI18n()
const fleche = `fleche-${useId()}`
const vue = computed(() => `0 0 ${String(props.disposition.largeur)} ${String(props.disposition.hauteur)}`)
</script>

<template>
  <svg
    class="schema"
    role="img"
    :viewBox="vue"
    :aria-label="titre"
    preserveAspectRatio="xMidYMid meet"
  >
    <title>{{ titre }}</title>
    <defs>
      <marker
        :id="fleche"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="8"
        markerHeight="8"
        orient="auto"
      >
        <path
          class="fleche"
          d="M0 0L10 5L0 10z"
        />
      </marker>
    </defs>
    <g
      v-if="disposition.perimetre"
      class="perimetre"
    >
      <rect
        :x="disposition.perimetre.x"
        :y="disposition.perimetre.y"
        :width="disposition.perimetre.l"
        :height="disposition.perimetre.h"
        rx="6"
      />
      <text
        :x="disposition.perimetre.x + 12"
        :y="disposition.perimetre.y + 20"
      >{{ t('schemas.perimetre') }}</text>
    </g>
    <g
      v-for="n in disposition.noeuds"
      :key="n.cle"
      :class="['element', `element--${n.type}`]"
      :data-cle="n.cle"
    >
      <title>{{ n.nom }}{{ n.description ? ` — ${n.description}` : '' }}</title>
      <rect
        :x="n.x"
        :y="n.y"
        :width="n.l"
        :height="n.h"
        rx="10"
      />
      <text
        class="nom"
        :x="n.x + n.l / 2"
        :y="n.y + 32"
        text-anchor="middle"
      >{{ couper(n.nom, 26) }}</text>
      <text
        v-if="n.description"
        class="detail"
        :x="n.x + n.l / 2"
        :y="n.y + 52"
        text-anchor="middle"
      >{{ couper(n.description, 34) }}</text>
      <text
        class="detail"
        :x="n.x + n.l / 2"
        :y="n.y + 74"
        text-anchor="middle"
      >[{{ t(`schemas.type.${n.type}`) }}]</text>
    </g>
    <g
      v-for="(l, i) in disposition.liens"
      :key="`${l.de}-${l.vers}-${String(i)}`"
      class="relation"
    >
      <polyline
        :points="points(l)"
        :marker-end="`url(#${fleche})`"
      />
      <text
        :x="l.lx"
        :y="l.ly - 4"
        text-anchor="middle"
      >{{ couper(l.libelle + (l.technologie ? ` [${l.technologie}]` : ''), 40) }}</text>
    </g>
  </svg>
</template>

<style scoped>
.schema { width: 100%; height: auto; max-height: 34rem; display: block; font-family: var(--police); }
.perimetre rect { fill: none; stroke: var(--texte-secondaire); stroke-width: 1.5; stroke-dasharray: 7 5; }
.perimetre text { fill: var(--texte-secondaire); font-size: 13px; font-weight: 600; }
.element rect { stroke: var(--texte-secondaire); stroke-width: 1; fill: var(--surface-douce); }
.element text { fill: var(--texte); }
.element .nom { font-size: 15px; font-weight: 700; }
.element .detail { font-size: 12px; }
.element--systeme rect, .element--application rect { fill: var(--couleur-accent); stroke: var(--couleur-accent); }
.element--composant rect { fill: color-mix(in srgb, var(--couleur-accent) 70%, var(--surface)); stroke: var(--couleur-accent); }
.element--systeme text, .element--application text, .element--composant text { fill: var(--couleur-sur-accent); }
.element--personne rect { fill: color-mix(in srgb, var(--couleur-accent) 14%, var(--surface)); stroke: var(--couleur-accent); }
.element--base rect { fill: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); stroke: var(--couleur-accent); }
.relation polyline { fill: none; stroke: var(--texte); stroke-width: 1.5; }
.relation text { fill: var(--texte); font-size: 12px; paint-order: stroke; stroke: var(--surface); stroke-width: 4px; stroke-linejoin: round; }
.fleche { fill: var(--texte); }
</style>
