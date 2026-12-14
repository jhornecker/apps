<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EditeurSchema from '~/components/schemas/EditeurSchema.vue'
import type { FaceAEnregistrer } from '~/composables/useEditeurSchema'
import type { useSchemaApplication } from '~/composables/useSchemaApplication'
import type { Niveau } from '~/utils/schemas'

/**
 * Le même éditeur que celui de l'initiative (`EditeurSchema` : positions, technologies, mode, mise en page, import), ouvert sur le schéma d'une application
 * (UX-E22). Pas de face « Cible ». L'enregistrement est SIMULÉ dans la maquette (`useSchemaApplication` : mémoire de session, pas de serveur).
 */
const props = defineProps<{ id: string; nom: string; niveau: Niveau; schema: ReturnType<typeof useSchemaApplication> }>()
const emit = defineEmits<{ fermer: []; niveau: [n: Niveau] }>()
const { t } = useI18n()
const vue = computed(() => props.schema.vue(props.niveau))
const disponibles = computed(() => ({ c1: props.schema.vue('c1') !== null, c2: props.schema.vue('c2') !== null }))
const enregistrer = (faces: FaceAEnregistrer[]): void => {
  props.schema.enregistrer(props.niveau, faces)
  emit('fermer')
}
</script>

<template>
  <div
    v-if="vue"
    class="plein"
    role="dialog"
    aria-modal="true"
    :aria-label="t('schemas.editeur.titre')"
    @keydown.esc="emit('fermer')"
  >
    <EditeurSchema
      :key="niveau"
      :vue="vue"
      :niveau="niveau"
      :occupe="false"
      erreur=""
      :meta="schema.version(niveau)"
      :objet="id"
      :titre-objet="nom"
      :niveaux-dispo="disponibles"
      :port="schema.port"
      sans-cible
      @niveau="emit('niveau', $event)"
      @enregistrer="enregistrer"
      @recharger="emit('fermer')"
      @fermer="emit('fermer')"
    />
  </div>
</template>

<style scoped>
.plein { position: fixed; inset: 1rem; z-index: 40; overflow: auto; padding: 1rem; border-radius: var(--rayon); background: var(--fond); box-shadow: 0 0 0 100vmax color-mix(in srgb, var(--texte) 40%, transparent); }
</style>
