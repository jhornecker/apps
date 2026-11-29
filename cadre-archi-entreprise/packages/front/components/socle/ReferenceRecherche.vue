<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { deplacer } from '~/composables/useRecherche'
import { useReferences } from '~/composables/useReferences'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { etiquette, suggestionExacte, type Reference } from '~/utils/references'
import Pill from './Pill.vue'

/**
 * Champ de recherche libre à autocomplétion pour désigner un objet du référentiel : on tape un morceau d'ID ou de
 * libellé (une revue : sa date), des suggestions « ID · libellé · statut » apparaissent, on en retient une. La valeur du
 * modèle est l'ID, vide tant qu'aucune suggestion n'est retenue : un texte qui ne correspond à rien n'est jamais envoyé.
 * Combobox ARIA. Entrée choisit la suggestion active ; Échap ferme la liste sans fermer le dialogue qui la porte.
 */
const props = defineProps<{
  modelValue: string
  types: readonly TypeObjet[]
  statuts?: readonly string[] | undefined
  /** `id` de l'`input`, pour que le `<label for>` du formulaire le désigne. */
  id: string
  invalide?: boolean
  decrit?: string | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [id: string] }>()
const { t, te, d } = useI18n()
const { suggestions, etat, actif, chercher, saisir, arreter } = useReferences(useApi().lire, () => ({ types: props.types, statuts: props.statuts }))

const base = useId()
const liste = `${base}-liste`
const option = (i: number): string => `${base}-opt-${String(i)}`
const texte = ref('')
const retenu = ref<Reference | undefined>(undefined)
const ouvert = ref(false)
const conteneur = ref<HTMLElement | null>(null)
const champ = ref<HTMLInputElement | null>(null)

const aucun = computed(() => etat.value === 'repos' && suggestions.value.length === 0)
const message = computed(() => {
  if (etat.value === 'attente' || etat.value === 'chargement') return t('reference.chargement')
  if (etat.value === 'erreur') return t('reference.erreur')
  if (aucun.value) return texte.value.trim() === '' ? t('reference.aide') : t('reference.aucun', { texte: texte.value.trim() })
  return ''
})
const affichables = computed(() => (etat.value === 'repos' ? suggestions.value : []))

/** Valeur initiale (correction d'un objet, valeur par défaut) : on retrouve son libellé par une recherche sur l'ID exact. */
const resoudre = async (id: string): Promise<void> => {
  texte.value = id
  await chercher(id)
  const trouve = suggestionExacte(id, suggestions.value)
  if (trouve !== undefined && props.modelValue.toUpperCase() === trouve.id.toUpperCase()) {
    retenu.value = trouve
    texte.value = etiquette(trouve)
  }
}
watch(
  () => props.modelValue,
  (v) => {
    if (v === '') {
      if (retenu.value !== undefined) {
        retenu.value = undefined
        texte.value = ''
      }
      return
    }
    if (retenu.value === undefined || retenu.value.id !== v) void resoudre(v)
  },
  { immediate: true },
)

const surSaisie = (e: Event): void => {
  texte.value = (e.target as HTMLInputElement).value
  if (retenu.value !== undefined || props.modelValue !== '') {
    retenu.value = undefined
    emit('update:modelValue', '')
  }
  ouvert.value = true
  saisir(texte.value)
}
const ouvrir = (): void => {
  ouvert.value = true
  // Saisie vide : on propose les premiers objets du type ; sinon on garde les suggestions de la saisie courante.
  if (retenu.value === undefined && suggestions.value.length === 0) void chercher(texte.value)
}
const choisir = (r: Reference): void => {
  retenu.value = r
  texte.value = etiquette(r)
  ouvert.value = false
  arreter()
  actif.value = -1
  emit('update:modelValue', r.id)
}
const effacer = async (): Promise<void> => {
  retenu.value = undefined
  texte.value = ''
  emit('update:modelValue', '')
  await nextTick()
  champ.value?.focus()
  ouvert.value = true
  void chercher('')
}

