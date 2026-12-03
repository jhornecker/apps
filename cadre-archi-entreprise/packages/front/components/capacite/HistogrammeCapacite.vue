<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { echelleHistogramme, ecartAvecSigne, situerSuite, type PortefeuilleVueApi } from '~/utils/capacite-trimestre'

/**
 * Histogramme trimestriel d'un portefeuille (UX-E03-F04, maquette 24) : le besoin en développeurs de chaque trimestre, tous projets
 * confondus (une seule couleur, jamais de détail par initiative), la part au-dessus de l'enveloppe en rouge, l'enveloppe en trait
 * plein pendant l'engagement des squads puis en pointillé (« à renouveler »). Le graphique est décoratif pour les lecteurs d'écran :
 * son alternative est le tableau qui le suit (mêmes chiffres, mêmes trimestres).
 */
const props = defineProps<{ portefeuille: PortefeuilleVueApi; libelleTrimestre: (t: string) => string; libellePortefeuille: (code: string) => string }>()
const { t, n } = useI18n()

const L = 1600
const H = 230
const GAUCHE = 50
const DROITE = 1580
const HAUT = 30
const BAS = 196
const nombre = (v: number): string => n(v, 'decimal')

const echelle = computed(() => echelleHistogramme(props.portefeuille))
const largeur = computed(() => (DROITE - GAUCHE) / Math.max(1, props.portefeuille.trimestres.length))
const y = (v: number): number => Math.round((BAS - (v / echelle.value.max) * (BAS - HAUT)) * 100) / 100
const developpeurs = computed(() => props.portefeuille.enveloppe.developpeurs)
const colonnes = computed(() => props.portefeuille.trimestres.map((q, i) => {
  const x = GAUCHE + i * largeur.value
  const sous = Math.min(q.besoin, developpeurs.value)
  return {
    q, x, centre: x + largeur.value / 2, barreX: x + largeur.value * 0.25, barreL: largeur.value * 0.5,
    ySous: y(sous), hSous: y(0) - y(sous), yDepasse: y(q.besoin), hDepasse: y(sous) - y(q.besoin),
    yEtiquette: y(q.besoin) - 5,
  }
}))
const engages = computed(() => props.portefeuille.trimestres.filter((q) => q.engagement === 'engagee').length)
const xFinEngagement = computed(() => GAUCHE + engages.value * largeur.value)
const yEnveloppe = computed(() => y(developpeurs.value))
const suite = computed(() => {
  const s = situerSuite(props.portefeuille.trimestres)
  return s === null ? null : { x: GAUCHE + s.debut * largeur.value, l: s.longueur * largeur.value, centre: GAUCHE + (s.debut + s.longueur / 2) * largeur.value }
})
const pic = computed(() => nombre(props.portefeuille.pic))
const etiquetteEnveloppe = computed(() => t('capacite.trimestre.graphique.enveloppe_engagee', { dev: nombre(developpeurs.value), n: engages.value }))
const etiquetteSuite = computed(() => t('capacite.trimestre.graphique.suite', { n: props.portefeuille.suiteAuDessus, pic: pic.value }, props.portefeuille.suiteAuDessus))
</script>

