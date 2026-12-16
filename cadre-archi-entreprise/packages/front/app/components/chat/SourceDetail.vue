<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SourceMasseApi } from '~/utils/chat'
import { libelleChampSaisie, type FormateurSaisie } from '~/utils/saisie'
import { associationsDeSource, colonneNonUtilisee, texteColonneRefusee } from '~/utils/source-tableau'

/**
 * Détail replié d'une masse venue d'un tableau (UX-E13-L5) : d'où vient le tableau, colonnes utilisées, colonnes non utilisées avec leur raison.
 * Les en-têtes sont des données de l'utilisateur, affichés échappés ; aucune cellule n'est jamais montrée ici. Les nombres sont servis.
 */
const props = defineProps<{ source: SourceMasseApi }>()
const { t, te, n, d } = useI18n()
const { libelle } = useParametrage()
const traducteur = { t: (c: string, p?: Record<string, unknown>) => t(c, p ?? {}), te }
const f = computed<FormateurSaisie>(() => ({ t: (c, p) => t(c, p ?? {}), te, n, d, portefeuille: libelle }))
const associations = computed(() => associationsDeSource(props.source, { ...traducteur, champ: (c) => libelleChampSaisie(c, f.value) }))
const nonUtilisees = computed(() => props.source.colonnes.filter(colonneNonUtilisee).map((c) => ({ rang: c.rang, texte: texteColonneRefusee(c, traducteur) })))
</script>

<template>
  <div class="source-detail">
    <p v-if="source.nom !== null && source.feuille !== null">
      {{ t('chat.masse.source.feuille', { feuille: source.feuille, nom: source.nom }) }}
    </p>
    <p>{{ t('chat.masse.source.colonnes_utilisees', { n: n(source.comptes.colonnesUtilisees, 'entier') }, source.comptes.colonnesUtilisees) }}</p>
    <ul
      v-if="associations.length > 0"
      class="associations"
      :aria-label="t('chat.masse.source.associations_nom')"
    >
      <li
        v-for="a in associations"
        :key="a"
      >
        {{ a }}
      </li>
    </ul>
    <p v-if="source.comptes.ignorees > 0">
      {{ t('chat.masse.source.ignorees_detail', { n: n(source.comptes.ignorees, 'entier') }, source.comptes.ignorees) }}
    </p>
    <p v-if="source.comptes.colonnesIncertainesIgnorees > 0">
      {{ t('chat.masse.source.colonnes_incertaines_ignorees', { n: n(source.comptes.colonnesIncertainesIgnorees, 'entier') }, source.comptes.colonnesIncertainesIgnorees) }}
    </p>
    <p v-if="nonUtilisees.length > 0">
      {{ t('chat.masse.source.non_envoyees', { n: n(nonUtilisees.length, 'entier') }, nonUtilisees.length) }}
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
@media (max-width: 56.25rem) { .source-detail { grid-template-columns: minmax(0, 1fr); } }
p { margin: 0; }
ul { margin: 0; padding-left: 1.1rem; color: var(--texte-secondaire); overflow-wrap: anywhere; }
.associations { color: var(--texte); }
.source-detail { min-width: 0; overflow-wrap: anywhere; }
</style>
