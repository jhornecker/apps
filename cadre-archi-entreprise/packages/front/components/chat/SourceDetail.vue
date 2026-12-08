<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SourceMasseApi } from '~/utils/chat'
import { colonneNonUtilisee, texteColonneRefusee } from '~/utils/source-tableau'

/**
 * Détail replié d'une masse venue d'un tableau (UX-E13-L5) : d'où vient le tableau, colonnes utilisées, colonnes non utilisées avec leur raison.
 * Les en-têtes sont des données de l'utilisateur, affichés échappés ; aucune cellule n'est jamais montrée ici. Les nombres sont servis.
 */
const props = defineProps<{ source: SourceMasseApi }>()
const { t, te, n } = useI18n()
const traducteur = { t: (c: string, p?: Record<string, unknown>) => t(c, p ?? {}), te }
const nonUtilisees = computed(() => props.source.colonnes.filter(colonneNonUtilisee).map((c) => ({ rang: c.rang, texte: texteColonneRefusee(c, traducteur) })))
</script>

<template>
  <div class="source-detail">
    <p v-if="source.nom !== null && source.feuille !== null">
      {{ t('chat.masse.source.feuille', { feuille: source.feuille, nom: source.nom }) }}
    </p>
    <p>{{ t('chat.masse.source.colonnes_utilisees', { n: n(source.comptes.colonnesUtilisees, 'entier') }, source.comptes.colonnesUtilisees) }}</p>
    <p v-if="source.comptes.colonnesIncertainesIgnorees > 0">
      {{ t('chat.masse.source.colonnes_incertaines_ignorees', { n: n(source.comptes.colonnesIncertainesIgnorees, 'entier') }, source.comptes.colonnesIncertainesIgnorees) }}
    </p>
    <ul v-if="nonUtilisees.length > 0">
      <li
        v-for="c in nonUtilisees"
        :key="c.rang"
      >
        {{ c.texte }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.source-detail { display: grid; gap: 0.3rem; font-size: 0.85rem; margin-bottom: 0.5rem; }
p { margin: 0; }
ul { margin: 0; padding-left: 1.1rem; color: var(--texte-secondaire); }
</style>
