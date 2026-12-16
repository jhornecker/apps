<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Liste de choix cliquables (UX-E13-L2, F04) : un bouton par valeur, dans l'ordre servi. Au-delà de `SEUIL` valeurs, un champ « Filtrer » (libellé
 * visible, filtre sur le libellé sans accents ni casse) et une liste défilante bornée ; le nombre de valeurs affichées est annoncé poliment.
 * Aucune valeur n'est calculée ici : ni ordre, ni « la plus proche ».
 */
/** `detail` : texte secondaire à droite (« 4 initiatives ») ; `proche` : pastille « la plus proche » (posée par le serveur, jamais calculée ici). */
export type OptionChoix = { code: string; libelle: string; detail?: string | undefined; proche?: boolean | undefined }
const SEUIL = 8
const props = defineProps<{ options: readonly OptionChoix[]; desactive: boolean; identifiant: string }>()
const emit = defineEmits<{ choisir: [option: OptionChoix] }>()
const { t } = useI18n()
const filtre = ref('')

const sansAccents = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
const filtrable = computed(() => props.options.length > SEUIL)
const affichees = computed(() => {
  const f = sansAccents(filtre.value)
  return filtrable.value && f !== '' ? props.options.filter((o) => sansAccents(o.libelle).includes(f)) : props.options
})
</script>

<template>
  <div class="choix-filtrables">
    <template v-if="filtrable">
      <label
        class="etiquette"
        :for="`${identifiant}-filtre`"
      >{{ t('chat.correspondance.filtrer') }}</label>
      <input
        :id="`${identifiant}-filtre`"
        v-model="filtre"
        type="search"
        autocomplete="off"
        :disabled="desactive"
        :aria-controls="`${identifiant}-liste`"
      >
      <p
        class="nombre"
        role="status"
        aria-live="polite"
      >
        {{ t('chat.correspondance.nombre', { n: affichees.length }, affichees.length) }}
      </p>
    </template>
    <ul
      :id="`${identifiant}-liste`"
      class="liste"
      :class="{ bornee: filtrable }"
    >
      <li
        v-for="o in affichees"
        :key="o.code"
      >
        <button
          type="button"
          :disabled="desactive"
          @click="emit('choisir', o)"
        >
          <span class="lib">{{ o.libelle }}<span
            v-if="o.proche === true"
            class="pastille"
          >{{ t('chat.correspondance.la_plus_proche') }}</span></span>
          <span
            v-if="o.detail !== undefined"
            class="detail"
          >{{ o.detail }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.choix-filtrables { display: grid; gap: 0.35rem; min-width: 0; }
@media (max-width: 56.25rem) { .choix-filtrables { grid-template-columns: minmax(0, 1fr); } }
.etiquette { font-size: 0.8125rem; color: var(--texte-secondaire); }
input { width: 100%; font: inherit; padding: 0.4rem 0.6rem; color: var(--texte); background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
input:focus-visible, .liste button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.nombre { margin: 0; font-size: 0.78rem; color: var(--texte-secondaire); }
.liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { .liste { grid-template-columns: minmax(0, 1fr); } }
.liste.bornee { max-height: 17rem; overflow-y: auto; padding-right: 0.25rem; }
.liste button { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; text-align: left; font: inherit; font-size: 0.9rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.liste button:hover:not(:disabled) { border-color: var(--couleur-accent); color: var(--couleur-accent); }
.liste button:disabled { opacity: 0.55; cursor: not-allowed; }
.lib { overflow-wrap: anywhere; }
.pastille { margin-left: 0.4rem; font-size: 0.68rem; padding: 0 0.45rem; border-radius: 999px; border: 1px solid var(--couleur-accent); color: var(--couleur-accent); white-space: nowrap; }
.detail { white-space: nowrap; font-size: 0.76rem; color: var(--texte-secondaire); }
</style>
