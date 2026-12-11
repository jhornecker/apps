<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { RoleUtilisateur } from '~/utils/utilisateurs'

/** Filtres par rôle : les compteurs sont servis, le choix (un seul, « Toutes » par défaut) reste dans l'écran. */
defineProps<{ total: number; filtres: readonly { role: RoleUtilisateur; nombre: number }[]; choisi: RoleUtilisateur | null }>()
const emit = defineEmits<{ choisir: [role: RoleUtilisateur | null] }>()
const { t } = useI18n()
</script>

<template>
  <div
    class="chips"
    role="group"
    :aria-label="t('utilisateurs.personnes.filtres_roles')"
  >
    <button
      type="button"
      class="chip tous"
      :class="{ actif: choisi === null }"
      :aria-pressed="choisi === null"
      @click="emit('choisir', null)"
    >
      {{ t('utilisateurs.personnes.toutes') }} <b>{{ total }}</b>
    </button>
    <button
      v-for="f in filtres"
      :key="f.role"
      type="button"
      class="chip"
      :class="[`r-${f.role}`, { actif: choisi === f.role }]"
      :aria-pressed="choisi === f.role"
      @click="emit('choisir', choisi === f.role ? null : f.role)"
    >
      <span class="pt" />{{ t(`socle.role.${f.role}`) }} <b>{{ f.nombre }}</b>
    </button>
  </div>
</template>

<style scoped>
.chips { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 1rem; }
.chip { display: inline-flex; gap: 0.4rem; align-items: center; padding: 0.2rem 0.7rem; border: 1px solid var(--bordure); border-radius: 999px; font: inherit; font-size: 0.875rem; color: var(--texte-secondaire); background: var(--surface); cursor: pointer; }
.chip b { color: var(--texte); font-variant-numeric: tabular-nums; }
.chip.actif, .chip.tous.actif { background: var(--surface-douce); border-color: var(--couleur-accent); color: var(--couleur-accent); font-weight: 600; }
.chip.actif b { color: var(--couleur-accent); }
.pt { width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--pill-couleur); }
.r-architecte { --pill-couleur: var(--couleur-accent); }
.r-decideur { --pill-couleur: var(--statut-nuance); }
.r-responsable_production { --pill-couleur: var(--origine-1); }
.r-porteur { --pill-couleur: var(--origine-6); }
.r-lecteur { --pill-couleur: var(--statut-brouillon); }
.chip:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