const clavier = (e: KeyboardEvent): void => {
  if (e.key === 'Escape') {
    if (ouvert.value) {
      // Ferme la liste seulement : le dialogue qui porte le champ ne doit pas se fermer.
      e.preventDefault()
      e.stopPropagation()
      ouvert.value = false
    }
    return
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!ouvert.value) ouvrir()
    if (affichables.value.length > 0) actif.value = deplacer(actif.value, affichables.value.length, e.key === 'ArrowDown' ? 'bas' : 'haut')
    return
  }
  if (e.key === 'Enter' && ouvert.value) {
    const choisie = affichables.value[actif.value] ?? suggestionExacte(texte.value, affichables.value)
    if (choisie !== undefined) {
      // Retient la suggestion sans envoyer le formulaire.
      e.preventDefault()
      choisir(choisie)
    } else if (etat.value !== 'repos' || texte.value.trim() !== '') {
      e.preventDefault()
    }
  }
}
/** À la sortie du champ : un ID saisi en entier est retenu ; le reste est abandonné (jamais envoyé). */
const sortie = (e: FocusEvent): void => {
  if (conteneur.value?.contains(e.relatedTarget as Node | null)) return
  ouvert.value = false
  if (retenu.value === undefined && texte.value.trim() !== '') {
    const exacte = suggestionExacte(texte.value, suggestions.value)
    if (exacte !== undefined) choisir(exacte)
  }
}
onBeforeUnmount(arreter)

const dateLongue = (iso: string): string => {
  const [a, m, j] = iso.split('-').map(Number)
  return a === undefined || m === undefined || j === undefined ? iso : d(new Date(a, m - 1, j), 'long')
}
const instance = (code: string): string => (te(`choix.instance.${code}`) ? t(`choix.instance.${code}`) : code)
</script>

<template>
  <div
    ref="conteneur"
    class="reference"
    @focusout="sortie"
  >
    <div class="saisie">
      <input
        :id="id"
        ref="champ"
        type="text"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        :value="texte"
        :aria-expanded="ouvert"
        aria-autocomplete="list"
        :aria-controls="liste"
        :aria-activedescendant="ouvert && actif >= 0 ? option(actif) : undefined"
        :aria-invalid="invalide ? 'true' : undefined"
        :aria-describedby="decrit"
        :class="{ retenu: retenu !== undefined }"
        @input="surSaisie"
        @focus="ouvrir"
        @keydown="clavier"
      >
      <button
        v-if="texte !== ''"
        type="button"
        class="effacer"
        :aria-label="t('reference.effacer')"
        @click="effacer"
      />
    </div>
    <div
      v-show="ouvert"
      class="panneau"
    >
      <ul
        :id="liste"
        role="listbox"
        :aria-label="t('reference.suggestions')"
      >
        <li
          v-for="(s, i) in affichables"
          :id="option(i)"
          :key="s.id"
          role="option"
          :aria-selected="i === actif"
          :class="{ actif: i === actif }"
          @mousedown.prevent
          @click="choisir(s)"
          @mousemove="actif = i"
        >
          <span class="ligne">
            <span class="id">{{ s.id }}</span>
            <span class="titre">{{ s.titre }}</span>
            <Pill
              :type="s.type"
              :code="s.statut"
            />
          </span>
          <span
            v-if="s.date"
            class="complement"
          >{{ dateLongue(s.date) }}<template v-if="s.instance"> · {{ instance(s.instance) }}</template></span>
        </li>
      </ul>
      <p
        v-if="message"
        class="message"
        role="status"
      >
        {{ message }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.reference { display: grid; gap: 0.3rem; }
.saisie { position: relative; display: flex; }
.saisie input { flex: 1; font: inherit; padding: 0.45rem 2rem 0.45rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.saisie input.retenu { background: var(--surface-douce); }
.saisie input:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.effacer { position: absolute; right: 0.3rem; top: 50%; transform: translateY(-50%); border: 0; background: none; color: var(--texte-secondaire); font: inherit; font-size: 1.2rem; line-height: 1; padding: 0.1rem 0.4rem; cursor: pointer; }
.effacer::before { content: '\00d7'; }
.effacer:hover { color: var(--texte); }
/* Dans le flux (pas en position absolue) : un dialogue natif couperait une liste qui déborde. */
.panneau { border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); max-height: 14rem; overflow-y: auto; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: grid; gap: 0.1rem; padding: 0.45rem 0.65rem; cursor: pointer; }
li.actif { background: var(--surface-douce); }
.ligne { display: flex; align-items: baseline; gap: 0.6rem; min-width: 0; }
.id { font-family: var(--police-mono); font-size: 0.85em; color: var(--texte-secondaire); white-space: nowrap; }
.titre { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.complement { font-size: 0.8125rem; color: var(--texte-secondaire); }
.message { margin: 0; padding: 0.5rem 0.65rem; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
