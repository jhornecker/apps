<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { BarreFrise, Frise } from '~/utils/geste-decision'

/** Calendrier de l'option choisie (UX-E29-F02) : huit trimestres, l'initiative d'aujourd'hui puis avec l'option. Positions servies par le serveur (`friseDe` ne fait que la géométrie). */
const props = defineProps<{ frise: Frise; nomA: string; nomB: string }>()
const { t } = useI18n()
const colonnes = Array.from({ length: 8 }, (_, i) => i)
const debut = (b: BarreFrise): number => b.debut + 2
const fin = (b: BarreFrise): number => b.fin + 3
/** Position dans la grille par classes (`d<début>`, `f<fin>`) : la CSP interdit l'attribut `style`. */
const pos = (b: BarreFrise): string[] => [`d${debut(b)}`, `f${fin(b)}`]
const barreDe = (cle: 'a' | 'b', liste: readonly BarreFrise[]): BarreFrise | undefined => liste.find((b) => b.cle === cle)
</script>

<template>
  <div
    class="frise"
    role="img"
    :aria-label="t('geste_decision.frise.titre')"
  >
    <div />
    <div
      v-for="i in colonnes"
      :key="i"
      class="h"
    >
      {{ props.frise.colonnes[i] }}
    </div>
    <div class="nom">
      {{ nomB }}
    </div>
    <div
      v-if="barreDe('b', props.frise.avec)"
      class="bar"
      :class="pos(barreDe('b', props.frise.avec) as BarreFrise)"
    />
    <div class="nom">
      {{ t('geste_decision.frise.aujourdhui', { nom: nomA }) }}
    </div>
    <div
      v-if="barreDe('a', props.frise.aujourdhui)"
      class="bar fige"
      :class="pos(barreDe('a', props.frise.aujourdhui) as BarreFrise)"
    />
    <div class="nom">
      {{ t('geste_decision.frise.avec', { nom: nomA }) }}
    </div>
    <div
      v-if="barreDe('a', props.frise.avec)"
      class="bar choisie"
      :class="[...pos(barreDe('a', props.frise.avec) as BarreFrise), { abandonnee: barreDe('a', props.frise.avec)?.abandonnee }]"
    >
      <template v-if="barreDe('a', props.frise.avec)?.abandonnee">
        {{ t('geste_decision.frise.abandonnee') }}
      </template>
    </div>
  </div>
</template>

<style scoped>
.frise { display: grid; grid-template-columns: 11rem repeat(8, minmax(2.2rem, 1fr)); gap: 4px 2px; align-items: center; font-size: 0.8125rem; }
.h { text-align: center; color: var(--texte-secondaire); }
.nom { grid-column: 1; color: var(--texte-secondaire); padding-right: 0.5rem; }
.bar { height: 1.1rem; border-radius: 4px; background: color-mix(in srgb, var(--texte-secondaire) 35%, var(--surface)); font-size: 0.75rem; text-align: center; }
.bar.fige { background: color-mix(in srgb, var(--texte-secondaire) 25%, var(--surface)); }
.bar.choisie { background: color-mix(in srgb, var(--statut-attente) 55%, var(--surface)); }
.bar.abandonnee { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--statut-ecart) 30%, var(--surface)) 0 6px, var(--surface) 6px 12px); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.d2 { grid-column-start: 2; }
.f3 { grid-column-end: 3; }
.d3 { grid-column-start: 3; }
.f4 { grid-column-end: 4; }
.d4 { grid-column-start: 4; }
.f5 { grid-column-end: 5; }
.d5 { grid-column-start: 5; }
.f6 { grid-column-end: 6; }
.d6 { grid-column-start: 6; }
.f7 { grid-column-end: 7; }
.d7 { grid-column-start: 7; }
.f8 { grid-column-end: 8; }
.d8 { grid-column-start: 8; }
.f9 { grid-column-end: 9; }
.d9 { grid-column-start: 9; }
.f10 { grid-column-end: 10; }
</style>
