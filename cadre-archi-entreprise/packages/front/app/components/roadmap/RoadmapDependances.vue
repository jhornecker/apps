<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DependancesRoadmapTableau from '~/components/roadmap/DependancesRoadmapTableau.vue'
import { abscisseMetro, courbeLien, decalageRang, hauteurMetro, METRO_LARGEUR, METRO_PAS, METRO_X0, ordonneeLigneMetro, placerEtiquettes, type LienMetroApi, type MetroRoadmapApi, type NoeudMetroApi } from '~/utils/roadmap'

/**
 * Vue Dépendances de la Roadmap (UX-E12-L2, V4) : plan de métro **par lot**, en lecture seule. Une ligne par portefeuille, un point par lot (ou par
 * initiative sans lot) à son trimestre effectif, une flèche de `fournit` vers `attend` par lien ; contour rouge pour un point avant le démarrage de
 * son initiative ou dont une dépendance n'est pas tenue. Le serveur a placé et résolu : ici, seulement du dessin. Le tableau suit, dans un `details`.
 */
const props = defineProps<{ metro: MetroRoadmapApi; trimestres: readonly string[]; teintes: Readonly<Record<string, number>>; libellePortefeuille: (code: string) => string; libelleTrimestre: (t: string) => string }>()
const { t } = useI18n()

const teinte = (code: string | null): number => (code === null ? 0 : (props.teintes[code] ?? 0))
type Point = { noeud: NoeudMetroApi; x: number; y: number; rouge: boolean; teinte: number; decalage: number }
const brutsPoints = computed(() => props.metro.bandes.flatMap((b, i) => b.noeuds.filter((n) => !n.horsFenetre).map((noeud) => ({
  noeud, x: abscisseMetro(props.trimestres, noeud.debut), y: ordonneeLigneMetro(i) + decalageRang(noeud.rang), rouge: noeud.avantDemarrage || noeud.nonTenu !== null, teinte: teinte(b.portefeuille),
}))))
/** Les étiquettes se placent ensemble : un point voisin ne recouvre jamais le texte d'un autre. */
const points = computed<readonly Point[]>(() => {
  const decalages = placerEtiquettes(brutsPoints.value.map((p) => ({ x: p.x, y: p.y, longueur: `${p.noeud.noeud} ${court(p.noeud.titre)}`.length })))
  return brutsPoints.value.map((p, i) => ({ ...p, decalage: decalages[i] ?? -8 }))
})
const parNoeud = computed(() => new Map(points.value.map((p) => [p.noeud.noeud, p])))
type Fleche = { lien: LienMetroApi; chemin: string; tenue: boolean }
const fleches = computed<readonly Fleche[]>(() => props.metro.liens.flatMap((lien) => {
  const de = lien.fournit === null ? undefined : parNoeud.value.get(lien.fournit)
  const vers = parNoeud.value.get(lien.attend)
  return de === undefined || vers === undefined ? [] : [{ lien, chemin: courbeLien(de.x, de.y, vers.x, vers.y), tenue: lien.etat === 'tenue' }]
}))
const hauteur = computed(() => hauteurMetro(props.metro.bandes.length))
/** Identifiant suivi d'un titre court : l'identifiant seul ne dit rien. */
const court = (titre: string | null | undefined): string => (titre === undefined || titre === null ? '' : titre.length > 22 ? `${titre.slice(0, 21)}…` : titre)
const libellePoint = (p: Point): string => [
  t('roadmap.metro.aria_point', { noeud: p.noeud.noeud, titre: p.noeud.titre, debut: props.libelleTrimestre(p.noeud.debut), fin: props.libelleTrimestre(p.noeud.fin) }),
  p.noeud.avantDemarrage ? t('roadmap.metro.avant_demarrage') : '', p.noeud.nonTenu === null ? '' : t('roadmap.metro.non_tenu'),
].filter((s) => s !== '').join(', ')
</script>

