<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import MotifHachure from '~/components/socle/MotifHachure.vue'
import BarresEmpileesTableau from '~/components/socle/BarresEmpileesTableau.vue'
import BarresEmpileesSeparateurs from '~/components/socle/BarresEmpileesSeparateurs.vue'
import BarresEmpileesLegende from '~/components/socle/BarresEmpileesLegende.vue'
import BarresEmpileesColonne from '~/components/socle/BarresEmpileesColonne.vue'
import BarresEmpileesDetail from '~/components/socle/BarresEmpileesDetail.vue'
import { negatifs, positifs, rectsColonne, totalColonne, traceEscalier, type ColonneBarres, type EntreeLegendeBarres, type RepereBarres } from '~/utils/barres-empilees'

/**
 * Barres empilées (UX-E04-F09) : un graphique en SVG pour la Roadmap de campagne (budget par trimestre, besoin en ETP). Il ne calcule rien : les colonnes, leurs
 * segments et les repères arrivent déjà totalisés ; seule l'échelle (le maximum des valeurs reçues) et la mise en page sont d'ici. Aucun attribut `style` en ligne.
 * Segments : `teinte` 0 à 6 (variables `--portefeuille-N`), `run` (`--graphe-run`), `reliquat` (hachuré). Valeurs négatives : sous la ligne zéro.
 * Chaque colonne se focalise ; au survol et au focus, le slot `infobulle` s'affiche sous le graphique (jamais de HTML injecté). Un tableau équivalent est lu par les lecteurs d'écran.
 * `detail="panneau"` (UX-E04-L6, R4) : le slot est rendu dans un panneau fixe à côté du graphique (sous lui en largeur étroite), région nommée `aria-live="polite"` ; il montre par défaut
 * le dernier trimestre de l'exercice, suit le survol et le focus (le dernier trimestre visé reste affiché), Échap revient au défaut ; `texteVide` s'il n'y a aucune colonne.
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
  /** `bulle` (défaut) : bulle flottante ; `panneau` : panneau fixe à droite du graphique. */
  detail?: 'bulle' | 'panneau'
  /** Nom de la région du panneau (obligatoire avec `panneau`). */
  libelleDetail?: string
  texteVide?: string
  /** Colonne détaillée au départ dans le panneau (UX-E04-F18 : le premier trimestre de la campagne) ; à défaut, le dernier trimestre de l'exercice. */
  initiale?: number
  /** Nom du repère par colonne dans le tableau équivalent (« base du trimestre »). */
  libelleRepere?: string
}>(), { reperes: () => [], legende: () => [], libelleSeparateur: undefined, detail: 'bulle', libelleDetail: undefined, texteVide: undefined, initiale: undefined, libelleRepere: undefined })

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
const maximum = computed(() => Math.max(1e-9, ...props.colonnes.map(positifs), ...props.colonnes.map((c) => c.repere ?? 0), ...props.reperes.map((r) => r.valeur)))
const minimum = computed(() => Math.min(0, ...props.colonnes.map(negatifs)))
const echelle = computed(() => zone / (maximum.value - minimum.value))
const yZero = computed(() => HAUT + maximum.value * echelle.value)
const y = (valeur: number): number => yZero.value - valeur * echelle.value
const x = (i: number): number => GAUCHE.value + i * pas.value + (pas.value - largeurBarre.value) / 2

const rects = (c: ColonneBarres, i: number) => rectsColonne(c, x(i), y, echelle.value)
const graduations = computed(() => [0, 0.5, 1].map((f) => maximum.value * f))
const actif = ref<number | null>(null)
const choisi = ref<number | null>(null)
const panneau = computed(() => props.detail === 'panneau')
const parDefaut = computed(() => {
  if (props.initiale !== undefined && props.colonnes[props.initiale]) return props.initiale
  const i = props.colonnes.findLastIndex((c) => c.estompee !== true)
  return i >= 0 ? i : props.colonnes.length - 1
})
/** Colonne détaillée : en panneau, la visée courante, sinon la dernière visée, sinon le dernier trimestre de l'exercice ; en bulle, la visée courante. */
const affiche = computed(() => (panneau.value ? (actif.value ?? choisi.value ?? parDefaut.value) : actif.value))
const viser = (i: number): void => { actif.value = i; choisi.value = i }
const quitter = (): void => { actif.value = null }
const annuler = (): void => { actif.value = null; choisi.value = null }
const idMotif = useId()
const gauchePct = computed(() => (actif.value === null ? 0 : ((GAUCHE.value + (actif.value + 0.5) * pas.value) / LARGEUR) * 100))
const etiquette = (c: ColonneBarres): string => `${c.libelle} : ${props.formater(totalColonne(c))}`
</script>

