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
    <div class="carte">
      <p class="code">
        {{ props.error.statusCode ?? '' }}
      </p>
      <h1>{{ t(introuvable ? 'navigation.ressource_introuvable' : 'navigation.erreur_generique') }}</h1>
      <p>{{ t(introuvable ? 'navigation.ressource_introuvable_texte' : 'navigation.erreur_generique_texte') }}</p>
      <button
        type="button"
        class="bouton principal"
        @click="retour"
      >
        {{ t('navigation.retour_accueil') }}
      </button>
    </div>
  </main>
</template>

<style scoped>
.erreur {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: var(--fond);
  color: var(--texte);
  font-family: var(--police);
  text-align: center;
}
.carte {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  max-width: 28rem;
  padding: 2.5rem 2rem;
  background: var(--surface);
  border: 1px solid var(--bordure);
  border-radius: var(--rayon);
  box-shadow: var(--ombre-panneau);
}
.code { margin: 0; font-size: 3.5rem; font-weight: 700; line-height: 1; color: var(--couleur-accent); }
h1 { margin: 0; font-size: 1.25rem; }
p { margin: 0; color: var(--texte-secondaire); }
.bouton { margin-top: 0.5rem; }
</style>
