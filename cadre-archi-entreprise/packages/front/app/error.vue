<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const props = defineProps<{ error: { statusCode?: number } }>()
const { t } = useI18n()
// Page générique : jamais le message ni la trace de l'erreur ; seul le cas « introuvable » a son texte.
const introuvable = computed(() => props.error.statusCode === 404)
const retour = (): Promise<void> => clearError({ redirect: '/' })
</script>

<template>
  <!-- Page blanche, sans menu ni mise en page : rien de l'application n'est révélé à qui tombe sur une ressource inexistante. -->
  <main class="erreur">
    <h1>{{ t(introuvable ? 'navigation.ressource_introuvable' : 'navigation.erreur_generique') }}</h1>
    <p>{{ t(introuvable ? 'navigation.ressource_introuvable_texte' : 'navigation.erreur_generique_texte') }}</p>
    <button
      type="button"
      @click="retour"
    >
      {{ t('navigation.retour_accueil') }}
    </button>
  </main>
</template>

<style scoped>
.erreur {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  background: white;
  color: black;
  font-family: system-ui, sans-serif;
  text-align: center;
}
.erreur h1 { font-size: 1.25rem; margin: 0; }
.erreur p { margin: 0; }
</style>
