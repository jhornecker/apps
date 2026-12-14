<script setup lang="ts">
import { computed, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import { useDecisionPorte } from '~/composables/useDecisionPorte'
import type { FicheVue } from '~/utils/fiches/types'

/** Quatre tuiles au-dessus des onglets d'une décision de porte (UX-E21, R1) : porte sur, séance, décideur, dossier. */
const props = defineProps<{ fiche: FicheVue }>()
const { t } = useI18n()
const { date: formaterDate } = useFormat()
const { idInitiative, titreInitiative, perimetreCarte, seance, decideur, porte, tranchee } = useDecisionPorte(toRef(props, 'fiche'))
const joursRestants = computed(() => (seance.value === null ? null : Math.max(0, Math.round((new Date(seance.value).getTime() - new Date().getTime()) / 86_400_000))))
const avis = computed(() => porte.value?.avis ?? null)
const score = computed(() => porte.value?.score)
</script>

<template>
  <div
    class="quatre"
    data-testid="tuiles-decision"
  >
    <div class="carte-info">
      <p class="etiquette">
        {{ t('revue.decision.porte_sur') }}
      </p>
      <p class="gras">
        <IdLink :id="idInitiative" /> {{ titreInitiative }}
      </p>
      <p
        v-if="perimetreCarte !== ''"
        class="detail"
      >
        {{ t('revue.decision.perimetre', { lots: perimetreCarte }) }}
      </p>
    </div>
    <div class="carte-info">
      <p class="etiquette">
        {{ t('revue.decision.seance') }}
      </p>
      <p class="gras">
        {{ t('revue.instance_investissement') }} {{ seance ? t('revue.decision.du', { date: formaterDate(seance) }) : '' }}
      </p>
      <p
        v-if="joursRestants !== null && !tranchee"
        class="detail"
      >
        {{ t('revue.decision.dans_jours', { n: joursRestants }) }}
      </p>
    </div>
    <div class="carte-info">
      <p class="etiquette">
        {{ t('revue.decision.decideur') }}
      </p>
      <p class="gras">
        {{ decideur }}
      </p>
      <p class="detail">
        {{ t('revue.decision.presidente') }}
      </p>
    </div>
    <div class="carte-info">
      <p class="etiquette">
        {{ t('revue.decision.dossier') }}
      </p>
      <p
        v-if="score"
        class="gras"
      >
        {{ t('revue.decision.attendus', { fournis: score.fournis, total: score.total }, score.fournis) }}
      </p>
      <p class="detail">
        {{ avis?.decision ? t('revue.decision.avis_rendu') : avis?.demande ? t('revue.decision.avis_demande') : t('revue.decision.avis_non_demande') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.quatre { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.75rem; }
.carte-info { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.carte-info p { margin: 0; }
.etiquette { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texte-secondaire); }
.gras { font-weight: 700; }
.detail { color: var(--texte-secondaire); font-size: 0.875rem; }
@media (max-width: 900px) { .quatre { grid-template-columns: 1fr; } }
</style>
