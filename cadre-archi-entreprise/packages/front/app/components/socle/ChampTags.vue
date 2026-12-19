<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTagsParc } from '~/composables/useTagsParc'
import { analyserTag, suggererTags } from '~/utils/tags'

/**
 * Étiquettes d'un formulaire de modification (UX-E27-F03) : le même sélecteur que la fiche (famille puis valeur, auto-complétion sur les étiquettes déjà
 * posées dans le parc, création possible), à la place de la saisie libre « Famille : valeur ». La valeur du formulaire reste le texte séparé par des
 * virgules que `convertir` (utils/edition.ts) transforme en liste : rien ne change côté écriture.
 */
const props = defineProps<{ id: string; modelValue: string; decrit?: string | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [valeur: string] }>()
const { t } = useI18n()
const { parc, charger } = useTagsParc()
onMounted(() => void charger())
const CROIX = '×'
const posees = computed(() => props.modelValue.split(',').map((x) => x.trim()).filter((x) => x !== ''))
const saisie = ref('')
const ouvert = ref(false)
const actif = ref(0)
const suggestions = computed(() => suggererTags(saisie.value, parc.value, posees.value))
const idListe = useId()
const idOption = (i: number): string => `${idListe}-${i}`
const deroulee = computed(() => ouvert.value && suggestions.value.length > 0)
const ecrire = (liste: readonly string[]): void => emit('update:modelValue', liste.join(', '))
const ajouter = (brut: string): void => {
  const propre = analyserTag(brut.replaceAll(',', ' ')).brut
  if (propre !== '' && !posees.value.includes(propre)) ecrire([...posees.value, propre])
  saisie.value = ''
  ouvert.value = false
}
const retirer = (brut: string): void => ecrire(posees.value.filter((x) => x !== brut))
const valider = (): void => {
  const s = suggestions.value[actif.value] ?? suggestions.value[0]
  if (s !== undefined) ajouter(s.brut)
  else if (saisie.value.trim() !== '') ajouter(saisie.value)
}
const clavier = (e: KeyboardEvent): void => {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (deroulee.value) actif.value = Math.min(actif.value + 1, suggestions.value.length - 1)
    else { ouvert.value = true; actif.value = 0 }
  }
  else if (e.key === 'ArrowUp') { e.preventDefault(); actif.value = Math.max(actif.value - 1, 0) }
  else if (e.key === 'Enter') { e.preventDefault(); valider() }
  else if (e.key === 'Escape' && deroulee.value) { e.preventDefault(); ouvert.value = false }
}
</script>

<template>
  <div class="champ-tags">
    <ul
      v-if="posees.length > 0"
      class="tags"
    >
      <li
        v-for="x in posees"
        :key="x"
        class="tag"
      >
        <template v-if="analyserTag(x).famille !== null">
          <span class="famille">{{ analyserTag(x).famille }} :</span>{{ analyserTag(x).valeur }}
        </template>
        <template v-else>
          {{ x }}
        </template>
        <button
          type="button"
          class="retirer"
          :aria-label="t('tags.retirer', { tag: x })"
          @click="retirer(x)"
        >
          {{ CROIX }}
        </button>
      </li>
    </ul>
    <div class="saisie">
      <input
        :id="id"
        v-model="saisie"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="deroulee"
        :aria-controls="idListe"
        :aria-activedescendant="deroulee ? idOption(actif) : undefined"
        :aria-describedby="decrit"
        :placeholder="t('tags.saisie.placeholder')"
        maxlength="80"
        @input="ouvert = true; actif = 0"
        @focus="ouvert = true"
        @blur="ouvert = false"
        @keydown="clavier"
      >
      <div
        v-if="deroulee"
        :id="idListe"
        class="suggestions"
        role="listbox"
        :aria-label="t('tags.saisie.existantes')"
      >
        <div
          v-for="(s, i) in suggestions"
          :id="idOption(i)"
          :key="s.brut"
          role="option"
          :aria-selected="i === actif"
          :class="{ actif: i === actif }"
          @mousedown.prevent="ajouter(s.brut)"
        >
          <template v-if="s.creation">
            <span class="creer">{{ t('tags.saisie.creer', { tag: s.brut }) }}</span>
          </template>
          <template v-else>
            <span class="tag"><span class="famille">{{ s.famille }} :</span>{{ s.valeur }}</span>
            <span class="note">{{ t('tags.saisie.initiatives', s.nombre) }}</span>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tags { list-style: none; margin: 0 0 0.5rem; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.tag { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.15rem 0.7rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--surface-douce); font-size: 0.9rem; }
.famille { color: var(--texte-secondaire); font-weight: 600; }
.retirer { border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; font-size: 1.05rem; padding: 0; line-height: 1; }
.saisie { position: relative; max-width: 28rem; }
input { width: 100%; font: inherit; padding: 0.45rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.suggestions { position: absolute; z-index: 10; left: 0; right: 0; top: calc(100% + 0.25rem); margin: 0; padding: 0.3rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); display: grid; gap: 0.1rem; }
@media (max-width: 56.25rem) { .suggestions { grid-template-columns: minmax(0, 1fr); } }
.suggestions [role="option"] { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.35rem 0.5rem; border-radius: var(--rayon-petit); cursor: pointer; }
.suggestions [role="option"].actif { background: var(--surface-douce); }
.creer { color: var(--couleur-accent); font-weight: 600; }
.note { color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
