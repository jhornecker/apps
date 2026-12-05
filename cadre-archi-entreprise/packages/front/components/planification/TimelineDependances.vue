<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { teinteOrigine } from '~/utils/parametrage'
import {
  cheminCoude, lignesAffichees, placeDansFenetre, tenons, type BlocLotApi, type Disposition, type ExterneChaineApi, type LienChaineApi, type LigneChaineApi, type VuePlanificationApi,
} from '~/utils/planification'
import GrilleTemps from './GrilleTemps.vue'
import LigneOccupation from './LigneOccupation.vue'
import { pct } from '~/utils/pourcentage'

/**
 * Vue dépendances (L4-E04-F02) : une ligne = une suite de lots reliés (chaîne) ; les lots sont des blocs, les dépendances des **tenons**
 * (carré à la jonction, rouge quand la dépendance n'est pas tenue) et, d'une ligne à l'autre, un coude. Une dépendance vers un autre
 * portefeuille est une étiquette en bout de ligne. Lecture seule : aucun geste ici, la disposition est celle que l'écran
 * mémorise (recalculée à l'ouverture de la vue). Le serveur a rangé et évalué ; ce composant ne fait que dessiner.
 */
const props = defineProps<{
  vue: VuePlanificationApi
  disposition: Disposition
  chaines: readonly LigneChaineApi[]
  liens: readonly LienChaineApi[]
  externes: readonly ExterneChaineApi[]
  origines: readonly string[]
  detaillee: boolean
  libelleTrimestre: (t: string) => string
  libellePortefeuille: (code: string) => string
}>()
const { t } = useI18n()
const lots = computed(() => new Map(props.vue.lots.map((l) => [l.cle, l])))
const periodes = computed(() => Object.fromEntries(props.vue.lots.map((l) => [l.cle, { debut: l.debut, duree: l.duree }])))
const lignes = computed(() => lignesAffichees(props.disposition, props.chaines, (cle) => lots.value.get(cle)?.initiative ?? cle))
const nbLignes = computed(() => Math.max(lignes.value.length, 3))
const jonctions = computed(() => tenons(props.liens, props.disposition, periodes.value, props.vue.fenetre.trimestres))
const coudes = computed(() => jonctions.value.filter((j) => j.ligne1 !== j.ligne2))
const ligneDe = computed(() => new Map(props.disposition.flatMap((r, i) => r.map((cle) => [cle, i] as const))))
const n = computed(() => props.vue.fenetre.trimestres.length)

const place = (l: BlocLotApi) => placeDansFenetre(props.vue.fenetre.trimestres, l.debut, l.duree)
const blocs = computed(() => props.vue.lots.flatMap((l) => {
  const p = place(l)
  const ligne = ligneDe.value.get(l.cle)
  return p === null || ligne === undefined ? [] : [{ l, p, ligne }]
}))
const teinte = (l: BlocLotApi): number => teinteOrigine(props.origines, l.origine)
const titre = (l: BlocLotApi): string => (l.titreLot === null ? l.titreInitiative : `${l.titreInitiative} · ${l.titreLot}`)
const etiquette = (l: BlocLotApi): string => t('planification.bloc.etiquette', { titre: `${l.cle} ${titre(l)}`, debut: props.libelleTrimestre(l.debut), fin: props.libelleTrimestre(l.fin), duree: t('planification.duree_trimestres', { n: l.duree }, l.duree) })
const gauche = (x: number): string => pct(Math.round(x * 10000) / 100)
const centre = (ligne: number): string => `calc(0.25rem + ${String(ligne + 0.5)} * var(--hauteur-ligne))`
const classeTenon = (nonTenu: string | null): string => (nonTenu === null ? 'tenu' : `non-tenu-${nonTenu}`)

