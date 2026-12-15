<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Champ de saisie sur place d'un nombre ou d'un texte : un champ quand l'utilisateur peut modifier (Entrée ou sortie du champ valide,
 * Échap annule), le texte affiché sinon. Il n'écrit rien : il annonce `valider` (valeur lue, `null` si vidé) et l'appelant porte la
 * commande et l'éventuelle erreur (`erreur`). Le serveur reste l'autorité sur la validité de la valeur.
 */
const props = withDefaults(defineProps<{
  modelValue: number | string | null
  /** Libellé accessible du champ (obligatoire : le champ n'a pas d'étiquette visible). */
  etiquette: string
  modifiable?: boolean
  type?: 'nombre' | 'texte'
  /** Texte affiché en lecture ou en gris quand le champ est vide (valeur reprise d'ailleurs, « — »). */
  repli?: string
  /** Un champ vidé envoie `null` (efface la valeur) ; sinon il revient à la valeur précédente. */
  effacable?: boolean
  /** Largeur du champ en caractères. */
  largeur?: number
  gauche?: boolean
  /** Message d'un refus de la valeur saisie : le champ est marqué invalide (`aria-invalid`) et le dit, tant que la saisie diffère de la valeur réelle (`modelValue`). */
  erreur?: string
  /** Unité affichée après la valeur, en lecture comme en saisie (« € » pour un montant saisi en euros). */
  unite?: string
}>(), { modifiable: false, type: 'nombre', repli: '', effacable: false, largeur: 6, gauche: false, erreur: '', unite: '' })
const emit = defineEmits<{ valider: [valeur: number | string | null] }>()
const { t, n } = useI18n()
const saisie = ref('')
/** Un nombre se montre avec ses séparateurs de milliers (« 7 200 »), selon la langue ; un texte tel quel. */
const montre = (v: number | string | null): string => (v === null ? '' : typeof v === 'number' ? n(v, 'saisie') : String(v))
/** Espaces de groupement (insécables compris) retirés avant lecture : « 7 200 » se lit 7200. */
const ESPACES = new RegExp('[\\s\\u00a0\\u202f]', 'g')
watch(() => props.modelValue, (v) => (saisie.value = montre(v)), { immediate: true })
/** Un refus ne vaut que pour la valeur refusée : une saisie revenue à la valeur réelle (Échap, retour à la valeur) n'est plus en erreur. */
const refus = computed(() => (props.erreur !== '' && saisie.value.trim() !== montre(props.modelValue) ? props.erreur : ''))

const valider = (): void => {
  const brut = saisie.value.trim()
  const avant = montre(props.modelValue)
  if (brut === avant) return
  if (brut === '') {
    if (props.effacable) emit('valider', null)
    else saisie.value = avant
    return
  }
  if (props.type === 'nombre') {
    const lu = Number(brut.replace(ESPACES, '').replace(',', '.'))
    if (!Number.isFinite(lu)) {
      saisie.value = avant
      return
    }
    emit('valider', lu)
  } else emit('valider', brut)
}
/** Entrer dans le champ sélectionne sa valeur : taper « 4 » dans « 1 » remplace, il ne donne pas « 41 ». */
const selectionner = (e: FocusEvent): void => (e.target as HTMLInputElement).select()
const clavier = (e: KeyboardEvent): void => {
  const champ = e.target as HTMLInputElement
  if (e.key === 'Enter') {
    e.preventDefault()
    champ.blur()
  } else if (e.key === 'Escape') {
    saisie.value = montre(props.modelValue)
    champ.blur()
  }
}
const vide = (): boolean => props.modelValue === null || props.modelValue === ''
const repliAffiche = (): string => (props.repli === '' ? t('socle.cellule.vide') : props.repli)
</script>

<template>
  <span class="champ-saisie">
    <span class="ligne">
      <input
        v-if="modifiable"
        v-model="saisie"
        class="champ"
        :class="{ gauche, repli: saisie === '' }"
        type="text"
        :inputmode="type === 'nombre' ? 'decimal' : undefined"
        :size="largeur"
        :placeholder="repliAffiche()"
        :aria-label="unite === '' ? etiquette : `${etiquette} (${unite})`"
        :aria-invalid="refus !== ''"
        @focus="selectionner"
        @blur="valider"
        @keydown="clavier"
      >
      <span
        v-else
        class="lecture"
        :class="{ repli: vide() }"
      >{{ vide() ? repliAffiche() : montre(modelValue) }}</span>
      <span
        v-if="unite !== '' && (modifiable || !vide())"
        class="unite"
        aria-hidden="true"
      >{{ unite }}</span>
    </span>
    <MessageErreur
      :message="refus"
      balise="span"
    />
  </span>
</template>

<style scoped>
.champ-saisie { display: inline-flex; flex-direction: column; align-items: flex-end; gap: 0.2rem; min-width: 0; }
.champ {
  font: inherit; text-align: right; font-variant-numeric: tabular-nums; max-width: 100%; padding: 0.25rem 0.55rem;
  border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte);
}
.champ.gauche { text-align: left; width: 100%; }
.champ:hover { border-color: var(--couleur-accent); }
.champ.repli::placeholder, .repli { color: var(--texte-secondaire); }
.lecture { font-variant-numeric: tabular-nums; }
.ligne { display: inline-flex; align-items: center; gap: 0.25rem; max-width: 100%; }
.unite { color: var(--texte-secondaire); }
.erreur { font-size: 0.8125rem; }
</style>
