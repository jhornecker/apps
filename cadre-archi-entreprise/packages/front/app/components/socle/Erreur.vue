<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { ecranIndisponible } from '~/utils/indisponible'

/**
 * Erreur annoncée (role=alert), avec « Réessayer » quand l'appelant sait relancer. Aucun détail technique affiché.
 * En maquette, quand l'écran a appelé une route non simulée, le message dédié « pas encore disponible » remplace le texte de l'appelant et « Réessayer » disparaît (réessayer ne changerait rien).
 */
defineProps<{ titre?: string; texte?: string }>()
const emit = defineEmits<{ reessayer: [] }>()
const { t } = useI18n()
</script>

<template>
  <div
    class="erreur"
    role="alert"
  >
    <p class="erreur-titre">
      {{ ecranIndisponible ? t('maquette.indisponible.titre') : (titre ?? t('socle.erreur_titre')) }}
    </p>
    <p class="erreur-texte">
      {{ ecranIndisponible ? t('maquette.indisponible.texte') : (texte ?? t('socle.erreur_texte')) }}
    </p>
    <button
      v-if="!ecranIndisponible"
      type="button"
      class="erreur-bouton"
      @click="emit('reessayer')"
    >
      {{ t('socle.reessayer') }}
    </button>
  </div>
</template>

<style scoped>
.erreur {
  text-align: center;
  padding: 2rem 1rem;
  border: 1px solid color-mix(in srgb, var(--statut-ecart) 40%, var(--bordure));
  border-radius: var(--rayon);
  background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface));
}
.erreur-titre {
  margin: 0 0 0.25rem;
  font-weight: 600;
  color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte));
}
.erreur-texte {
  margin: 0 0 1rem;
  color: var(--texte-secondaire);
}
.erreur-bouton {
  font: inherit;
  padding: 0.4rem 1rem;
  border-radius: var(--rayon-petit);
  border: 1px solid var(--couleur-accent);
  background: var(--surface);
  color: var(--couleur-accent);
  cursor: pointer;
}
</style>
