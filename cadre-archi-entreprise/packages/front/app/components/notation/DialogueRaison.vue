<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Motif obligatoire (convention front-nuxt.md) : une petite fenêtre « Raison » ; Valider reste grisé tant que la raison est vide, rien n'est écrit avant Valider,
 * Annuler laisse la ligne comme avant. Le parent écrit à l'événement `valide`.
 */
const props = withDefaults(defineProps<{ titre: string; libelle?: string; depart?: string; maximum?: number }>(), { libelle: '', depart: '', maximum: 500 })
const emit = defineEmits<{ ferme: []; valide: [raison: string] }>()
const { t } = useI18n()
const texte = ref(props.depart)
const vide = computed(() => texte.value.trim() === '')
const soumettre = (): void => {
  if (!vide.value) emit('valide', texte.value.trim())
}
</script>

<template>
  <Dialogue
    :titre="titre"
    variante="popup"
    soumettre
    @ferme="emit('ferme')"
    @soumet="soumettre"
  >
    <label class="raison">
      {{ libelle || t('adequation.raison.libelle') }}
      <textarea
        v-model="texte"
        :maxlength="maximum"
        required
      />
    </label>
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('adequation.raison.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="vide"
      >
        {{ t('adequation.raison.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.raison { display: grid; gap: 0.35rem; font-weight: 600; }
.raison textarea { font: inherit; font-weight: 400; min-height: 4.5rem; resize: vertical; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
