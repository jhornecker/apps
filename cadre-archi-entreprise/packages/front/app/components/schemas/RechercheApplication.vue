<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useReferences } from '~/composables/useReferences'
import type { DonneesCalque } from '~/utils/editeur-schema'
import type { Reference } from '~/utils/references'

/**
 * Champ de l'éditeur de schéma qui propose les applications du référentiel pendant la frappe (liste du serveur, donc ses
 * droits de lecture), avec leur cycle de vie, leur TIME et leur criticité. `libre` ajoute le choix « garder comme boîte libre ».
 * Il ne décide de rien : il émet `texte` (frappe validée), `choisi` (application retenue) ou `libre`.
 */
const props = defineProps<{ modelValue: string; id: string; placeholder?: string; libre?: boolean; details: Readonly<Record<string, DonneesCalque>>; etiquette: string }>()
const emit = defineEmits<{ 'update:modelValue': [v: string]; texte: [v: string]; choisi: [r: Reference]; libre: [v: string] }>()
const { t } = useI18n()
const { suggestions, etat, chercher, saisir, arreter } = useReferences(useApiObjets().listerReferences, () => ({ types: ['application'] }))
const liste = useId()
const ouvert = ref(false)
const saisie = ref(props.modelValue)
watch(() => props.modelValue, (v) => { saisie.value = v })

const choix = computed(() => (ouvert.value && saisie.value.trim() !== '' ? suggestions.value.slice(0, 5) : []))
const montreLibre = computed(() => props.libre === true && ouvert.value && saisie.value.trim() !== '' && etat.value === 'repos')
const detail = (r: Reference): string => {
  const d = props.details[r.id]
  return [
    r.statut === '' ? '' : r.statut,
    d?.time ? `${t('schemas.editeur.calques.time')} ${t(`schemas.editeur.code.${d.time}`)}` : '',
    d?.criticite ? t(`schemas.editeur.code.${d.criticite}`) : '',
  ].filter((x) => x !== '').join(' · ')
}
const surSaisie = (e: Event): void => {
  saisie.value = (e.target as HTMLInputElement).value
  emit('update:modelValue', saisie.value)
  ouvert.value = true
  saisir(saisie.value)
}
const valider = (): void => { if (saisie.value !== props.modelValue) emit('texte', saisie.value) }
const surSortie = (): void => { setTimeout(() => { ouvert.value = false; arreter() }, 150); valider() }
const prendre = (r: Reference): void => { ouvert.value = false; arreter(); saisie.value = ''; emit('choisi', r) }
const garderLibre = (): void => { ouvert.value = false; arreter(); emit('libre', saisie.value.trim()) }
const touche = (e: KeyboardEvent): void => {
  if (e.key === 'Escape') { ouvert.value = false; arreter() }
  else if (e.key === 'Enter') { e.preventDefault(); valider() }
}
defineExpose({ chercher })
</script>

<template>
  <div class="recherche">
    <input
      :id="id"
      type="text"
      role="combobox"
      autocomplete="off"
      :aria-label="etiquette"
      :aria-expanded="choix.length > 0 || montreLibre"
      :aria-controls="liste"
      :placeholder="placeholder"
      :value="saisie"
      maxlength="80"
      @input="surSaisie"
      @focus="ouvert = true"
      @blur="surSortie"
      @keydown="touche"
    >
    <ul
      v-if="choix.length > 0 || montreLibre"
      :id="liste"
      class="liste"
      role="listbox"
    >
      <li
        v-for="r in choix"
        :key="r.id"
        role="option"
        aria-selected="false"
        @pointerdown.prevent="prendre(r)"
      >
        <span class="ligne"><strong>{{ r.titre }}</strong><span class="id">{{ r.id }}</span></span>
        <span class="detail">{{ detail(r) }}</span>
      </li>
      <li
        v-if="montreLibre"
        class="libre"
        role="option"
        aria-selected="false"
        @pointerdown.prevent="garderLibre"
      >
        {{ t('schemas.editeur.garder_libre', { nom: saisie.trim() }) }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.recherche { position: relative; min-width: 0; }
input { box-sizing: border-box; width: 100%; font: inherit; padding: 0.4rem 0.55rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.liste { position: absolute; z-index: 5; inset-inline: 0; margin: 2px 0 0; padding: 0; list-style: none; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); box-shadow: 0 4px 12px color-mix(in srgb, var(--texte) 18%, transparent); font-weight: 400; }
li { display: grid; gap: 0.1rem; padding: 0.4rem 0.6rem; cursor: pointer; font-size: 0.875rem; }
@media (max-width: 56.25rem) { li { grid-template-columns: minmax(0, 1fr); } }
li:hover { background: var(--surface-douce); }
.ligne { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; }
.id { padding: 0 0.4rem; border-radius: 999px; background: var(--surface-douce); color: var(--texte-secondaire); font-size: 0.75rem; }
.detail { color: var(--texte-secondaire); font-size: 0.75rem; text-transform: capitalize; }
.libre { border-top: 1px solid var(--bordure); color: var(--texte-secondaire); }
</style>