<template>
  <div class="metro">
    <p
      v-if="points.length === 0"
      class="vide"
    >
      {{ t('roadmap.metro.vide') }}
    </p>
    <div
      v-else
      class="defile"
    >
      <svg
        :viewBox="`0 0 ${String(METRO_LARGEUR)} ${String(hauteur)}`"
        role="img"
        :aria-label="t('roadmap.metro.etiquette')"
      >
        <defs>
          <marker
            id="fleche-metro"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path
              d="M0 0L10 5L0 10z"
              class="pointe"
            />
          </marker>
        </defs>
        <g
          v-for="(q, k) in trimestres"
          :key="q"
        >
          <line
            :x1="METRO_X0 + k * METRO_PAS"
            y1="20"
            :x2="METRO_X0 + k * METRO_PAS"
            :y2="hauteur - 15"
            class="grille"
          />
          <text
            :x="METRO_X0 + k * METRO_PAS"
            y="16"
            class="trimestre"
          >{{ libelleTrimestre(q) }}</text>
        </g>
        <g
          v-for="(b, i) in metro.bandes"
          :key="b.portefeuille ?? '_'"
          :class="`teinte-${String(teinte(b.portefeuille))}`"
        >
          <text
            x="10"
            :y="ordonneeLigneMetro(i) + 4"
            class="nom"
          >{{ b.portefeuille === null ? t('roadmap.sans_portefeuille') : libellePortefeuille(b.portefeuille) }}</text>
          <line
            :x1="METRO_X0 - 20"
            :y1="ordonneeLigneMetro(i)"
            :x2="METRO_X0 + (trimestres.length - 1) * METRO_PAS + 20"
            :y2="ordonneeLigneMetro(i)"
            class="ligne"
          />
        </g>
        <path
          v-for="f in fleches"
          :key="f.lien.id"
          :d="f.chemin"
          class="lien"
          :class="{ pointille: !f.tenue }"
          marker-end="url(#fleche-metro)"
        />
        <g
          v-for="p in points"
          :key="p.noeud.noeud"
          :class="[`teinte-${String(p.teinte)}`, { rouge: p.rouge }]"
          role="img"
          :aria-label="libellePoint(p)"
        >
          <circle
            :cx="p.x"
            :cy="p.y"
            r="7"
            class="point"
          />
          <text
            :x="p.x + 10"
            :y="p.y + p.decalage"
            class="etiquette"
          >{{ p.noeud.noeud }} {{ court(p.noeud.titre) }}</text>
        </g>
      </svg>
    </div>
    <DependancesRoadmapTableau :liens="metro.liens" />
  </div>
</template>

<style scoped>
.metro { display: grid; gap: 0.75rem; min-width: 0; }
@media (max-width: 56.25rem) { .metro { grid-template-columns: minmax(0, 1fr); } }
.defile { overflow-x: auto; }
svg { width: 100%; min-width: 44rem; height: auto; }
text { font-family: inherit; }
.vide { margin: 0; color: var(--texte-secondaire); text-align: center; }
.grille { stroke: var(--bordure); }
.trimestre { font-size: 11px; text-anchor: middle; fill: var(--texte-secondaire); }
.teinte-0 { --c: var(--portefeuille-0); }
.teinte-1 { --c: var(--portefeuille-1); }
.teinte-2 { --c: var(--portefeuille-2); }
.teinte-3 { --c: var(--portefeuille-3); }
.teinte-4 { --c: var(--portefeuille-4); }
.teinte-5 { --c: var(--portefeuille-5); }
.teinte-6 { --c: var(--portefeuille-6); }
.nom { font-size: 12px; font-weight: 700; fill: var(--c); }
.ligne { stroke: var(--c); stroke-width: 6; stroke-linecap: round; opacity: 0.35; }
.point { fill: var(--surface); stroke: var(--c); stroke-width: 3; }
.rouge .point { stroke: var(--statut-ecart); }
.etiquette { font-size: 10px; fill: var(--texte); }
.lien { fill: none; stroke: var(--texte-secondaire); stroke-width: 2; }
.lien.pointille { stroke: var(--statut-ecart); stroke-dasharray: 5 4; }
.pointe { fill: var(--texte-secondaire); }
</style>
