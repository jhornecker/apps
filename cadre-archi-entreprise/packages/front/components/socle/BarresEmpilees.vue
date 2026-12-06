<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watchEffect } from 'vue'
import MotifHachure from '~/components/socle/MotifHachure.vue'
import BarresEmpileesTableau from '~/components/socle/BarresEmpileesTableau.vue'
import { negatifs, positifs, rectsColonne, totalColonne, type ColonneBarres, type EntreeLegendeBarres, type RepereBarres } from '~/utils/barres-empilees'

/**
 * Barres empilées (UX-E04-F09) : un graphique en SVG pour la Roadmap de campagne (budget par trimestre, besoin en ETP). Il ne calcule rien : les colonnes, leurs
 * segments et les repères arrivent déjà totalisés ; seule l'échelle (le maximum des valeurs reçues) et la mise en page sont d'ici. Aucun attribut `style` en ligne.
 * Segments : `teinte` 0 à 6 (variables `--portefeuille-N`), `run` (`--graphe-run`), `reliquat` (hachuré). Valeurs négatives : sous la ligne zéro.
 * Chaque colonne se focalise ; au survol et au focus, le slot `infobulle` s'affiche sous le graphique (jamais de HTML injecté). Un tableau équivalent est lu par les lecteurs d'écran.
 */
export type { ColonneBarres, EntreeLegendeBarres, RepereBarres, SegmentBarre } from '~/utils/barres-empilees'
const props = withDefaults(defineProps<{
  colonnes: readonly ColonneBarres[]
  reperes?: readonly RepereBarres[]
  /** Légende des segments (pastilles des portefeuilles, hachuré, run), avant les repères. */
  legende?: readonly EntreeLegendeBarres[]
  titre: string
  formater: (valeur: number) => string
  /** Libellé du séparateur (« exercice suivant »). */
  libelleSeparateur?: string
}>(), { reperes: () => [], legende: () => [], libelleSeparateur: undefined })

const LARGEUR = 640
const HAUTEUR = 260
const HAUT = 14
const BAS = 30
/** Étroit (téléphone) : la police des étiquettes grossit (le dessin est réduit à l'échelle) et la marge gauche s'élargit pour les valeurs de l'axe. */
const figure = ref<HTMLElement | null>(null)
const etroit = ref(false)
let observateur: ResizeObserver | undefined
onMounted(() => {
  if (figure.value === null || typeof ResizeObserver === 'undefined') return
  observateur = new ResizeObserver(([e]) => { etroit.value = (e?.contentRect.width ?? LARGEUR) < 520 })
  observateur.observe(figure.value)
})
onBeforeUnmount(() => observateur?.disconnect())
const GAUCHE = computed(() => (etroit.value ? 112 : 56))
const zone = HAUTEUR - HAUT - BAS
const pas = computed(() => (LARGEUR - GAUCHE.value) / Math.max(props.colonnes.length, 1))
const largeurBarre = computed(() => pas.value * 0.6)
/** Échelle : le maximum des valeurs reçues (colonnes et repères), jamais une règle métier. */
const maximum = computed(() => Math.max(1e-9, ...props.colonnes.map(positifs), ...props.reperes.map((r) => r.valeur)))
const minimum = computed(() => Math.min(0, ...props.colonnes.map(negatifs)))
const echelle = computed(() => zone / (maximum.value - minimum.value))
const yZero = computed(() => HAUT + maximum.value * echelle.value)
const y = (valeur: number): number => yZero.value - valeur * echelle.value
const x = (i: number): number => GAUCHE.value + i * pas.value + (pas.value - largeurBarre.value) / 2

const rects = (c: ColonneBarres, i: number) => rectsColonne(c, x(i), y, echelle.value)
const graduations = computed(() => [0, 0.5, 1].map((f) => maximum.value * f))
const actif = ref<number | null>(null)
const idMotif = useId()
const gauchePct = computed(() => (actif.value === null ? 0 : ((GAUCHE.value + (actif.value + 0.5) * pas.value) / LARGEUR) * 100))
const bulle = ref<HTMLElement | null>(null)
/** Position horizontale de la bulle : variable CSS posée par le CSSOM (pas d'attribut `style`, CSP). */
watchEffect(() => bulle.value?.style.setProperty('--gauche', `${String(Math.min(Math.max(gauchePct.value, 15), 85))}%`), { flush: 'post' })
const etiquette = (c: ColonneBarres): string => `${c.libelle} : ${props.formater(totalColonne(c))}`
</script>

