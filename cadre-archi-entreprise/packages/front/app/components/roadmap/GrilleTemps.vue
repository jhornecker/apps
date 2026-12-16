<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { fractionAujourdhui, initialesMois } from '~/utils/piste'
import { partiesTrimestre } from '~/utils/trimestres'
import { pct } from '~/utils/pourcentage'

/**
 * Grille de la timeline (L4-E04) : années, trimestres (segments de 3 mois) et 24 mois en en-tête, zone des lignes en colonnes de
 * trimestre, pied de lignes d'occupation. Partagée par la vue simplifiée et la vue dépendances : elle ne sait rien des blocs, qui
 * arrivent par le slot par défaut (placés en `grid-column`), les étiquettes de ligne par `etiquettes`, le pied par `pied`.
 */
const props = defineProps<{
  annee: number; trimestres: readonly string[]; lignes: number; etiquettes?: boolean; haute?: boolean; aujourdhui?: string
  /** Trimestres mis en évidence (ceux de la campagne choisie, UX-E04-F18). */
  enEvidence?: readonly string[]
  /** Lignes basses (une initiative par ligne, UX-E04-F18). */
  serree?: boolean
  /** Sans la ligne des 24 mois : les trimestres seuls (fiche initiative). */
  sansMois?: boolean
}>()
const { t, locale } = useI18n()
const mois = computed(() => initialesMois(props.annee, locale.value))
const annees = computed(() => [props.annee, props.annee + 1])
/** Ligne « vous êtes ici » : le jour (celui du système, ou `aujourdhui` en test) en fraction de la fenêtre ; rien quand il est hors fenêtre. */
const ici = computed(() => fractionAujourdhui(props.annee, props.aujourdhui ?? new Date().toISOString().slice(0, 10)))
const positionIci = computed(() => (ici.value === null ? undefined : pct(Math.round(ici.value * 10000) / 100)))
/** Passé le premier cinquième de la fenêtre, l'étiquette se range à gauche du filet : au changement d'année, elle ne couvre pas le millésime qui suit. */
const etiquetteAGauche = computed(() => ici.value !== null && ici.value >= 0.2)
/** Élément de la zone des lignes : l'écran s'en sert pour convertir une abscisse de pointeur en trimestre (glisser-déposer). */
const zone = ref<HTMLElement | null>(null)
defineExpose({ zone })
</script>

<template>
  <div
    class="grille"
    :class="{ 'avec-etiquettes': etiquettes, haute, serree }"
    role="group"
    :aria-label="t('planning.frise_aria')"
  >
    <div class="gouttiere" />
    <div class="en-tete">
      <span
        v-if="positionIci"
        class="ici-etiquette"
        :class="{ 'a-gauche': etiquetteAGauche }"
        :style="{ left: positionIci }"
      >{{ t('planning.ici') }}</span>
      <div class="annees">
        <span
          v-for="a in annees"
          :key="a"
          class="annee"
        >{{ a }}</span>
      </div>
      <div class="trimestres">
        <span
          v-for="q in trimestres"
          :key="q"
          class="trimestre"
          :class="{ evidence: enEvidence?.includes(q) }"
        >{{ t('planning.trimestre_seul', { trimestre: partiesTrimestre(q).trimestre }) }}</span>
      </div>
      <div
        v-if="!sansMois"
        class="mois"
        aria-hidden="true"
      >
        <span
          v-for="(m, i) in mois"
          :key="i"
        >{{ m }}</span>
      </div>
    </div>
    <div
      v-if="etiquettes"
      class="etiquettes"
      :style="{ gridTemplateRows: `repeat(${String(Math.max(lignes, 1))}, var(--hauteur-ligne))` }"
    >
      <slot name="etiquettes" />
    </div>
    <div
      v-else
      class="gouttiere"
    />
    <div
      ref="zone"
      class="zone"
      :style="{ gridTemplateRows: `repeat(${String(Math.max(lignes, 1))}, var(--hauteur-ligne))` }"
    >
      <slot />
      <span
        v-if="positionIci"
        class="ici"
        aria-hidden="true"
        :style="{ left: positionIci }"
      />
    </div>
    <slot name="pied" />
  </div>
</template>

<style scoped>
.grille {
  --etiquettes: 7rem;
  --hauteur-ligne: 3.25rem;
  display: grid;
  grid-template-columns: var(--etiquettes) minmax(0, 1fr);
  min-width: 46rem;
}
.grille.avec-etiquettes { --etiquettes: 12rem; }
.grille.haute { --hauteur-ligne: 4.75rem; }
.grille.serree { --hauteur-ligne: 2.4rem; }
.trimestre.evidence { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.en-tete { position: relative; display: grid; font-size: 0.8125rem; color: var(--texte-secondaire); }
@media (max-width: 56.25rem) { .en-tete { grid-template-columns: minmax(0, 1fr); } }
.annees, .trimestres { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); }
.annees { grid-template-columns: repeat(2, minmax(0, 1fr)); font-weight: 700; color: var(--texte); font-size: 0.9375rem; }
.annee { padding: 0.15rem 0.3rem; border-left: 2px solid var(--bordure); }
.trimestres { background: var(--surface-douce); }
.trimestre { text-align: center; padding: 0.1rem 0; font-weight: 600; border-left: 1px solid var(--bordure); }
.mois { display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); text-align: center; font-size: 0.6875rem; padding: 0.1rem 0; }
.zone {
  position: relative;
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  row-gap: 0;
  padding: 0.25rem 0;
  background-image:
    /* Filet entre deux lignes (la zone est décalée de 0,25rem par son remplissage). */
    repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--hauteur-ligne) - 1px), var(--bordure) calc(var(--hauteur-ligne) - 1px), var(--bordure) var(--hauteur-ligne)),
    repeating-linear-gradient(to right, transparent 0, transparent calc(12.5% - 1px), var(--bordure) calc(12.5% - 1px), var(--bordure) 12.5%),
    repeating-linear-gradient(to right, transparent 0, transparent calc(4.1667% - 1px), color-mix(in srgb, var(--bordure) 45%, transparent) calc(4.1667% - 1px), color-mix(in srgb, var(--bordure) 45%, transparent) 4.1667%);
  background-position: 0 0.25rem, 0 0, 0 0;
  border-top: 1px solid var(--bordure);
}
/* « Vous êtes ici » : un filet rouge en pointillé, fin, sur toute la hauteur de la zone, et une étiquette discrète au-dessus des années. Jamais d'interaction. */
.ici { position: absolute; top: 0; bottom: 0; width: 0; z-index: 3; pointer-events: none; border-left: 1px dashed var(--statut-ecart); }
.ici::before { content: ''; position: absolute; top: -0.2rem; left: -0.25rem; width: 0.45rem; height: 0.45rem; border-radius: 50%; background: var(--statut-ecart); }
.ici-etiquette.a-gauche { transform: translateX(-100%); }
.ici-etiquette { position: absolute; top: 0.1rem; z-index: 3; transform: translateX(-50%); padding: 0 0.45rem; font-size: 0.6875rem; font-weight: 700; line-height: 1.25rem; white-space: nowrap; color: var(--couleur-sur-statut); background: var(--statut-ecart); border-radius: 999px; pointer-events: none; }
.etiquettes { display: grid; padding: 0.25rem 0.75rem 0.25rem 0; border-top: 1px solid var(--bordure); }
@media (max-width: 56.25rem) { .etiquettes { grid-template-columns: minmax(0, 1fr); } }
.gouttiere { min-height: 0.5rem; }
</style>
