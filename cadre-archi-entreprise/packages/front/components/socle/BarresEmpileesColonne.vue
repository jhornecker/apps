<script setup lang="ts">
import type { ColonneBarres, RectBarre } from '~/utils/barres-empilees'

/**
 * Une colonne des barres empilées (UX-E04-F09, L6) : zone de survol, segments (hachurés pour un reliquat), étiquette du trimestre, signe d'alerte. Focalisable ; elle émet la visée
 * (survol, focus), la sortie (départ, perte du focus) et l'annulation (Échap). Aucune valeur n'est calculée ici : la géométrie arrive de `BarresEmpilees`.
 */
defineProps<{
  colonne: ColonneBarres; actif: boolean; etiquette: string; rects: readonly RectBarre[]
  zoneX: number; zoneY: number; zoneLargeur: number; zoneHauteur: number; largeurBarre: number; centre: number; yLibelle: number; idMotif: string
  /** Ordonnée du repère propre à la colonne (UX-E04-F18) ; nul : aucun. */
  yRepere?: number | null
}>()
defineEmits<{ viser: []; quitter: []; annuler: [] }>()
</script>

<template>
  <g
    class="colonne"
    :class="{ alerte: colonne.alerte, estompee: colonne.estompee, actif }"
    role="img"
    tabindex="0"
    :aria-label="etiquette"
    :data-colonne="colonne.cle"
    @mouseenter="$emit('viser')"
    @mouseleave="$emit('quitter')"
    @focus="$emit('viser')"
    @blur="$emit('quitter')"
    @keydown.esc="$emit('annuler')"
    @click="$emit('viser')"
  >
    <rect
      class="zone-survol"
      :x="zoneX"
      :y="zoneY"
      :width="zoneLargeur"
      :height="zoneHauteur"
    />
    <template
      v-for="r in rects"
      :key="r.cle"
    >
      <rect
        :class="['segment', r.classe]"
        :x="r.x"
        :y="r.y"
        :width="largeurBarre"
        :height="r.hauteur"
        :fill="r.reliquat ? `url(#${idMotif})` : undefined"
        :opacity="r.clair ? 0.4 : undefined"
        :data-clair="r.clair ? '' : undefined"
      />
      <rect
        v-if="r.hachure"
        class="voile"
        :x="r.x"
        :y="r.y"
        :width="largeurBarre"
        :height="r.hauteur"
        :fill="`url(#${idMotif}-voile)`"
        aria-hidden="true"
      />
    </template>
    <line
      v-if="yRepere != null"
      class="repere-colonne"
      :x1="zoneX + 2"
      :x2="zoneX + zoneLargeur - 2"
      :y1="yRepere"
      :y2="yRepere"
      data-repere-colonne
    />
    <text
      class="axe"
      :x="centre"
      :y="yLibelle"
      text-anchor="middle"
    >
      {{ colonne.libelle }}
    </text>
    <text
      v-if="colonne.alerte"
      class="signe-alerte"
      :x="centre"
      :y="zoneY + 10"
      text-anchor="middle"
      aria-hidden="true"
    >
      !
    </text>
  </g>
</template>

<style scoped>
.zone-survol { fill: transparent; }
.colonne { outline: none; }
.colonne.actif .zone-survol, .colonne:focus-visible .zone-survol { fill: color-mix(in srgb, var(--couleur-accent) 10%, transparent); stroke: var(--couleur-accent); stroke-width: 1.5; }
.colonne.estompee .segment { opacity: 0.55; }
.colonne.alerte .segment { stroke: var(--graphe-alerte); stroke-width: 1.5; }
.signe-alerte { fill: var(--graphe-alerte); font-size: 12px; font-weight: 700; }
.axe { fill: var(--texte-secondaire); font-size: 11px; }
.segment { stroke: var(--surface); stroke-width: 0.75; }
.segment.teinte-0 { fill: var(--portefeuille-0); }
.segment.teinte-1 { fill: var(--portefeuille-1); }
.segment.teinte-2 { fill: var(--portefeuille-2); }
.segment.teinte-3 { fill: var(--portefeuille-3); }
.segment.teinte-4 { fill: var(--portefeuille-4); }
.segment.teinte-5 { fill: var(--portefeuille-5); }
.segment.teinte-6 { fill: var(--portefeuille-6); }
.segment.run { fill: var(--graphe-run); }
.voile { pointer-events: none; }
.repere-colonne { stroke: var(--graphe-repere); stroke-width: 1.75; stroke-dasharray: 6 4; pointer-events: none; }
.colonne { cursor: pointer; }
.segment.reliquat { stroke: var(--graphe-reliquat); stroke-width: 1; }
</style>