<template>
  <figure
    ref="figure"
    class="barres"
    :class="{ etroit }"
  >
    <svg
      class="graphe"
      :viewBox="`0 0 ${String(LARGEUR)} ${String(HAUTEUR)}`"
      role="group"
      :aria-label="titre"
      preserveAspectRatio="xMidYMid meet"
    >
      <MotifHachure :id="idMotif" />
      <MotifHachure
        :id="`${idMotif}-voile`"
        variante="voile"
      />
      <g
        v-for="g in graduations"
        :key="g"
        aria-hidden="true"
      >
        <line
          class="graduation"
          :x1="GAUCHE"
          :x2="LARGEUR"
          :y1="y(g)"
          :y2="y(g)"
        />
        <text
          class="axe"
          :x="GAUCHE - 6"
          :y="y(g) + 4"
          text-anchor="end"
        >{{ formater(g) }}</text>
      </g>
      <g
        v-for="(c, i) in colonnes"
        :key="c.cle"
        class="colonne"
        :class="{ alerte: c.alerte, estompee: c.estompee, actif: actif === i }"
        role="img"
        tabindex="0"
        :aria-label="etiquette(c)"
        :data-colonne="c.cle"
        @mouseenter="actif = i"
        @mouseleave="actif = null"
        @focus="actif = i"
        @blur="actif = null"
        @keydown.esc="actif = null"
      >
        <rect
          class="zone-survol"
          :x="GAUCHE + i * pas"
          :y="HAUT"
          :width="pas"
          :height="zone"
        />
        <template
          v-for="r in rects(c, i)"
          :key="r.cle"
        >
          <rect
            :class="['segment', r.classe]"
            :x="r.x"
            :y="r.y"
            :width="largeurBarre"
            :height="r.hauteur"
            :fill="r.reliquat ? `url(#${idMotif})` : undefined"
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
        <text
          class="axe"
          :x="x(i) + largeurBarre / 2"
          :y="HAUTEUR - 10"
          text-anchor="middle"
        >{{ c.libelle }}</text>
        <text
          v-if="c.alerte"
          class="signe-alerte"
          :x="x(i) + largeurBarre / 2"
          :y="HAUT + 10"
          text-anchor="middle"
          aria-hidden="true"
        >!</text>
      </g>
      <line
        v-for="r in reperes"
        :key="r.cle"
        :class="['repere', r.genre]"
        :x1="GAUCHE"
        :x2="LARGEUR"
        :y1="y(r.valeur)"
        :y2="y(r.valeur)"
        :data-repere="r.cle"
      />
      <line
        class="zero"
        :x1="GAUCHE"
        :x2="LARGEUR"
        :y1="yZero"
        :y2="yZero"
        aria-hidden="true"
      />
      <g
        v-for="(c, i) in colonnes.filter((k) => k.separateurApres)"
        :key="`sep-${c.cle}`"
        aria-hidden="true"
      >
        <line
          class="separateur"
          :x1="GAUCHE + (colonnes.indexOf(c) + 1) * pas"
          :x2="GAUCHE + (colonnes.indexOf(c) + 1) * pas"
          :y1="HAUT"
          :y2="HAUTEUR - BAS"
        />
        <text
          v-if="i === 0 && libelleSeparateur"
          class="axe"
          :x="GAUCHE + (colonnes.indexOf(c) + 1) * pas + 4"
          :y="HAUT + 10"
        >{{ libelleSeparateur }}</text>
      </g>
    </svg>
    <ul
      class="legende"
      aria-hidden="true"
    >
      <li
        v-for="e in legende"
        :key="e.cle"
        :data-legende="e.cle"
      >
        <span :class="['pastille', e.genre, e.genre === 'teinte' ? `teinte-${String(e.teinte ?? 0)}` : '']" />{{ e.libelle }}
      </li>
      <li
        v-for="r in reperes"
        :key="r.cle"
      >
        <span :class="['trait', r.genre]" />{{ r.libelle }} : {{ formater(r.valeur) }}
      </li>
    </ul>
    <div
      v-if="actif !== null && $slots['infobulle'] && colonnes[actif]"
      ref="bulle"
      class="bulle"
      role="tooltip"
    >
      <slot
        name="infobulle"
        :colonne="colonnes[actif]"
        :index="actif"
      />
    </div>
    <BarresEmpileesTableau
      :colonnes="colonnes"
      :titre="titre"
      :formater="formater"
    />
  </figure>
