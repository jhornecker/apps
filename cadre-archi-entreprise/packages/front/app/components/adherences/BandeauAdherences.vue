<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MatriceAdherencesApi } from '~/utils/adherences'

/**
 * Bandeau de la carte (maquette 17) : à gauche les pastilles de lecture calculées par le serveur (adhérences à traiter, conflits de
 * priorité, dépendances non tenues), à droite « Classement » (initiatives les plus adhérentes) et « Filtres » (déplie les filtres).
 */
defineProps<{ bandeau: MatriceAdherencesApi['bandeau']; conflits: number; nbFiltres: number; filtresOuverts: boolean; idFiltres: string }>()
const emit = defineEmits<{ aller: []; 'update:filtresOuverts': [boolean] }>()
const { t } = useI18n()

const classementOuvert = ref(false)
const racine = ref<HTMLElement | null>(null)
const boutonClassement = ref<HTMLButtonElement | null>(null)
const idClassement = useId()
const dehors = (e: Event): void => {
  if (racine.value !== null && e.target instanceof Node && !racine.value.contains(e.target)) classementOuvert.value = false
}
/** Échap referme la liste et rend le focus à « Classement » ; l'événement est marqué pour que la popup ouverte ne se ferme pas en même temps. */
const echap = (e: KeyboardEvent): void => {
  if (e.key !== 'Escape' || !classementOuvert.value) return
  classementOuvert.value = false
  e.preventDefault()
  boutonClassement.value?.focus({ preventScroll: true })
}
onMounted(() => {
  document.addEventListener('pointerdown', dehors)
  document.addEventListener('keydown', echap)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', dehors)
  document.removeEventListener('keydown', echap)
})
</script>

<template>
  <div
    class="bandeau"
    data-test="bandeau"
  >
    <button
      type="button"
      class="aller"
      :disabled="bandeau.nonQualifiees === 0"
      data-garde-popup
      :title="t('adherences.bandeau_a_traiter_aller')"
      @click="emit('aller')"
    >
      <Pill
        :libelle="t('adherences.bandeau_a_traiter', bandeau.nonQualifiees)"
        :couleur="bandeau.nonQualifiees > 0 ? 'attente' : 'conforme'"
      />
    </button>
    <Pill
      :libelle="t('adherences.bandeau_conflits', conflits)"
      :couleur="conflits > 0 ? 'ecart' : 'conforme'"
    />
    <Pill
      :libelle="t('adherences.bandeau_non_tenues', bandeau.dependancesNonTenues)"
      :couleur="bandeau.dependancesNonTenues > 0 ? 'ecart' : 'conforme'"
    />
    <span class="espace" />
    <div
      ref="racine"
      class="classement"
    >
      <button
        ref="boutonClassement"
        type="button"
        class="bouton"
        :aria-expanded="classementOuvert"
        :aria-controls="idClassement"
        @click="classementOuvert = !classementOuvert"
      >
        {{ t('adherences.classement') }}
      </button>
      <div
        v-show="classementOuvert"
        :id="idClassement"
        class="liste"
      >
        <h3>{{ t('adherences.classement_titre') }}</h3>
        <ol v-if="bandeau.plusAdherentes.length > 0">
          <li
            v-for="p in bandeau.plusAdherentes"
            :key="p.id"
          >
            <IdLink
              :id="p.id"
              :titre="p.titre"
            /> <span class="score">{{ t('adherences.score', { n: p.score }) }}</span>
          </li>
        </ol>
        <p
          v-else
          class="aucune"
        >
          {{ t('adherences.classement_aucune') }}
        </p>
      </div>
    </div>
    <button
      type="button"
      class="bouton"
      :aria-expanded="filtresOuverts"
      :aria-controls="idFiltres"
      @click="emit('update:filtresOuverts', !filtresOuverts)"
    >
      {{ t('adherences.filtres') }}<span
        v-if="nbFiltres > 0"
        class="compteur"
      >{{ nbFiltres }}</span>
    </button>
  </div>
</template>

<style scoped>
.bandeau { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; margin-bottom: 0.9rem; }
.espace { flex: 1; }
.aller { padding: 0; border: 0; background: none; cursor: pointer; font: inherit; border-radius: 999px; }
.aller:disabled { cursor: default; }
.aller:not(:disabled):hover { filter: brightness(0.95); }
.compteur { margin-left: 0.4rem; min-width: 1.3rem; padding: 0 0.4rem; border-radius: 999px; font-size: 0.75rem; font-weight: 700; color: var(--couleur-sur-accent); background: var(--couleur-accent); }
.classement { position: relative; }
.liste { position: absolute; right: 0; top: calc(100% + 0.35rem); z-index: 20; width: 22rem; max-width: 80vw; padding: 0.8rem 1rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau); }
h3 { margin: 0 0 0.5rem; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--texte-secondaire); }
ol { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { ol { grid-template-columns: minmax(0, 1fr); } }
li { padding: 0.25rem 0; border-bottom: 1px solid var(--bordure); }
.score { color: var(--texte-secondaire); font-size: 0.85rem; }
.aucune { margin: 0; color: var(--texte-secondaire); }
</style>
