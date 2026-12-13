<script setup lang="ts">
/**
 * Message d'erreur d'un envoi ou d'une saisie, annoncé aux lecteurs d'écran (`role="alert"`) ; rien tant que le message est vide.
 * Un seul composant pour tous les écrans : la couleur vient du socle, la mise en page (marges, taille) de l'écran qui l'emploie
 * (règle `.erreur` de son propre style, qui l'emporte sur celle du socle).
 */
withDefaults(defineProps<{ message: string | null | undefined; balise?: 'p' | 'span'; classe?: string }>(), { balise: 'p', classe: undefined })
</script>

<template>
  <span
    v-if="message && balise === 'span'"
    class="erreur"
    :class="classe"
    role="alert"
  >{{ message }}</span>
  <p
    v-else-if="message"
    class="erreur"
    :class="classe"
    role="alert"
  >
    {{ message }}
  </p>
</template>

<style scoped>
:where(.erreur) { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