<template>
  <figure
    class="barres"
    :class="{ etroit, 'avec-panneau': panneau }"
  >
    <div class="corps">
      <div
        ref="figure"
        class="graphique"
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
          <BarresEmpileesColonne
            v-for="(c, i) in colonnes"
            :key="c.cle"
            :colonne="c"
            :actif="affiche === i"
            :etiquette="etiquette(c)"
            :rects="rects(c, i)"
            :zone-x="GAUCHE + i * pas"
            :zone-y="HAUT"
            :zone-largeur="pas"
            :zone-hauteur="zone"
            :largeur-barre="largeurBarre"
            :centre="x(i) + largeurBarre / 2"
            :y-libelle="HAUTEUR - 10"
            :y-repere="c.repere == null ? null : y(c.repere)"
            :id-motif="idMotif"
            @viser="viser(i)"
            @quitter="quitter"
            @annuler="annuler"
          />
          <template
            v-for="r in reperes"
            :key="r.cle"
          >
            <path
              v-if="r.valeurs"
              :class="['repere', r.genre]"
              :d="traceEscalier(r.valeurs, GAUCHE, pas, y)"
              fill="none"
              :data-repere="r.cle"
            />
            <line
              v-else
              :class="['repere', r.genre]"
              :x1="GAUCHE"
              :x2="LARGEUR"
              :y1="y(r.valeur)"
              :y2="y(r.valeur)"
              :data-repere="r.cle"
            />
          </template>
          <line
            class="zero"
            :x1="GAUCHE"
            :x2="LARGEUR"
            :y1="yZero"
            :y2="yZero"
            aria-hidden="true"
          />
          <BarresEmpileesSeparateurs
            :colonnes="colonnes"
            :gauche="GAUCHE"
            :pas="pas"
            :largeur="LARGEUR"
            :haut="HAUT"
            :bas="HAUTEUR - BAS"
            :libelle="libelleSeparateur"
          />
        </svg>
        <BarresEmpileesLegende
          :legende="legende"
          :reperes="reperes"
          :formater="formater"
        />
      </div>
      <BarresEmpileesDetail
        v-if="panneau"
        mode="panneau"
        :libelle="libelleDetail"
        :texte-vide="texteVide"
        :vide="affiche === null || !colonnes[affiche]"
        :gauche-pct="0"
      >
        <slot
          name="infobulle"
          :colonne="colonnes[affiche ?? 0]"
          :index="affiche ?? 0"
        />
      </BarresEmpileesDetail>
    </div>
    <BarresEmpileesDetail
      v-if="!panneau && actif !== null && $slots['infobulle'] && colonnes[actif]"
      mode="bulle"
      :vide="false"
      :gauche-pct="gauchePct"
    >
      <slot
        name="infobulle"
        :colonne="colonnes[actif]"
        :index="actif"
      />
    </BarresEmpileesDetail>
    <BarresEmpileesTableau
      :colonnes="colonnes"
      :titre="titre"
      :formater="formater"
      :libelle-repere="libelleRepere"
    />
  </figure>
</template>

<style scoped>
.barres { position: relative; margin: 0; display: grid; gap: 0.4rem; container-type: inline-size; }
@media (max-width: 56.25rem) { .barres { grid-template-columns: minmax(0, 1fr); } }
.corps { display: grid; gap: 0.4rem 1.1rem; align-items: start; }
@media (max-width: 56.25rem) { .corps { grid-template-columns: minmax(0, 1fr); } }
.graphique { display: grid; gap: 0.4rem; min-width: 0; }
@media (max-width: 56.25rem) { .graphique { grid-template-columns: minmax(0, 1fr); } }
@container (min-width: 52rem) { .avec-panneau .corps { grid-template-columns: minmax(0, 1fr) 27rem; } }
.graphe { width: 100%; height: auto; max-height: 20rem; overflow: visible; }
.graduation { stroke: var(--graphe-axe); stroke-width: 1; stroke-dasharray: 2 3; }
.zero { stroke: var(--graphe-axe); stroke-width: 1.5; }
.axe { fill: var(--texte-secondaire); font-size: 11px; }
.repere { stroke-width: 1.75; stroke-dasharray: 6 4; pointer-events: none; }
.repere.repere { stroke: var(--graphe-repere); }
.repere.capacite { stroke: var(--graphe-capacite); stroke-dasharray: none; }
.repere.moyenne { stroke: var(--graphe-moyenne); }
.barres.etroit :deep(.axe) { font-size: 20px; }
.barres.etroit :deep(.signe-alerte) { font-size: 22px; }
</style>
