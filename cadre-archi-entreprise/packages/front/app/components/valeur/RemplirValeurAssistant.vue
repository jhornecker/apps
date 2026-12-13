<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import type { Geste } from '~/utils/notation'

/**
 * Bouton « Remplir avec l'assistant » de l'onglet Valeur (UX-E13-L3, F07 ; maquette « assistant-saisie », scénarios 15 et 16). Il suit le geste
 * `apercuValeur.remplirAssistant` : le serveur dit s'il est permis et, sinon, pourquoi (assistant inactif, droit, Qualification vide) ; le front ne décide de rien.
 * Un clic **prépare** la demande dans la saisie du chat, ouvre le panneau et ne l'envoie pas : l'utilisateur relit, puis envoie.
 */
defineProps<{ geste: Geste }>()
const { t } = useI18n()
const chat = useChat()
</script>

<template>
  <div class="ass">
    <BoutonGeste
      :geste="geste"
      :libelle="t('valeur.assistant.bouton')"
      @clic="chat.preparer(t('valeur.assistant.demande'))"
    />
    <p
      v-if="!geste.permis"
      class="raison"
      aria-hidden="true"
    >
      {{ t(`notation.geste.raison.${geste.raison ?? 'role'}`) }}
    </p>
  </div>
</template>

<style scoped>
.ass { display: grid; gap: 0.25rem; justify-items: start; }
.raison { margin: 0; max-width: 26rem; font-size: 0.78rem; color: var(--texte-secondaire); }
</style>
