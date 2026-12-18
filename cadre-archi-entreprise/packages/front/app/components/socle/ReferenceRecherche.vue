<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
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
  /** Valeurs littérales proposées en plus des objets (`fin_instruction`), retenues telles quelles. */
  fixes?: readonly string[] | undefined
  /** Capacités : niveaux proposés (le parent attendu d'une nouvelle capacité) ; un changement de niveaux vide la recherche. */
  niveaux?: readonly string[] | undefined
  /** `ordre_du_jour` : seulement ce qui peut être mis à l'ordre du jour d'une revue (le serveur filtre). */
  pour?: 'ordre_du_jour' | undefined
  /** `id` de l'`input`, pour que le `<label for>` du formulaire le désigne. */
  id: string
  invalide?: boolean
  decrit?: string | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [id: string]; selectionne: [objet: Reference] }>()
const { t, te, d } = useI18n()
const { suggestions, etat, actif, chercher, saisir, arreter } = useReferences(useApiObjets().listerReferences, () => ({ types: props.types, statuts: props.statuts, pour: props.pour, niveaux: props.niveaux }))
// Les niveaux proposés changent (le parent d'un autre niveau est attendu) : les suggestions déjà reçues ne conviennent plus.
watch(() => props.niveaux?.join(','), () => { suggestions.value = []; arreter() })

const base = useId()
const liste = `${base}-liste`
const option = (i: number): string => `${base}-opt-${String(i)}`
const texte = ref('')
const retenu = ref<Choix | undefined>(undefined)
const ouvert = ref(false)
const conteneur = ref<HTMLElement | null>(null)
const champ = ref<HTMLInputElement | null>(null)

type Choix = Reference & { fixe?: true }
const normaliser = (v: string): string => v.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase().trim()
const libelleFixe = (v: string): string => (te(`reference.fixe.${v}`) ? t(`reference.fixe.${v}`) : v)
/** Valeurs fixes qui correspondent à la saisie : proposées d'emblée, sans attendre le serveur. */
const fixesVisibles = computed<readonly Choix[]>(() => {
  const q = normaliser(texte.value)
  return (props.fixes ?? [])
    .filter((v) => q === '' || normaliser(libelleFixe(v)).includes(q) || normaliser(v).includes(q))
    .map((v) => ({ id: v, type: props.types[0] ?? 'instance', titre: libelleFixe(v), statut: '', fixe: true as const }))
})
const aucun = computed(() => etat.value === 'repos' && suggestions.value.length === 0 && fixesVisibles.value.length === 0)
const message = computed(() => {
  if (etat.value === 'attente' || etat.value === 'chargement') return t('reference.chargement')
  if (etat.value === 'erreur') return t('reference.erreur')
  if (aucun.value) return texte.value.trim() === '' ? t('reference.aide') : t('reference.aucun', { texte: texte.value.trim() })
  return ''
})
const affichables = computed<readonly Choix[]>(() => [...fixesVisibles.value, ...(etat.value === 'repos' ? suggestions.value : [])])
/** Annonce vocale : nombre de suggestions quand la liste est prête, sinon le message (chargement, erreur, aucun résultat). */
const annonce = computed(() => {
  if (!ouvert.value) return ''
  if (message.value !== '') return message.value
  return t('reference.nb_suggestions', { n: affichables.value.length }, affichables.value.length)
})

/** Valeur initiale (correction d'un objet, valeur par défaut) : on retrouve son libellé par une recherche sur l'ID exact. */
const resoudre = async (id: string): Promise<void> => {
  if (props.fixes?.includes(id)) {
    retenu.value = { id, type: props.types[0] ?? 'instance', titre: libelleFixe(id), statut: '', fixe: true }
    texte.value = libelleFixe(id)
    return
  }
  texte.value = id
  await chercher(id)
  const trouve = suggestionExacte(id, suggestions.value)
  if (props.modelValue.toUpperCase() === trouve?.id.toUpperCase()) {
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
    if (retenu.value?.id !== v) void resoudre(v)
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
const choisir = (r: Choix): void => {
  retenu.value = r
  texte.value = r.fixe === true ? r.titre : etiquette(r)
  ouvert.value = false
  arreter()
  actif.value = -1
  emit('update:modelValue', r.id)
  if (r.fixe !== true) emit('selectionne', r)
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
const instance = (code: string): string => {
  if (te(`choix.instance.${code}`)) return t(`choix.instance.${code}`)
  if (te(`code.type_instance.${code}`)) return t(`code.type_instance.${code}`)
  return code
}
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
        maxlength="100"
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
    <p
      class="visuel-cache"
      role="status"
      aria-live="polite"
    >
      {{ annonce }}
    </p>
    <div
      v-show="ouvert"
      class="panneau"
    >
      <div
        :id="liste"
        class="options"
        role="listbox"
        :aria-label="t('reference.suggestions')"
      >
        <div
          v-for="(s, i) in affichables"
          :id="option(i)"
          :key="s.id"
          role="option"
          :aria-selected="i === actif"
          class="option"
          :class="{ actif: i === actif }"
          @mousedown.prevent
          @click="choisir(s)"
          @mousemove="actif = i"
        >
          <span class="ligne">
            <span
              v-if="!s.fixe"
              class="id"
            >{{ s.id }}</span>
            <span class="titre">{{ s.titre }}</span>
            <Pill
              v-if="!s.fixe"
              :type="s.type"
              :code="s.statut"
            />
          </span>
          <span
            v-if="s.chemin"
            class="complement"
          >{{ s.chemin }}</span>
          <span
            v-if="s.date"
            class="complement"
          >{{ dateLongue(s.date) }}<template v-if="s.instance"> · {{ instance(s.instance) }}</template></span>
        </div>
      </div>
      <p
        v-if="message"
        class="message"
      >
        {{ message }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.reference { display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .reference { grid-template-columns: minmax(0, 1fr); } }
.saisie { position: relative; display: flex; }
.saisie input { flex: 1; font: inherit; padding: 0.45rem 2rem 0.45rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.saisie input.retenu { background: var(--surface-douce); }
.saisie input:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.effacer { position: absolute; right: 0.3rem; top: 50%; transform: translateY(-50%); border: 0; background: none; color: var(--texte-secondaire); font: inherit; font-size: 1.2rem; line-height: 1; padding: 0.1rem 0.4rem; cursor: pointer; }
.effacer::before { content: '\00d7'; }
.effacer:hover { color: var(--texte); }
/* Dans le flux (pas en position absolue) : un dialogue natif couperait une liste qui déborde. */
.panneau { border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); max-height: 14rem; overflow-y: auto; }
.options { margin: 0; padding: 0; }
.option { display: grid; gap: 0.1rem; padding: 0.45rem 0.65rem; cursor: pointer; }
@media (max-width: 56.25rem) { .option { grid-template-columns: minmax(0, 1fr); } }
.option.actif { background: var(--surface-douce); }
.ligne { display: flex; align-items: baseline; gap: 0.6rem; min-width: 0; }
.id { font-family: var(--police-mono); font-size: 0.85em; color: var(--texte-secondaire); white-space: nowrap; }
.titre { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.complement { font-size: 0.8125rem; color: var(--texte-secondaire); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); margin: 0; }
.message { margin: 0; padding: 0.5rem 0.65rem; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
