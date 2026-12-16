<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ChoixPersonne from '~/components/socle/ChoixPersonne.vue'
import NomPersonne from '~/components/socle/NomPersonne.vue'
import { idAnnuaireSaisi, joindrePersonnes, separerPersonnes, type NomsApi, type PersonneTrouvee } from '~/utils/personnes'

/**
 * Désigner plusieurs personnes (membres d'une instance) : la liste des personnes choisies, chacune retirable, et un `ChoixPersonne` pour en ajouter une
 * (suggestion de l'annuaire, ou texte libre validé par Entrée, par le bouton ou en quittant le champ). La valeur du modèle est une chaîne de formulaire :
 * les valeurs de `encoderPersonne`, séparées (`joindrePersonnes`) ; `decoderPersonnes` en tire la liste à envoyer. Sans doublon.
 */
const props = defineProps<{
  modelValue: string
  /** `id` du champ d'ajout, pour que le `<label for>` du formulaire le désigne. */
  id: string
  /** Noms déjà servis par l'API (fiche) : les personnes choisies en base s'affichent par leur nom. */
  noms?: NomsApi | undefined
  invalide?: boolean
  decrit?: string | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [valeur: string] }>()
const { t } = useI18n()

const base = useId()
const elements = computed(() => separerPersonnes(props.modelValue))
/** Saisie en cours dans le champ d'ajout (texte libre en cours de frappe, ou référence d'annuaire qui vient d'être choisie). */
const ajout = ref('')
/** Change à chaque ajout : le champ est recréé vide (et reprend le focus). */
const rang = ref(0)
const retenues = ref<Readonly<Record<string, { nom: string; direction: string | null }>>>({})
const nomsAffiches = computed<NomsApi>(() => ({ ...props.noms, ...retenues.value }))

const ajouter = (valeur: string): void => {
  const v = valeur.trim()
  ajout.value = ''
  rang.value++
  if (v === '' || elements.value.includes(v)) return
  emit('update:modelValue', joindrePersonnes([...elements.value, v]))
}
const retirer = (valeur: string): void => emit('update:modelValue', joindrePersonnes(elements.value.filter((e) => e !== valeur)))
const retenir = (p: PersonneTrouvee): void => {
  retenues.value = { ...retenues.value, [p.id]: { nom: p.nom, direction: p.direction } }
}

// Une suggestion de l'annuaire choisie s'ajoute aussitôt ; un texte libre attend sa validation.
watch(ajout, (v) => {
  if (idAnnuaireSaisi(v) !== null) ajouter(v)
})
const texteEnAttente = computed(() => ajout.value.trim() !== '' && idAnnuaireSaisi(ajout.value) === null)
const surEntree = (e: KeyboardEvent): void => {
  // Entrée sur une suggestion active est déjà traitée par le champ ; sur un texte libre, elle l'ajoute au lieu de valider le formulaire.
  if (e.defaultPrevented || !texteEnAttente.value) return
  e.preventDefault()
  ajouter(ajout.value)
}
const surSortie = (e: FocusEvent): void => {
  if ((e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) return
  if (texteEnAttente.value) ajouter(ajout.value)
}
</script>

<template>
  <div
    class="choix-personnes"
    @keydown.enter="surEntree"
    @focusout="surSortie"
  >
    <ul
      v-if="elements.length > 0"
      class="elements"
    >
      <li
        v-for="e in elements"
        :key="e"
        class="element"
      >
        <NomPersonne
          v-if="idAnnuaireSaisi(e) !== null"
          :id="idAnnuaireSaisi(e) ?? ''"
          :noms="nomsAffiches"
          sans-avatar
        />
        <span v-else>{{ e }}</span>
        <button
          type="button"
          class="retirer"
          :aria-label="t('personne.retirer_un', { nom: idAnnuaireSaisi(e) === null ? e : (nomsAffiches[idAnnuaireSaisi(e) ?? '']?.nom ?? idAnnuaireSaisi(e)) })"
          @click="retirer(e)"
        />
      </li>
    </ul>
    <div class="ajout">
      <ChoixPersonne
        :id="id"
        :key="`${base}-${String(rang)}`"
        v-model="ajout"
        :noms="nomsAffiches"
        :invalide="invalide"
        :decrit="decrit"
        @retenue="retenir"
      />
      <button
        type="button"
        class="bouton-ajouter"
        :disabled="!texteEnAttente"
        @click="ajouter(ajout)"
      >
        {{ t('personne.ajouter') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.choix-personnes { display: grid; gap: 0.4rem; min-width: 0; }
@media (max-width: 56.25rem) { .choix-personnes { grid-template-columns: minmax(0, 1fr); } }
.elements { display: flex; flex-wrap: wrap; gap: 0.35rem; list-style: none; margin: 0; padding: 0; }
.element { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.2rem 0.3rem 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface-douce); }
.retirer { border: 0; background: none; color: var(--texte-secondaire); font: inherit; font-size: 1.1rem; line-height: 1; padding: 0.1rem 0.35rem; cursor: pointer; }
.retirer::before { content: '\00d7'; }
.retirer:hover { color: var(--texte); }
.retirer:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.ajout { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.4rem; align-items: start; }
.bouton-ajouter { font: inherit; padding: 0.45rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.bouton-ajouter:disabled { opacity: 0.5; cursor: default; }
.bouton-ajouter:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
</style>