<template>
  <div class="histogramme">
    <svg
      :viewBox="`0 0 ${L} ${H}`"
      class="graphique"
      aria-hidden="true"
      focusable="false"
    >
      <g
        v-for="g in echelle.graduations"
        :key="g"
      >
        <line
          :x1="GAUCHE"
          :x2="DROITE"
          :y1="y(g)"
          :y2="y(g)"
          class="grille"
        />
        <text
          :x="GAUCHE - 8"
          :y="y(g) + 4"
          text-anchor="end"
          class="graduation"
        >{{ g }}</text>
      </g>
      <g
        v-for="c in colonnes"
        :key="c.q.trimestre"
      >
        <line
          :x1="c.x"
          :x2="c.x"
          :y1="HAUT"
          :y2="BAS + 6"
          class="separateur"
        />
        <rect
          v-if="c.hSous > 0"
          :x="c.barreX"
          :y="c.ySous"
          :width="c.barreL"
          :height="c.hSous"
          class="barre"
        />
        <rect
          v-if="c.hDepasse > 0"
          :x="c.barreX"
          :y="c.yDepasse"
          :width="c.barreL"
          :height="c.hDepasse"
          class="barre depasse"
        />
        <text
          v-if="c.q.besoin > 0"
          :x="c.centre"
          :y="c.yEtiquette"
          text-anchor="middle"
          class="valeur"
        >{{ nombre(c.q.besoin) }}</text>
        <text
          :x="c.centre"
          :y="H - 12"
          text-anchor="middle"
          class="trimestre"
        >{{ libelleTrimestre(c.q.trimestre) }}</text>
      </g>
      <rect
        v-if="suite"
        :x="suite.x"
        :y="HAUT - 6"
        :width="suite.l"
        :height="BAS - HAUT + 6"
        class="cadre-suite"
      />
      <text
        v-if="suite"
        :x="suite.centre"
        :y="HAUT - 12"
        text-anchor="middle"
        class="etiquette-suite"
      >{{ etiquetteSuite }}</text>
      <line
        :x1="GAUCHE"
        :x2="xFinEngagement"
        :y1="yEnveloppe"
        :y2="yEnveloppe"
        class="enveloppe"
      />
      <line
        :x1="xFinEngagement"
        :x2="DROITE"
        :y1="yEnveloppe"
        :y2="yEnveloppe"
        class="enveloppe renouveler"
      />
      <text
        :x="DROITE - 4"
        :y="yEnveloppe - 6"
        text-anchor="end"
        class="etiquette-enveloppe"
      >{{ etiquetteEnveloppe }}</text>
    </svg>
    <table class="sr-only">
      <caption>{{ t('capacite.trimestre.graphique.tableau', { portefeuille: libellePortefeuille(portefeuille.portefeuille) }) }}</caption>
      <thead>
        <tr>
          <th scope="col">
            {{ t('capacite.trimestre.graphique.col_trimestre') }}
          </th>
          <th scope="col">
            {{ t('capacite.trimestre.graphique.col_besoin') }}
          </th>
          <th scope="col">
            {{ t('capacite.trimestre.graphique.col_enveloppe') }}
          </th>
          <th scope="col">
            {{ t('capacite.trimestre.graphique.col_ecart') }}
          </th>
          <th
            v-if="(portefeuille.coutDepassement ?? null) !== null"
            scope="col"
          >
            {{ t('capacite.trimestre.graphique.col_cout_depassement') }}
          </th>
          <th scope="col">
            {{ t('capacite.trimestre.graphique.col_engagement') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="q in portefeuille.trimestres"
          :key="q.trimestre"
        >
          <th scope="row">
            {{ libelleTrimestre(q.trimestre) }}
          </th>
          <td>{{ nombre(q.besoin) }}</td>
          <td>{{ nombre(developpeurs) }}</td>
          <td>{{ ecartAvecSigne(q.ecart, nombre) }}</td>
          <td v-if="(portefeuille.coutDepassement ?? null) !== null">
            {{ n(q.coutDepassement ?? 0, 'entier') }}
          </td>
          <td>{{ t(`capacite.trimestre.graphique.${q.engagement === 'engagee' ? 'engagee' : 'a_renouveler'}`) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.graphique { width: 100%; height: auto; display: block; font-family: var(--police); }
.grille { stroke: var(--bordure); }
.separateur { stroke: var(--bordure-forte); }
.graduation { font-size: 11px; fill: var(--texte-secondaire); }
.barre { fill: var(--couleur-accent); opacity: 0.8; }
.barre.depasse { fill: var(--statut-ecart); opacity: 1; }
.valeur { font-size: 12px; font-weight: 600; fill: var(--texte); }
.trimestre { font-size: 12px; font-weight: 600; fill: var(--texte-secondaire); }
.enveloppe { stroke: var(--texte); stroke-width: 3; }
.enveloppe.renouveler { stroke-width: 2; stroke-dasharray: 6 5; }
.etiquette-enveloppe { font-size: 12px; font-weight: 700; fill: var(--texte); }
.cadre-suite { fill: none; stroke: var(--statut-ecart); stroke-dasharray: 4 3; }
.etiquette-suite { font-size: 12px; font-weight: 700; fill: var(--statut-ecart); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
