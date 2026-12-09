<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { axes, bulle, graduations, quadrants, seuils, VUE } from '~/utils/carte-time'
import { lienNotation, type PointCarte } from '~/utils/notation'

/**
 * Carte TIME en bulles (maquette 02) : santé en abscisse, adéquation en ordonnée, notes retenues ; taille = utilisateurs (rayon du serveur),
 * contour pointillé si inconnus ; anneau et « décidé : X » si le TIME décidé diffère ; point « à revoir ». Couleur : criticité ou tranche de
 * fin de support. SVG sans `style` en ligne ; un clic mène à l'onglet Notation de l'application. Le tableau équivalent est à côté.
 */
const props = defineProps<{ points: readonly PointCarte[]; mode: 'criticite' | 'fin'; description?: string }>()
/** Échelle du dessin (largeur rendue ÷ largeur du viewBox), pour dessiner la légende des tailles à la même échelle. */
const emit = defineEmits<{ echelle: [echelle: number] }>()
const dessin = ref<SVGSVGElement | null>(null)
let observateur: ResizeObserver | undefined
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || dessin.value === null) return
  observateur = new ResizeObserver(([e]) => {
    if (e !== undefined && e.contentRect.width > 0) emit('echelle', e.contentRect.width / VUE.largeur)
  })
  observateur.observe(dessin.value)
})
onBeforeUnmount(() => observateur?.disconnect())
const { t, n } = useI18n()
const idTitre = useId()
const placees = computed(() => props.points.map((p) => ({ p, b: bulle(p, props.points) })))
const teinte = (p: PointCarte): string => (props.mode === 'criticite' ? `t-${p.criticite}` : `t-${p.tranche}`)
const sous = (p: PointCarte): string => [p.application, ...(p.marques.placeeALaMain ? [t('notation.carte.marque_main')] : []), ...(p.marques.forcee ? [t('notation.carte.marque_forcee')] : [])].join(t('notation.symbole.point'))
const detail = (p: PointCarte): string => t('notation.carte.bulle_detail', {
  id: p.application, titre: p.titre, adequation: p.adequation, sante: p.sante,
  utilisateurs: p.utilisateurs === null ? t('notation.carte.bulle_sans_utilisateurs') : t('notation.carte.bulle_utilisateurs', { n: n(p.utilisateurs, 'entier') }),
  propose: t(`notation.time.${p.propose}`), decide: p.decide !== null && p.ecart ? t('notation.carte.bulle_decide', { time: t(`notation.time.${p.decide}`) }) : '',
})
const ouvrir = (e: MouseEvent, id: string): void => {
  e.preventDefault()
  void navigateTo(lienNotation(id))
}
</script>

