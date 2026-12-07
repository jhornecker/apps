<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import GrilleTemps from '~/components/planification/GrilleTemps.vue'
import { placeDansFenetre } from '~/utils/planification'
import { cheminCorrespondance, FRACTION_LIGNE_METRO, ordonneePalier, pourcentTrimestre, rangeesDesBandes, teintePortefeuille, traceCorrespondance, type BarreRoadmapApi, type VueRoadmapApi } from '~/utils/roadmap'
import { pct } from '~/utils/pourcentage'

/**
 * Vue dépendances de la roadmap, en plan de métro (L4-E09-F02). Lecture seule. Chaque initiative est un **tronçon** (petit rond au
 * démarrage, station à la livraison) de la couleur de son portefeuille ; une dépendance entre portefeuilles est une **correspondance** :
 * trait de la livraison de celle qui fournit au démarrage de celle qui attend, vert pointillé si tenue (avec sa marge), rouge sinon.
 * Une correspondance non tenue ne trace **aucune flèche qui remonte le temps** : un trait vertical à la livraison, un **ruban d'écart**
 * sous le tronçon qui attend et un **cercle fantôme** à la date tenable. Les initiatives sans correspondance ni adhérence sont masquées
 * (leur nombre est dit ; `toutes` les montre). Le serveur a tout calculé : ce composant ne fait que dessiner.
 */
const props = defineProps<{ vue: VueRoadmapApi; toutes: boolean; libelleTrimestre: (t: string) => string; libellePortefeuille: (code: string) => string }>()
const { t } = useI18n()

const codes = computed(() => props.vue.bandes.map((b) => b.portefeuille))
const rangees = computed(() => rangeesDesBandes(props.vue.bandes.map((b) => (props.toutes ? b.lignes : b.lignesMetro))))
const nbLignes = computed(() => rangees.value.reduce((s, r) => s + r.nombre, 0))
const fenetre = computed(() => props.vue.fenetre.trimestres)
const ligneDe = (b: BarreRoadmapApi): number => (props.toutes ? b.ligne : b.ligneMetro)

type Troncon = { barre: BarreRoadmapApi; bande: number; teinte: number; ligne: number; p: NonNullable<ReturnType<typeof placeDansFenetre>> }
const troncons = computed<readonly Troncon[]>(() =>
  props.vue.bandes.flatMap((bande, i) =>
    bande.barres.flatMap((barre): Troncon[] => {
      const p = placeDansFenetre(fenetre.value, barre.debut, barre.duree)
      const l = ligneDe(barre)
      if (barre.horsFenetre || l < 0 || p === null) return []
      return [{ barre, bande: i, teinte: teintePortefeuille(codes.value, bande.portefeuille), ligne: (rangees.value[i]?.debut ?? 1) - 1 + l, p }]
    }),
  ),
)
const parInitiative = computed(() => new Map(troncons.value.map((x) => [x.barre.initiative, x])))
const noeuds = computed(() => new Map(props.vue.noeuds.map((n) => [n.initiative, n.correspondances + n.adherences])))

const traces = computed(() =>
  props.vue.correspondances.flatMap((c) => {
    const f = parInitiative.value.get(c.fournit)
    const a = parInitiative.value.get(c.attend)
    if (f === undefined || a === undefined) return []
    const trace = traceCorrespondance(c, { fin: f.barre.fin, ligne: f.ligne }, { debut: a.barre.debut, ligne: a.ligne }, fenetre.value)
    return trace === null ? [] : [{ c, trace, attend: a }]
  }),
)
const rubans = computed(() => traces.value.filter((x) => x.c.etat === 'non_tenue' && x.trace.xTenable !== null))
const marges = computed(() => traces.value.filter((x) => x.c.etat === 'tenue' && x.c.margeMois !== null))