/** Étiquettes de dépendances vers un autre portefeuille : une par ligne et par cible, placées après le dernier bloc de la ligne. */
const etiquettesExternes = computed(() => props.externes.flatMap((e) => {
  const ligne = ligneDe.value.get(e.source)
  const lot = lots.value.get(e.source)
  const ligneLots = ligne === undefined ? [] : (props.disposition[ligne] ?? []).flatMap((c) => lots.value.get(c) ?? [])
  if (ligne === undefined || lot === undefined || ligneLots.length === 0) return []
  const fins = ligneLots.map((x) => (placeDansFenetre(props.vue.fenetre.trimestres, x.debut, x.duree)?.colonne ?? 1) - 1 + (placeDansFenetre(props.vue.fenetre.trimestres, x.debut, x.duree)?.etendue ?? 1))
  return [{ e, ligne, x: Math.min(0.98, Math.max(...fins) / n.value) }]
}))
</script>

<template>
  <GrilleTemps
    :annee="vue.fenetre.annee"
    :trimestres="vue.fenetre.trimestres"
    :lignes="nbLignes"
    etiquettes
    :haute="detaillee"
  >
    <template #etiquettes>
      <div
        v-for="(l, i) in lignes"
        :key="l.cle"
        class="etiquette-ligne"
        :title="l.genre === 'chaine' ? `${t('planification.chaines.chaine', { titre: l.titre })} · ${l.initiatives.join(' → ')}` : undefined"
        :style="{ gridRow: String(i + 1) }"
      >
        <template v-if="l.genre === 'chaine'">
          <strong>{{ t('planification.chaines.chaine', { titre: l.titre }) }}</strong>
          <span>{{ l.initiatives.join(' → ') }}</span>
        </template>
        <template v-else-if="l.premiereLibre">
          <strong>{{ t('planification.chaines.libres') }}</strong>
          <span>{{ t('planification.chaines.libres_sous_titre') }}</span>
        </template>
      </div>
    </template>
    <p
      v-if="lignes.length === 0"
      class="vide"
    >
      {{ t('planification.chaines.vide') }}
    </p>
    <svg
      v-if="coudes.length > 0"
      class="liens"
      :viewBox="`0 0 800 ${String(nbLignes * 100)}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        v-for="c in coudes"
        :key="c.cle"
        :d="cheminCoude(c)"
        :class="classeTenon(c.nonTenu)"
      />
    </svg>
    <div
      v-for="b in blocs"
      :key="b.l.cle"
      class="bloc"
      :class="[`origine--${teinte(b.l)}`, { rouge: b.l.nonTenu === 'rouge', orange: b.l.nonTenu === 'orange', 'coupe-avant': b.p.coupeAvant, 'coupe-apres': b.p.coupeApres }]"
      role="group"
      :aria-label="etiquette(b.l)"
      :title="`${b.l.cle} · ${titre(b.l)}`"
      :style="{ gridColumn: `${b.p.colonne} / span ${b.p.etendue}`, gridRow: String(b.ligne + 1) }"
    >
      <span class="ligne-1">
        <IdLink :id="b.l.cle" />
        <span class="titre">{{ titre(b.l) }}</span>
      </span>
      <span
        v-if="detaillee"
        class="ligne-2"
      >{{ t('planification.chaines.periode', { debut: libelleTrimestre(b.l.debut), fin: libelleTrimestre(b.l.fin), duree: t('planification.bloc.duree', { n: b.l.duree }) }) }}</span>
    </div>
    <span
      v-for="j in jonctions"
      :key="`t1-${j.cle}`"
      class="tenon"
      :class="classeTenon(j.nonTenu)"
      role="img"
      :aria-label="t(j.nonTenu === null ? 'planification.chaines.tenon_tenu' : `planification.chaines.tenon_${j.nonTenu}`, { cible: j.cle.split('>')[0] ?? '', source: j.cle.split('>')[1] ?? '' })"
      :style="{ left: gauche(j.x2), top: centre(j.ligne2) }"
    />
    <span
      v-for="j in coudes"
      :key="`t2-${j.cle}`"
      class="tenon"
      :class="classeTenon(j.nonTenu)"
      aria-hidden="true"
      :style="{ left: gauche(j.x1), top: centre(j.ligne1) }"
    />
    <span
      v-for="x in etiquettesExternes"
      :key="`${x.e.source}>${x.e.cible}`"
      class="externe"
      :class="classeTenon(x.e.nonTenu)"
      :style="{ left: gauche(x.x), top: centre(x.ligne) }"
    >
      {{ t('planification.chaines.externe', { portefeuille: libellePortefeuille(x.e.portefeuille), cible: x.e.cible }) }}
    </span>
    <template #pied>
      <LigneOccupation
        :etiquette="t('planification.timeline.lots_en_parallele')"
        :valeurs="vue.occupation.lots.enParallele"
        :trimestres="vue.fenetre.trimestres"
        ton="parallele"
        :libelle-trimestre="libelleTrimestre"
      />
      <LigneOccupation
        :etiquette="t('planification.timeline.lots_livres')"
        :valeurs="vue.occupation.lots.livraisons"
        :trimestres="vue.fenetre.trimestres"
        ton="livraison"
        :libelle-trimestre="libelleTrimestre"
      />
    </template>
  </GrilleTemps>
