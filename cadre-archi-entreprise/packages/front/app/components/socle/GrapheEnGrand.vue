<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'

/**
 * Enveloppe commune de tous les graphes : un bouton « Ouvrir en grand » ouvre le même graphe dans une fenêtre plein écran, avec un zoom (− / + / 100 %).
 * Le contenu vient du slot (rendu une seconde fois dans la fenêtre) : un graphe n'a donc ni bouton ni zoom à écrire lui-même.
 * Le slot reçoit `grand` (faux dans la page, vrai dans la fenêtre). Un graphe qui a son propre zoom (schémas C1/C2) passe `:zoom="false"` et s'ajuste à `grand`.
 */
const props = withDefaults(defineProps<{ titre: string; zoom?: boolean }>(), { zoom: true })
const { t } = useI18n()
const ouvert = ref(false)
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const
const rang = ref<number>(2)
const pas = (sens: -1 | 1): void => { rang.value = Math.min(ZOOMS.length - 1, Math.max(0, rang.value + sens)) }
const ouvrir = (): void => { rang.value = 2; ouvert.value = true }
</script>

<template>
  <div class="graphe-en-grand">
    <div class="barre">
      <button
        type="button"
        class="grand"
        data-testid="graphe-ouvrir-en-grand"
        :aria-label="`${t('socle.graphe.ouvrir')} : ${props.titre}`"
        @click="ouvrir"
      >
        {{ t('socle.graphe.ouvrir') }}
      </button>
    </div>
    <slot :grand="false" />
    <Dialogue
      v-if="ouvert"
      :titre="props.titre"
      variante="simple"
      largeur="plein"
      croix
      @ferme="ouvert = false"
    >
      <div
        v-if="props.zoom"
        class="zooms"
        role="group"
        :aria-label="t('socle.graphe.zoom')"
      >
        <button
          type="button"
          :disabled="rang === 0"
          :aria-label="t('socle.graphe.reduire')"
          @click="pas(-1)"
        >
          {{ t('socle.graphe.moins') }}
        </button>
        <span
          class="niveau"
          aria-live="polite"
        >{{ Math.round(ZOOMS[rang]! * 100) }} %</span>
        <button
          type="button"
          :disabled="rang === ZOOMS.length - 1"
          :aria-label="t('socle.graphe.agrandir')"
          @click="pas(1)"
        >
          {{ t('socle.graphe.plus') }}
        </button>
        <button
          type="button"
          :disabled="rang === 2"
          @click="rang = 2"
        >
          {{ t('socle.graphe.reinitialiser') }}
        </button>
      </div>
      <div
        class="plan"
        data-testid="graphe-en-grand"
      >
        <div
          class="contenu-zoom"
          :style="props.zoom ? { zoom: ZOOMS[rang] } : undefined"
        >
          <slot :grand="true" />
        </div>
      </div>
    </Dialogue>
  </div>
</template>

<style scoped>
.graphe-en-grand { min-width: 0; }
.barre { display: flex; justify-content: flex-end; margin-bottom: 0.3rem; }
.grand, .zooms button { padding: 0.25rem 0.6rem; font: inherit; font-size: 0.82rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.grand:hover, .zooms button:hover:not(:disabled) { border-color: var(--couleur-accent); color: var(--couleur-accent); }
.zooms button:disabled { opacity: 0.5; cursor: default; }
.zooms { display: flex; align-items: center; gap: 0.4rem; margin-bottom: 0.6rem; }
.niveau { min-width: 3.2rem; text-align: center; font-variant-numeric: tabular-nums; }
.plan:has(.vue-schema) { overflow: hidden; display: flex; flex-direction: column; height: calc(100vh - 8rem); }
.plan:has(.vue-schema) .contenu-zoom { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.plan { overflow: auto; max-height: calc(100vh - 11rem); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.5rem; }
</style>
