<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CibleSuppression } from '~/utils/capacites'
import DialogueSuppression from './DialogueSuppression.vue'

/**
 * Geste « Supprimer » d'une capacité : un bouton compact et son dialogue de confirmation. À n'afficher que pour l'architecte
 * (le serveur contrôle de toute façon le rôle). `supprimee` : la capacité n'existe plus, l'écran recharge ou quitte la fiche.
 */
const props = defineProps<{ cible: CibleSuppression; /** Petite croix discrète dans le coin d'une case (la carte), au lieu du bouton titré. */ croix?: boolean }>()
const emit = defineEmits<{ supprimee: [] }>()
const { t } = useI18n()
const ouvert = ref(false)
const fait = (): void => {
  ouvert.value = false
  emit('supprimee')
}
</script>

<template>
  <span class="geste">
    <button
      type="button"
      :class="props.croix ? 'croix' : 'supprimer'"
      :aria-label="t('capacites.supprimer.libelle_de', { titre: props.cible.titre })"
      :title="t('capacites.supprimer.libelle_de', { titre: props.cible.titre })"
      @click="ouvert = true"
    >
      <svg
        v-if="props.croix"
        viewBox="0 0 12 12"
        width="10"
        height="10"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M2 2l8 8M10 2l-8 8" />
      </svg>
      <template v-else>
        {{ t('capacites.supprimer.bouton') }}
      </template>
    </button>
    <DialogueSuppression
      v-if="ouvert"
      :cible="cible"
      @supprimee="fait"
      @ferme="ouvert = false"
    />
  </span>
</template>

<style scoped>
.geste { display: inline-flex; }
.supprimer {
  font: inherit; font-size: 0.8125rem; padding: 0.1rem 0.6rem; border: 1px solid var(--statut-ecart); border-radius: var(--rayon-petit);
  background: var(--surface); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); cursor: pointer; white-space: nowrap;
}
.supprimer:hover { background: color-mix(in srgb, var(--statut-ecart) 14%, var(--surface)); }
.supprimer:focus-visible, .croix:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.croix {
  display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; padding: 0; border: 1px solid transparent; border-radius: 50%;
  background: transparent; color: var(--texte-secondaire); cursor: pointer; font: inherit;
}
.croix:hover { background: color-mix(in srgb, var(--statut-ecart) 14%, var(--surface)); border-color: var(--statut-ecart); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
/* Tactile : zone cliquable de 2,5 rem dont 0,5 rem de marge transparente par côté ; la croix visible garde ses 1,5 rem. */
@media (pointer: coarse) { .croix { box-sizing: border-box; width: 2.5rem; height: 2.5rem; border: 0.5rem solid transparent; background-clip: padding-box; } }
</style>