/** Ordonnée (CSS) de la ligne d'un tronçon, `decalage` en plus : mêmes unités que le dessin, rangée par rangée. */
const y = (ligne: number, decalage = '0rem'): string => `calc(0.25rem + ${String(ligne + FRACTION_LIGNE_METRO)} * var(--hauteur-ligne) + ${decalage})`
const libelleTroncon = (x: Troncon): string =>
  [t('roadmap.metro.troncon', { titre: `${x.barre.initiative} ${x.barre.titre}`, debut: props.libelleTrimestre(x.barre.debut), fin: props.libelleTrimestre(x.barre.fin) }),
    x.barre.nonTenu === null ? '' : t(`roadmap.barre.non_tenu_${x.barre.nonTenu}`), x.barre.adherences > 0 ? t('roadmap.barre.adherence') : ''].filter((s) => s !== '').join(', ')
const libelleCorrespondance = (x: (typeof traces.value)[number]): string => {
  if (x.c.etat === 'non_tenue') return t('roadmap.metro.correspondance_non_tenue', { attend: x.c.attend, fournit: x.c.fournit, mois: x.c.ecartMois ?? 0, tenable: x.c.dateTenable === null ? '' : props.libelleTrimestre(x.c.dateTenable) })
  if (x.c.etat === 'tenue' && x.c.margeMois !== null) return t('roadmap.metro.correspondance_tenue', { attend: x.c.attend, fournit: x.c.fournit, mois: x.c.margeMois })
  return t('roadmap.metro.correspondance_autre', { attend: x.c.attend, fournit: x.c.fournit })
}
const fin = (x: Troncon): number | null => pourcentTrimestre(fenetre.value, x.barre.fin, true)
const vide = computed(() => troncons.value.length === 0)
</script>

