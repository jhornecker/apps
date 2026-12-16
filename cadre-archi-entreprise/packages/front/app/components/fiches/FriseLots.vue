<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PisteTrimestres, { type BandePiste } from '~/components/roadmap/PisteTrimestres.vue'
import { placeDansFenetre } from '~/utils/piste'
import { texteEquipe } from '~/utils/equipes'
import { avantDemarrage, type LotInitApi } from '~/utils/lots'
import { fenetreDepuisAnnee, indexTrimestre } from '~/utils/trimestres'

/**
 * Frise compacte des lots (UX-E12-L2) : chaque lot à la période que le serveur sert (barre en pointillé : « à la suite », contour : avant le démarrage),
 * liste équivalente masquée visuellement ; un lot sans période est signalé « à dater ». Lecture seule : aucune règle de placement ici.
 */
const props = defineProps<{ lots: readonly LotInitApi[] }>()
const { t } = useI18n()
const placés = computed(() => props.lots.filter((l) => l.periode !== null && l.statut !== 'abandonne'))
const adater = computed(() => props.lots.filter((l) => l.periode === null && l.statut !== 'abandonne'))
/** Fenêtre ancrée sur l'année du plus ancien lot placé (l'année du jour seulement sans lot placé). */
const annee = computed(() => (placés.value.length === 0 ? new Date().getUTCFullYear() : Math.min(...placés.value.map((l) => Number((l.periode as { debut: string }).debut.slice(0, 4))))))
const trimestres = computed(() => fenetreDepuisAnnee(annee.value))
const horsFenetre = computed(() => placés.value.filter((l) => place(l) === null))
const bandes = computed<BandePiste[]>(() => [{ cle: 'lots', lignes: Math.max(1, placés.value.length), aria: t('lots.chronologie.titre') }])
const place = (l: LotInitApi) => (l.periode === null ? null : placeDansFenetre(trimestres.value, l.periode.debut, indexTrimestre(l.periode.fin) - indexTrimestre(l.periode.debut) + 1))
const numero = (id: string): string => id.slice(id.lastIndexOf('-') + 1)
</script>

<template>
  <div class="chronologie">
    <PisteTrimestres
      :annee="annee"
      :trimestres="trimestres"
      :bandes="bandes"
      :vide="placés.length === 0"
      par-rangee
    >
      <template #etiquette>
        <strong class="titre">{{ t('lots.chronologie.titre') }}</strong>
      </template>
      <template #vide>
        {{ t('lots.dates.non_place') }}
      </template>
      <template #bande="{ rangee }">
        <template
          v-for="(l, k) in placés"
          :key="l.id"
        >
          <div
            v-if="place(l)"
            class="barre"
            :class="{ suite: !l.demarrage, alerte: avantDemarrage(l) }"
            role="img"
            :aria-label="t('lots.chronologie.periode', { lot: l.id, debut: l.periode?.debut ?? '', fin: l.periode?.fin ?? '' })"
            :style="{ gridColumn: `${String(place(l)?.colonne ?? 1)} / span ${String(place(l)?.etendue ?? 1)}`, gridRow: String(rangee + 1 + k) }"
          >
            {{ numero(l.id) }}{{ l.equipeEffective ? ` · ${texteEquipe(l.equipeEffective)}` : '' }}
          </div>
        </template>
      </template>
    </PisteTrimestres>
    <ul class="sr-only">
      <li
        v-for="l in placés"
        :key="l.id"
      >
        {{ t('lots.chronologie.periode', { lot: l.id, debut: l.periode?.debut ?? '', fin: l.periode?.fin ?? '' }) }}
      </li>
    </ul>
    <p
      v-for="l in horsFenetre"
      :key="`hors-${l.id}`"
      class="adater"
    >
      {{ t('lots.chronologie.hors_fenetre', { lot: l.id, debut: l.periode?.debut ?? '', fin: l.periode?.fin ?? '' }) }}
    </p>
    <p
      v-for="l in adater"
      :key="l.id"
      class="adater"
    >
      {{ t('lots.chronologie.a_dater', { lot: l.id }) }}
    </p>
  </div>
</template>

<style scoped>
.chronologie { display: grid; gap: 0.4rem; overflow-x: auto; }
@media (max-width: 56.25rem) { .chronologie { grid-template-columns: minmax(0, 1fr); } }
.titre { font-size: 0.8125rem; }
.barre { display: flex; align-items: center; padding: 0 0.5rem; min-width: 0; overflow: hidden; white-space: nowrap; font-size: 0.75rem; border-radius: var(--rayon-petit); background: var(--portefeuille-0); color: var(--couleur-sur-accent); }
.barre.suite { background: transparent; color: var(--texte); border: 1.5px dashed var(--portefeuille-0); }
.barre.alerte { outline: 2px solid var(--statut-ecart); }
.adater { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; margin: 0; padding: 0; }
</style>
