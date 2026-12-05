<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Barres empilées (UX-E04-F09) : un graphique en SVG pour la Roadmap de campagne (budget par trimestre, besoin en ETP). Il ne calcule rien : les colonnes, leurs
 * segments et les repères arrivent déjà totalisés ; seule l'échelle (le maximum des valeurs reçues) et la mise en page sont d'ici. Aucun attribut `style` en ligne.
 * Segments : `teinte` 0 à 6 (variables `--portefeuille-N`), `run` (`--graphe-run`), `reliquat` (hachuré). Valeurs négatives : sous la ligne zéro.
 * Chaque colonne se focalise ; au survol et au focus, le slot `infobulle` s'affiche sous le graphique (jamais de HTML injecté). Un tableau équivalent est lu par les lecteurs d'écran.
 */
export type SegmentBarre = { readonly cle: string; readonly libelle: string; readonly valeur: number; readonly genre: 'teinte' | 'run' | 'reliquat'; readonly teinte?: number }
export type ColonneBarres = {
  readonly cle: string
  readonly libelle: string
  readonly segments: readonly SegmentBarre[]
  /** Un séparateur est tracé après cette colonne (limite d'exercice). */
  readonly separateurApres?: boolean
  /** Colonne mise en évidence (dépassement de capacité). */
  readonly alerte?: boolean
  /** Colonne hors de l'exercice : estompée. */
  readonly estompee?: boolean
}
export type RepereBarres = { readonly cle: string; readonly libelle: string; readonly valeur: number; readonly genre: 'repere' | 'capacite' | 'moyenne' }
const props = withDefaults(defineProps<{
  colonnes: readonly ColonneBarres[]
  reperes?: readonly RepereBarres[]
  titre: string
  formater: (valeur: number) => string
  /** Libellé du séparateur (« exercice suivant »). */
  libelleSeparateur?: string
}>(), { reperes: () => [], libelleSeparateur: undefined })
const { t } = useI18n()

const LARGEUR = 640
const HAUTEUR = 260
const GAUCHE = 56
const HAUT = 14
const BAS = 30
const zone = HAUTEUR - HAUT - BAS
const pas = computed(() => (LARGEUR - GAUCHE) / Math.max(props.colonnes.length, 1))
const largeurBarre = computed(() => pas.value * 0.6)
const positifs = (c: ColonneBarres): number => c.segments.reduce((s, x) => s + Math.max(0, x.valeur), 0)
const negatifs = (c: ColonneBarres): number => c.segments.reduce((s, x) => s + Math.min(0, x.valeur), 0)
/** Échelle : le maximum des valeurs reçues (colonnes et repères), jamais une règle métier. */
const maximum = computed(() => Math.max(1e-9, ...props.colonnes.map(positifs), ...props.reperes.map((r) => r.valeur)))
const minimum = computed(() => Math.min(0, ...props.colonnes.map(negatifs)))
const echelle = computed(() => zone / (maximum.value - minimum.value))
const yZero = computed(() => HAUT + maximum.value * echelle.value)
const y = (valeur: number): number => yZero.value - valeur * echelle.value
const x = (i: number): number => GAUCHE + i * pas.value + (pas.value - largeurBarre.value) / 2

type Rect = { cle: string; x: number; y: number; hauteur: number; classe: string; reliquat: boolean }
const rects = (c: ColonneBarres, i: number): Rect[] => {
  let haut = 0
  let bas = 0
  return c.segments.filter((s) => s.valeur !== 0).map((s) => {
    const h = Math.abs(s.valeur) * echelle.value
    const classe = s.genre === 'teinte' ? `teinte-${String(s.teinte ?? 0)}` : s.genre
    if (s.valeur > 0) {
      haut += s.valeur
      return { cle: s.cle, x: x(i), y: y(haut), hauteur: h, classe, reliquat: s.genre === 'reliquat' }
    }
    const r = { cle: s.cle, x: x(i), y: y(bas), hauteur: h, classe, reliquat: s.genre === 'reliquat' }
    bas += s.valeur
    return r
  })
}
const graduations = computed(() => [0, 0.5, 1].map((f) => maximum.value * f))
const actif = ref<number | null>(null)
const idMotif = useId()
const total = (c: ColonneBarres): number => c.segments.reduce((s, v) => s + v.valeur, 0)
const cles = computed(() => [...new Set(props.colonnes.flatMap((c) => c.segments.map((s) => s.cle)))])
const libelleDe = (cle: string): string => props.colonnes.flatMap((c) => c.segments).find((s) => s.cle === cle)?.libelle ?? cle
const valeurDe = (c: ColonneBarres, cle: string): number => c.segments.filter((s) => s.cle === cle).reduce((s, v) => s + v.valeur, 0)
const gauchePct = computed(() => (actif.value === null ? 0 : ((GAUCHE + (actif.value + 0.5) * pas.value) / LARGEUR) * 100))
const etiquette = (c: ColonneBarres): string => `${c.libelle} : ${props.formater(total(c))}`
</script>

