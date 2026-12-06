<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Infobulle from '~/components/socle/Infobulle.vue'
import type { EtapeCampagne } from '~/utils/grille-campagne'

/**
 * Étapes de la campagne (UX-E04-F17), communes à Arbitrer, Planifier et Clôturer : « 1 · Arbitrer », « 2 · Planifier » (la Roadmap ne s'ouvre que par là, Q4),
 * « 3 · Clôturer », affichée désactivée jusqu'au lot L11 (F19) ; dans l'annuelle, « en fin d'exercice » tant qu'une période est ouverte (le serveur le dit). La barre n'ouvre rien : elle annonce le choix, la page change `?vue=`.
 */
const props = withDefaults(defineProps<{ etape: EtapeCampagne; annuelle: boolean; clotureEnFinExercice?: boolean }>(), { clotureEnFinExercice: false })
const emit = defineEmits<{ choisir: [etape: EtapeCampagne] }>()
const { t } = useI18n()
const etapes = computed(() => [
  { cle: 'arbitrer' as const, aide: t(props.annuelle ? 'budget.arbitrer.etapes.arbitrer_annuelle' : 'budget.arbitrer.etapes.arbitrer_aide'), active: true },
  { cle: 'planifier' as const, aide: t('budget.arbitrer.etapes.planifier_aide'), active: true },
  { cle: 'cloturer' as const, aide: t(props.clotureEnFinExercice ? 'budget.arbitrer.etapes.cloturer_fin_exercice' : 'budget.arbitrer.etapes.cloturer_aide'), active: false },
])
</script>

<template>
  <nav
    class="etapes"
    :aria-label="t('budget.arbitrer.etapes.etiquette')"
    data-testid="etapes-campagne"
  >
    <template
      v-for="e in etapes"
      :key="e.cle"
    >
      <button
        v-if="e.active"
        type="button"
        :aria-current="e.cle === etape ? 'step' : undefined"
        :data-testid="`etape-${e.cle}`"
        @click="e.cle !== etape && emit('choisir', e.cle)"
      >
        <b>{{ t(`budget.arbitrer.etapes.${e.cle}`) }}</b>
        <span>{{ e.aide }}</span>
      </button>
      <Infobulle
        v-else
        :titre="t('budget.arbitrer.etapes.a_venir')"
        :focalisable="false"
      >
        <button
          type="button"
          class="attente"
          aria-disabled="true"
          :data-testid="`etape-${e.cle}`"
        >
          <b>{{ t(`budget.arbitrer.etapes.${e.cle}`) }}</b>
          <span>{{ e.aide }}</span>
        </button>
      </Infobulle>
    </template>
  </nav>
</template>

<style scoped>
.etapes { display: flex; gap: 0.3rem; border-bottom: 1px solid var(--bordure); overflow-x: auto; }
button { display: grid; gap: 0.05rem; justify-items: start; padding: 0.45rem 0.9rem 0.5rem; font: inherit; background: none; border: 0; border-bottom: 3px solid transparent; margin-bottom: -1px; color: var(--texte-secondaire); white-space: nowrap; cursor: pointer; text-align: left; }
button b { font-size: 0.95rem; color: var(--texte); }
button span { font-size: 0.75rem; }
button:hover:not(.attente) { background: var(--surface-douce); border-radius: var(--rayon-petit) var(--rayon-petit) 0 0; }
button[aria-current='step'] { border-bottom-color: var(--couleur-accent); }
button[aria-current='step'] b { color: var(--couleur-accent); }
.attente { cursor: not-allowed; }
.attente b { color: var(--texte-secondaire); }
/* Téléphone : les trois étapes tiennent sur la largeur, leur aide est masquée, le libellé reste. */
@media (max-width: 40rem) { button { padding: 0.45rem 0.6rem 0.5rem; } button span { display: none; } }
</style>