</template>

<style scoped>
.etiquette-ligne { display: grid; align-content: center; gap: 0.1rem; min-width: 0; padding-right: 0.75rem; font-size: 0.875rem; line-height: 1.25; border-bottom: 1px solid var(--bordure); }
/* Un libellé trop long est coupé (et reste lisible en infobulle) : il ne déborde jamais sur la ligne voisine. */
.etiquette-ligne strong, .etiquette-ligne span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.etiquette-ligne span { color: var(--texte-secondaire); font-size: 0.8125rem; }
.bloc {
  --c: var(--origine-0);
  position: relative; z-index: 1; display: grid; align-content: center; gap: 0.1rem; margin: 0.2rem 0.1rem; padding: 0 0.55rem; min-width: 0; overflow: hidden; white-space: nowrap; font-size: 0.8125rem;
  border: 1.5px solid color-mix(in srgb, var(--c) 70%, var(--surface)); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--c) 14%, var(--surface)); color: var(--texte);
}
.bloc.rouge { border-color: var(--statut-ecart); }
.bloc.orange { border-color: var(--statut-attente); }
.bloc.coupe-avant { border-top-left-radius: 0; border-bottom-left-radius: 0; border-left-style: dashed; }
.bloc.coupe-apres { border-top-right-radius: 0; border-bottom-right-radius: 0; border-right-style: dashed; }
.origine--1 { --c: var(--origine-1); }
.origine--2 { --c: var(--origine-2); }
.origine--3 { --c: var(--origine-3); }
.origine--4 { --c: var(--origine-4); }
.origine--5 { --c: var(--origine-5); }
.origine--6 { --c: var(--origine-6); }
.bloc :deep(.id-link) { background: transparent; padding: 0; font-weight: 700; }
.ligne-1 { display: flex; gap: 0.45rem; min-width: 0; align-items: center; }
.titre { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.ligne-2 { color: var(--texte-secondaire); font-size: 0.75rem; overflow: hidden; text-overflow: ellipsis; }
.liens { position: absolute; inset: 0.25rem 0; width: 100%; height: calc(100% - 0.5rem); z-index: 0; pointer-events: none; }
.liens path { fill: none; stroke: var(--texte-secondaire); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.liens path.non-tenu-rouge { stroke: var(--statut-ecart); }
.liens path.non-tenu-orange { stroke: var(--statut-attente); }
.tenon { position: absolute; z-index: 2; width: 0.65rem; height: 0.65rem; transform: translate(-50%, -50%); border-radius: 2px; background: var(--texte-secondaire); border: 1.5px solid var(--surface); }
.tenon.non-tenu-rouge { background: var(--statut-ecart); }
.tenon.non-tenu-orange { background: var(--statut-attente); }
.externe {
  position: absolute; z-index: 2; transform: translateY(-50%); margin-left: 0.4rem; padding: 0.1rem 0.6rem; font-size: 0.75rem; white-space: nowrap; border-radius: 999px;
  color: color-mix(in srgb, var(--statut-derogation) 70%, var(--texte)); background: color-mix(in srgb, var(--statut-derogation) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-derogation) 40%, var(--surface));
}
.externe.non-tenu-rouge { color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); border-color: var(--statut-ecart); }
.vide { grid-column: 1 / -1; grid-row: 1 / span 3; align-self: center; text-align: center; color: var(--texte-secondaire); margin: 0; }
</style>
