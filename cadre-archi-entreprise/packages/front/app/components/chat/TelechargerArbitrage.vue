<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * « Télécharger le fichier à modifier (n lignes) » (UX-E13-L5, F09) : un lien `download` vers `GET chat/conversations/:id/propositions/:p/arbitrage.xlsx`,
 * par le BFF (cookie de session, aucun jeton dans la page). Le geste (`gestes.telecharger`) et le nombre de lignes sont servis : le front ne déduit rien (`lignes` = `comptes.lignesFichier` : les lignes à arbitrer et celles sans objet).
 * Le fichier ne contient jamais ce que l'utilisateur ne voit pas ; il reste après le « oui » (le serveur le dit par le geste).
 */
const props = defineProps<{ conversation: string; proposition: string; lignes: number }>()
const { t, n } = useI18n()
const chemin = `/api/chat/conversations/${encodeURIComponent(props.conversation)}/propositions/${encodeURIComponent(props.proposition)}/arbitrage.xlsx`
</script>

<template>
  <a
    class="telecharger"
    :href="chemin"
    download
  >
    <svg
      class="icone"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
    {{ t('chat.masse.source.telecharger', { n: n(lignes, 'entier') }, lignes) }}
  </a>
</template>

<style scoped>
.telecharger { display: inline-flex; align-items: center; gap: 0.4rem; justify-self: start; font: inherit; font-size: 0.875rem; font-weight: 600; padding: 0.45rem 0.9rem; border-radius: var(--rayon-petit); border: 1px solid var(--couleur-accent); background: var(--surface); color: var(--couleur-accent); text-decoration: none; }
.telecharger:hover { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.telecharger:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.icone { flex: none; }
</style>