</template>

<style scoped>
.barres { position: relative; margin: 0; display: grid; gap: 0.4rem; }
.graphe { width: 100%; height: auto; max-height: 20rem; overflow: visible; }
.graduation { stroke: var(--graphe-axe); stroke-width: 1; stroke-dasharray: 2 3; }
.zero { stroke: var(--graphe-axe); stroke-width: 1.5; }
.axe { fill: var(--texte-secondaire); font-size: 11px; }
.zone-survol { fill: transparent; }
.colonne { outline: none; }
.colonne.actif .zone-survol, .colonne:focus-visible .zone-survol { fill: color-mix(in srgb, var(--couleur-accent) 10%, transparent); stroke: var(--couleur-accent); stroke-width: 1.5; }
.colonne.estompee .segment { opacity: 0.55; }
.colonne.alerte .segment { stroke: var(--graphe-alerte); stroke-width: 1.5; }
.signe-alerte { fill: var(--graphe-alerte); font-size: 12px; font-weight: 700; }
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
.segment.reliquat { stroke: var(--graphe-reliquat); stroke-width: 1; }
.repere { stroke-width: 1.75; stroke-dasharray: 6 4; pointer-events: none; }
.repere.repere { stroke: var(--graphe-repere); }
.repere.capacite { stroke: var(--graphe-capacite); stroke-dasharray: none; }
.repere.moyenne { stroke: var(--graphe-moyenne); }
.separateur { stroke: var(--bordure-forte); stroke-width: 1.5; stroke-dasharray: 4 3; }
.legende { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; margin: 0; padding: 0; list-style: none; font-size: 0.8125rem; color: var(--texte-secondaire); }
.legende li { display: inline-flex; align-items: center; gap: 0.35rem; }
.pastille { display: inline-block; width: 0.75rem; height: 0.75rem; border-radius: 50%; background: var(--graphe-run); }
.pastille.hachure { border-radius: 2px; background: repeating-linear-gradient(45deg, var(--graphe-reliquat) 0 2px, var(--surface) 2px 4px); }
.pastille.teinte-0 { background: var(--portefeuille-0); }
.pastille.teinte-1 { background: var(--portefeuille-1); }
.pastille.teinte-2 { background: var(--portefeuille-2); }
.pastille.teinte-3 { background: var(--portefeuille-3); }
.pastille.teinte-4 { background: var(--portefeuille-4); }
.pastille.teinte-5 { background: var(--portefeuille-5); }
.pastille.teinte-6 { background: var(--portefeuille-6); }
.trait { display: inline-block; width: 1.25rem; border-top: 2px dashed var(--graphe-repere); }
.trait.capacite { border-top: 2px solid var(--graphe-capacite); }
.trait.moyenne { border-top: 2px dashed var(--graphe-moyenne); }
.bulle {
  left: var(--gauche, 50%); position: absolute; bottom: 2.2rem; z-index: 5; transform: translateX(-50%); min-width: 12rem; max-width: min(22rem, 90%); padding: 0.55rem 0.75rem; font-size: 0.8125rem;
  background: var(--surface); color: var(--texte); border: 1px solid var(--bordure-forte); border-radius: var(--rayon); box-shadow: var(--ombre); pointer-events: none;
}
.barres.etroit .axe { font-size: 20px; }
.barres.etroit .signe-alerte { font-size: 22px; }
</style>
