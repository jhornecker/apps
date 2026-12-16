<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { initiales } from '~/utils/personnes'

/**
 * Une personne se montre par son avatar (initiales) à côté de son nom : un seul composant pour les tableaux et les listes. `detail` (sa direction) se lit après le nom,
 * ou dessous quand `empile` (colonne d'un tableau).
 */
defineProps<{ nom: string; detail?: string | null | undefined; empile?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <span class="auteur">
    <span
      class="avatar"
      role="img"
      :aria-label="t('socle.avatar', { auteur: nom })"
    >{{ initiales(nom) }}</span>
    <span
      class="texte"
      :class="{ empile }"
    >
      <span class="nom">{{ nom }}</span>
      <span
        v-if="detail"
        class="detail"
      >{{ empile ? '' : '· ' }}{{ detail }}</span>
    </span>
  </span>
</template>

<style scoped>
.auteur { display: inline-flex; align-items: center; gap: 0.4rem; white-space: nowrap; max-width: 100%; min-width: 0; }
.avatar {
  display: inline-grid; place-items: center; flex: none; width: 1.6rem; height: 1.6rem; border-radius: 50%;
  background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); color: var(--couleur-accent); font-size: 0.7rem; font-weight: 700;
}
.texte { display: inline-flex; align-items: baseline; gap: 0.3rem; min-width: 0; }
/* Un identifiant technique long (sans annuaire) se coupe au lieu de déborder de sa carte. */
.nom { min-width: 0; white-space: normal; overflow-wrap: anywhere; }
.texte.empile { display: grid; gap: 0; }
@media (max-width: 56.25rem) { .texte.empile { grid-template-columns: minmax(0, 1fr); } }
.detail { color: var(--texte-secondaire); font-size: 0.8rem; font-weight: 400; }
</style>
