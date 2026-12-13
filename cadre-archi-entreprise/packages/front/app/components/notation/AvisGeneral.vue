<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Avis général d'un onglet d'adéquation (UX-E19) : obligatoire pour enregistrer, daté et signé, il remplace le précédent à chaque mise à jour.
 * SIMULÉ en maquette : l'obligation est tenue par l'écran, le serveur ne la porte pas encore.
 */
defineProps<{ modifiable: boolean; aide: string }>()
const avis = defineModel<string>({ required: true })
const { t } = useI18n()
const id = `avis-${useId()}`
</script>

<template>
  <Carte>
    <div class="entete">
      <label
        :for="id"
        class="titre"
      >{{ t('adequation.avis.titre') }} <span
        class="etoile"
        aria-hidden="true"
      >*</span></label>
      <span class="discret">{{ t('adequation.avis.obligatoire') }}</span>
    </div>
    <textarea
      :id="id"
      v-model="avis"
      :readonly="!modifiable"
      required
      maxlength="2000"
      :aria-label="t('adequation.avis.etiquette')"
    />
    <p class="discret">
      {{ aide }}
    </p>
  </Carte>
</template>

<style scoped>
.entete { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; margin-bottom: 0.5rem; }
.titre { font-weight: 700; font-size: 1rem; }
.etoile { color: var(--texte-ecart); }
textarea { width: 100%; box-sizing: border-box; font: inherit; min-height: 4.5rem; resize: vertical; padding: 0.55rem 0.7rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
textarea:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.discret { margin: 0.4rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
.entete .discret { margin: 0; }
</style>