<template>
  <figure class="barres">
    <svg
      class="graphe"
      :viewBox="`0 0 ${String(LARGEUR)} ${String(HAUTEUR)}`"
      role="group"
      :aria-label="titre"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <pattern
          :id="idMotif"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect
            width="6"
            height="6"
            class="fond-motif"
          />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="6"
            class="trait-motif"
          />
        </pattern>
      </defs>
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
        <rect
          v-for="r in rects(c, i)"
          :key="r.cle"
          :class="['segment', r.classe]"
          :x="r.x"
          :y="r.y"
          :width="largeurBarre"
          :height="r.hauteur"
          :fill="r.reliquat ? `url(#${idMotif})` : undefined"
        />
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
        v-for="r in reperes"
        :key="r.cle"
      >
        <span :class="['trait', r.genre]" />{{ r.libelle }} : {{ formater(r.valeur) }}
      </li>
    </ul>
    <div
      v-if="actif !== null && $slots['infobulle'] && colonnes[actif]"
      class="bulle"
      role="tooltip"
      :style="{ left: `${String(Math.min(Math.max(gauchePct, 15), 85))}%` }"
    >
      <slot
        name="infobulle"
        :colonne="colonnes[actif]"
        :index="actif"
      />
    </div>
    <div class="equivalent">
      <table>
        <caption>{{ titre }}</caption>
        <thead>
          <tr>
            <th scope="col">
              {{ t('socle.barres.periode') }}
            </th>
            <th
              v-for="cle in cles"
              :key="cle"
              scope="col"
            >
              {{ libelleDe(cle) }}
            </th>
            <th scope="col">
              {{ t('socle.barres.total') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="c in colonnes"
            :key="c.cle"
          >
            <th scope="row">
              {{ c.libelle }}
            </th>
            <td
              v-for="cle in cles"
              :key="cle"
            >
              {{ formater(valeurDe(c, cle)) }}
            </td>
            <td>{{ formater(total(c)) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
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
.segment.reliquat { stroke: var(--graphe-reliquat); stroke-width: 1; }
.fond-motif { fill: var(--surface); }
.trait-motif { stroke: var(--graphe-reliquat); stroke-width: 3; }
.repere { stroke-width: 1.75; stroke-dasharray: 6 4; pointer-events: none; }
.repere.repere { stroke: var(--graphe-repere); }
.repere.capacite { stroke: var(--graphe-capacite); stroke-dasharray: none; }
.repere.moyenne { stroke: var(--graphe-moyenne); }
.separateur { stroke: var(--bordure-forte); stroke-width: 1.5; stroke-dasharray: 4 3; }
.legende { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; margin: 0; padding: 0; list-style: none; font-size: 0.8125rem; color: var(--texte-secondaire); }
.legende li { display: inline-flex; align-items: center; gap: 0.35rem; }
.trait { display: inline-block; width: 1.25rem; border-top: 2px dashed var(--graphe-repere); }
.trait.capacite { border-top: 2px solid var(--graphe-capacite); }
.trait.moyenne { border-top: 2px dashed var(--graphe-moyenne); }
.bulle {
  position: absolute; bottom: 2.2rem; z-index: 5; transform: translateX(-50%); min-width: 12rem; max-width: min(22rem, 90%); padding: 0.55rem 0.75rem; font-size: 0.8125rem;
  background: var(--surface); color: var(--texte); border: 1px solid var(--bordure-forte); border-radius: var(--rayon); box-shadow: var(--ombre); pointer-events: none;
}
.equivalent { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.equivalent table { width: max-content; }
</style>