<template>
  <GrilleTemps
    :annee="vue.fenetre.annee"
    :trimestres="vue.fenetre.trimestres"
    :lignes="Math.max(nbLignes, 3)"
    etiquettes
    haute
    class="metro"
    role="group"
    :aria-label="t('roadmap.metro.etiquette')"
  >
    <template #etiquettes>
      <div
        v-for="(bande, i) in vue.bandes"
        :key="bande.portefeuille"
        class="etiquette-bande"
        :style="{ gridRow: `${String(rangees[i]?.debut ?? 1)} / span ${String(rangees[i]?.nombre ?? 1)}` }"
      >
        <strong>{{ libellePortefeuille(bande.portefeuille) }}</strong>
        <span class="statut">{{ bande.source.type === 'scenario' ? t('roadmap.bande.scenario', { titre: bande.source.titre }) : (bande.source.type === 'initiatives' ? t('roadmap.bande.initiatives') : t('roadmap.bande.souhaitees')) }}</span>
      </div>
    </template>
    <p
      v-if="vide"
      class="rien"
    >
      {{ t('roadmap.metro.vide') }}
    </p>
    <template
      v-for="(bande, i) in vue.bandes"
      :key="bande.portefeuille"
    >
      <div
        v-if="i > 0"
        class="separateur"
        aria-hidden="true"
        :style="{ gridRow: String(rangees[i]?.debut ?? 1) }"
      />
    </template>
    <div
      v-for="x in troncons"
      :key="x.barre.initiative"
      class="troncon"
      :class="[`portefeuille--${x.teinte}`, { pointille: x.barre.pointille, 'coupe-avant': x.p.coupeAvant, 'coupe-apres': x.p.coupeApres, noeud: noeuds.has(x.barre.initiative) }]"
      role="group"
      tabindex="0"
      :aria-label="libelleTroncon(x)"
      :data-initiative="x.barre.initiative"
      :style="{ gridColumn: `${String(x.p.colonne)} / span ${String(x.p.etendue)}`, gridRow: String(x.ligne + 1) }"
    >
      <span class="titre">
        <IdLink :id="x.barre.initiative" />
        <span class="libelle">{{ x.barre.titre }}</span>
      </span>
      <span
        class="ligne"
        aria-hidden="true"
      />
      <span
        v-if="!x.p.coupeAvant"
        class="depart"
        aria-hidden="true"
      />
      <span
        v-if="!x.p.coupeApres"
        class="station"
        aria-hidden="true"
      />
    </div>
    <svg
      v-if="traces.length > 0"
      class="correspondances"
      :viewBox="`0 0 800 ${String(Math.max(nbLignes, 3) * 100)}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        v-for="x in traces"
        :key="x.c.cle"
        :d="cheminCorrespondance(x.trace)"
        :class="x.trace.ton"
        :data-correspondance="x.c.cle"
      />
    </svg>
    <template
      v-for="x in rubans"
      :key="`r-${x.c.cle}`"
    >
      <span
        class="ruban"
        aria-hidden="true"
        :style="{ left: pct(Math.min(x.trace.x2, x.trace.xTenable ?? x.trace.x2)), width: pct(Math.abs((x.trace.xTenable ?? x.trace.x2) - x.trace.x2)), top: y(x.trace.ligneAttend, '0.35rem') }"
      />
      <span
        class="ruban-texte"
        :style="{ left: pct(Math.min(x.trace.x2, x.trace.xTenable ?? x.trace.x2)), top: y(x.trace.ligneAttend, '1.95rem') }"
      >{{ t('roadmap.metro.ruban', { mois: x.c.ecartMois ?? 0, fournit: x.c.fournit }) }}</span>
      <span
        class="fantome"
        :title="t('roadmap.metro.tenable_le', { trimestre: x.c.dateTenable === null ? '' : libelleTrimestre(x.c.dateTenable) })"
        aria-hidden="true"
        :style="{ left: pct(x.trace.xTenable ?? 0), top: y(x.trace.ligneAttend) }"
      />
      <span
        v-if="x.c.dateTenable !== null"
        class="tenable"
        :style="{ left: pct(x.trace.xTenable ?? 0), top: y(x.trace.ligneAttend, '-1.35rem') }"
      >{{ t('roadmap.metro.tenable_le', { trimestre: libelleTrimestre(x.c.dateTenable) }) }}</span>
    </template>
    <span
      v-for="x in marges"
      :key="`m-${x.c.cle}`"
      class="marge"
      role="img"
      :aria-label="libelleCorrespondance(x)"
      :style="{ left: pct(Math.round(((x.trace.x1 + x.trace.x2) / 2) * 100) / 100), top: `calc(0.25rem + ${String(ordonneePalier(x.trace) / 100)} * var(--hauteur-ligne))` }"
    >{{ t('roadmap.metro.marge', { mois: x.c.margeMois ?? 0 }) }}</span>
    <template
      v-for="x in troncons"
      :key="`b-${x.barre.initiative}`"
    >
      <span
        v-if="noeuds.has(x.barre.initiative) && fin(x) !== null"
        class="etiquette-noeud"
        :title="t('roadmap.metro.noeud_aria', { n: noeuds.get(x.barre.initiative) ?? 0 })"
        :style="{ left: pct(fin(x) ?? 0), top: y(x.ligne, '-1.55rem') }"
      >{{ t('roadmap.metro.noeud', { n: noeuds.get(x.barre.initiative) ?? 0 }) }}</span>
      <span
        v-if="x.barre.adherences > 0"
        class="etiquette-adherence"
        :style="{ left: pct(pourcentTrimestre(fenetre, x.barre.debut) ?? 0), top: y(x.ligne, '0.4rem') }"
      >{{ t('roadmap.glyphe.adherence') }} {{ t('roadmap.metro.adherence') }}</span>
    </template>
  </GrilleTemps>
</template>

