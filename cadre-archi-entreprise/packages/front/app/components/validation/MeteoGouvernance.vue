<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SyntheseGouvernance } from '~/utils/gouvernance'

/**
 * Météo de la gouvernance : pictogramme et couleur du statut (jamais de couleur en dur), prochaine échéance en clair et
 * raison de l'état. Le texte porte toujours l'information, la couleur ne fait que l'appuyer.
 */
const props = defineProps<{ synthese: SyntheseGouvernance }>()
const { t, d } = useI18n()
const echeance = computed(() => {
  const p = props.synthese.prochaine
  if (p === null) return t('gouvernance.echeance.aucune')
  const date = d(new Date(`${p.date}T00:00:00`), 'court')
  const delai = p.jours < 0 ? t('gouvernance.echeance.depassee', { n: -p.jours }) : p.jours === 0 ? t('gouvernance.echeance.aujourdhui') : t('gouvernance.echeance.dans', { n: p.jours })
  return t('gouvernance.echeance.prochaine', { porte: p.porte.toUpperCase(), date, delai })
})
</script>

<template>
  <div
    class="meteo"
    :class="`meteo--${synthese.meteo}`"
    role="status"
  >
    <svg
      class="icone"
      viewBox="0 0 32 32"
      width="32"
      height="32"
      aria-hidden="true"
    >
      <g
        v-if="synthese.meteo === 'soleil'"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      >
        <circle
          cx="16"
          cy="16"
          r="5"
        />
        <path d="M16 4v3M16 25v3M4 16h3M25 16h3M7.5 7.5l2.1 2.1M22.4 22.4l2.1 2.1M7.5 24.5l2.1-2.1M22.4 9.6l2.1-2.1" />
      </g>
      <g
        v-else-if="synthese.meteo === 'nuage'"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
      >
        <path d="M9 23a5 5 0 0 1-.6-9.96A7 7 0 0 1 22 12a5.5 5.5 0 0 1 1 10.9z" />
      </g>
      <g
        v-else-if="synthese.meteo === 'orage'"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
        stroke-linecap="round"
      >
        <path d="M9 19a5 5 0 0 1-.6-9.96A7 7 0 0 1 22 8a5.5 5.5 0 0 1 1 10.9" />
        <path d="M17 15l-4 6h5l-3 6" />
      </g>
      <g
        v-else
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      >
        <circle
          cx="16"
          cy="16"
          r="9"
          stroke-dasharray="3 3"
        />
      </g>
    </svg>
    <div class="texte">
      <strong>{{ t(`gouvernance.meteo.${synthese.meteo}`) }}</strong>
      <span>{{ echeance }}</span>
      <span class="raison">{{ t(`gouvernance.raison.${synthese.raison}`) }}</span>
    </div>
  </div>
</template>

<style scoped>
.meteo { --meteo: var(--statut-brouillon); display: flex; align-items: center; gap: 0.85rem; padding: 0.75rem 1rem; border: 1px solid color-mix(in srgb, var(--meteo) 45%, var(--bordure)); border-left: 4px solid var(--meteo); border-radius: var(--rayon); background: color-mix(in srgb, var(--meteo) 9%, var(--surface)); }
.meteo--soleil { --meteo: var(--statut-conforme); }
.meteo--nuage { --meteo: var(--statut-attente); }
.meteo--orage { --meteo: var(--statut-ecart); }
.icone { flex: none; color: color-mix(in srgb, var(--meteo) 75%, var(--texte)); }
.texte { display: grid; gap: 0.1rem; }
@media (max-width: 56.25rem) { .texte { grid-template-columns: minmax(0, 1fr); } }
.texte strong { font-size: 1rem; }
.raison { font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