<template>
  <div
    class="defilement"
    tabindex="0"
    role="region"
    :aria-label="t('notation.carte.svg_defilement')"
  >
    <svg
      ref="dessin"
      class="carte-time"
      :viewBox="`0 0 ${VUE.largeur} ${VUE.hauteur}`"
      role="img"
      :aria-labelledby="idTitre"
    >
      <title :id="idTitre">{{ description ?? t('notation.carte.svg') }}</title>
      <g aria-hidden="true">
        <rect
          v-for="q in quadrants()"
          :key="q.code"
          :x="q.x"
          :y="q.y"
          :width="q.largeur"
          :height="q.hauteur"
          rx="8"
          :class="`q q-${q.code}`"
        />
        <line
          :x1="seuils().x"
          :y1="seuils().y0"
          :x2="seuils().x"
          :y2="seuils().y1"
          class="seuil"
        />
        <line
          :x1="seuils().x0"
          :y1="seuils().y"
          :x2="seuils().x1"
          :y2="seuils().y"
          class="seuil"
        />
        <template
          v-for="q in quadrants()"
          :key="`t-${q.code}`"
        >
          <text
            :x="q.titreX"
            :y="q.titreY"
            class="qt"
          >{{ t(`notation.time.${q.code}`) }}</text>
          <text
            :x="q.titreX"
            :y="q.titreY + (q.bas ? 16 : 17)"
            class="qs"
          >{{ t(`notation.carte.quadrant.${q.code}`) }}</text>
        </template>
        <template
          v-for="g in graduations()"
          :key="g.n"
        >
          <text
            :x="g.x"
            :y="axes().graduationX"
            class="axe"
            text-anchor="middle"
          >{{ g.n }}</text>
          <text
            :x="axes().graduationY"
            :y="g.y + 4"
            class="axe"
            text-anchor="end"
          >{{ g.n }}</text>
        </template>
        <text
          :x="axes().sante.x"
          :y="axes().sante.y"
          class="axe"
          text-anchor="middle"
        >{{ t('notation.carte.axe_sante') }}</text>
        <text
          :x="axes().adequation.x"
          :y="axes().adequation.y"
          class="axe"
          text-anchor="middle"
          :transform="`rotate(-90 ${axes().adequation.x} ${axes().adequation.y})`"
        >{{ t('notation.carte.axe_adequation') }}</text>
      </g>
      <a
        v-for="{ p, b } in placees"
        :key="p.application"
        :href="lienNotation(p.application)"
        class="app-lien"
        :aria-label="t('notation.carte.bulle', { id: p.application, titre: p.titre })"
        :data-app="p.application"
        @click="ouvrir($event, p.application)"
      >
        <circle
          :cx="b.cx"
          :cy="b.cy"
          :r="b.r"
          class="bulle"
          :class="[teinte(p), { inconnu: b.inconnu }]"
        ><title>{{ detail(p) }}</title></circle>
        <circle
          v-if="p.aRevoir"
          :cx="b.revoir.x"
          :cy="b.revoir.y"
          r="5"
          class="revoir"
        />
        <template v-if="p.ecart && p.decide">
          <circle
            :cx="b.cx"
            :cy="b.cy"
            :r="b.anneau"
            class="anneau"
          />
          <text
            :x="b.decide.x"
            :y="b.decide.y"
            class="ecart-lib"
            text-anchor="middle"
          >{{ t('notation.carte.decide', { time: t(`notation.time.${p.decide}`) }) }}</text>
        </template>
        <text
          :x="b.etiquette.x"
          :y="b.etiquette.y"
          class="lib"
          :text-anchor="b.etiquette.ancre"
        >{{ p.titre }}</text>
        <text
          :x="b.etiquette.x"
          :y="b.etiquette.y + 14"
          class="lib-id"
          :text-anchor="b.etiquette.ancre"
        >{{ sous(p) }}</text>
      </a>
    </svg>
  </div>
</template>

<style scoped>
/* Sous 40rem, le dessin garde une largeur lisible et défile (maquette 02, audit j). */
.defilement { overflow-x: auto; }
.defilement:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
@media (max-width: 40rem) { .defilement .carte-time { min-width: 640px; } }
.carte-time { display: block; width: 100%; height: auto; }
.q { stroke: none; }
.q-migrate { fill: var(--carte-time-migrate); }
.q-invest { fill: var(--carte-time-invest); }
.q-eliminate { fill: var(--carte-time-eliminate); }
.q-tolerate { fill: var(--carte-time-tolerate); }
.seuil { stroke: var(--surface); stroke-width: 6; }
.qt { font-size: 15px; font-weight: 700; fill: var(--texte); }
.qs, .axe { font-size: 12px; fill: var(--texte-secondaire); }
.bulle { stroke: var(--surface); stroke-width: 2; fill-opacity: 0.85; }
.t-haute, .t-proche { fill: var(--statut-ecart); stroke: var(--statut-ecart); }
.t-moyenne { fill: var(--statut-attente); stroke: var(--statut-attente); }
.t-basse { fill: var(--carte-time-basse); stroke: var(--carte-time-basse); }
.t-lointaine { fill: var(--statut-conforme); stroke: var(--statut-conforme); }
.t-sans_objet { fill: var(--carte-time-sans-objet); stroke: var(--carte-time-sans-objet); }
.bulle:not(.inconnu) { stroke: var(--surface); }
.bulle.inconnu { fill: var(--surface); fill-opacity: 1; stroke-dasharray: 4 3; stroke-width: 2; }
.revoir { fill: var(--statut-attente); stroke: var(--surface); stroke-width: 2; }
.anneau { fill: none; stroke: var(--statut-ecart); stroke-width: 2; stroke-dasharray: 5 3; }
.lib, .lib-id, .ecart-lib { paint-order: stroke; stroke: var(--surface); stroke-width: 4px; stroke-linejoin: round; }
.lib { font-size: 12.5px; font-weight: 500; fill: var(--texte); }
.lib-id { font-size: 10.5px; font-family: var(--police-mono); fill: var(--texte-secondaire); }
.ecart-lib { font-size: 11px; font-weight: 700; fill: var(--texte-ecart); }
.app-lien { cursor: pointer; }
.app-lien:hover .lib, .app-lien:focus .lib { fill: var(--couleur-accent); text-decoration: underline; }
.app-lien:focus { outline: none; }
.app-lien:focus-visible .bulle { stroke: var(--texte); stroke-width: 3; }
</style>