<style scoped>
.metro.grille.haute { --hauteur-ligne: 5.4rem; }
.etiquette-bande { display: grid; align-content: center; justify-items: start; gap: 0.25rem; min-width: 0; padding: 0.5rem 0.75rem 0.5rem 0; font-size: 0.9375rem; border-bottom: 1px solid var(--bordure-forte); }
.etiquette-bande strong { font-size: 1rem; }
/* Un libellé trop long est coupé : il ne déborde jamais sur la bande voisine. */
.etiquette-bande > * { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.statut { color: var(--texte-secondaire); font-size: 0.8125rem; }
.separateur { grid-column: 1 / -1; align-self: start; border-top: 1px solid var(--bordure-forte); margin-top: -0.25rem; pointer-events: none; }
.troncon { --p: var(--portefeuille-0); position: relative; align-self: start; height: calc(var(--hauteur-ligne) * 0.5); min-width: 0; z-index: 1; }
.portefeuille--1 { --p: var(--portefeuille-1); }
.portefeuille--2 { --p: var(--portefeuille-2); }
.portefeuille--3 { --p: var(--portefeuille-3); }
.portefeuille--4 { --p: var(--portefeuille-4); }
.portefeuille--5 { --p: var(--portefeuille-5); }
.portefeuille--6 { --p: var(--portefeuille-6); }
.titre { position: absolute; left: 0; right: 0; top: 0.4rem; display: flex; align-items: baseline; gap: 0.4rem; font-size: 0.8125rem; white-space: nowrap; overflow: hidden; }
.titre :deep(.id-link) { background: transparent; padding: 0; font-weight: 700; font-family: var(--police-mono); font-size: 0.75rem; }
.libelle { overflow: hidden; text-overflow: ellipsis; }
.ligne { position: absolute; left: 0; right: 0; top: calc(100% - 0.2rem); height: 0.4rem; border-radius: 999px; background: var(--p); }
.pointille .ligne { background: repeating-linear-gradient(to right, var(--p) 0, var(--p) 0.55rem, transparent 0.55rem, transparent 0.7rem); border-radius: 0; }
.depart, .station { position: absolute; top: 100%; transform: translateY(-50%); border-radius: 50%; background: var(--surface); border: 0.2rem solid var(--p); box-sizing: border-box; }
.depart { left: -0.3rem; width: 0.7rem; height: 0.7rem; border-width: 0.15rem; }
.station { right: -0.55rem; width: 1.1rem; height: 1.1rem; }
.noeud .station { box-shadow: 0 0 0 0.2rem color-mix(in srgb, var(--statut-derogation) 45%, transparent); }
.troncon:focus-visible { outline-offset: 0.3rem; }
.correspondances { position: absolute; inset: 0.25rem 0; width: 100%; height: calc(100% - 0.5rem); z-index: 3; pointer-events: none; overflow: visible; }
.correspondances path { fill: none; stroke-width: 2.5; vector-effect: non-scaling-stroke; }
.correspondances path.rouge { stroke: var(--statut-ecart); }
.correspondances path.vert { stroke: var(--statut-conforme); stroke-dasharray: 5 4; }
.correspondances path.neutre { stroke: var(--texte-secondaire); stroke-dasharray: 3 4; }
.ruban { position: absolute; z-index: 2; height: 0.5rem; background: color-mix(in srgb, var(--statut-ecart) 22%, transparent); pointer-events: none; }
.ruban-texte, .tenable { position: absolute; z-index: 4; font-size: 0.75rem; color: var(--statut-ecart); white-space: nowrap; pointer-events: none; }
.tenable { font-style: italic; transform: translateX(0.6rem); }
.fantome { position: absolute; z-index: 4; width: 1.1rem; height: 1.1rem; transform: translate(-50%, -50%); border-radius: 50%; border: 2px dotted var(--statut-ecart); background: var(--surface); pointer-events: none; }
.marge { position: absolute; z-index: 4; transform: translate(-50%, -50%); padding: 0.05rem 0.6rem; font-size: 0.75rem; font-weight: 600; white-space: nowrap; border-radius: 999px; border: 1px solid var(--statut-conforme); color: var(--statut-conforme); background: var(--surface); }
.etiquette-noeud { position: absolute; z-index: 4; transform: translateX(-100%); padding: 0.05rem 0.55rem; font-size: 0.75rem; font-weight: 700; white-space: nowrap; border-radius: 999px; color: var(--couleur-sur-statut); background: var(--statut-ecart); pointer-events: none; }
.etiquette-adherence { position: absolute; z-index: 4; padding: 0.05rem 0.55rem; font-size: 0.75rem; white-space: nowrap; border-radius: 999px; color: color-mix(in srgb, var(--statut-derogation) 75%, var(--texte)); background: color-mix(in srgb, var(--statut-derogation) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-derogation) 40%, var(--surface)); pointer-events: none; }
.rien { grid-column: 1 / -1; grid-row: 1 / span 2; align-self: center; text-align: center; color: var(--texte-secondaire); margin: 0; }
</style>
