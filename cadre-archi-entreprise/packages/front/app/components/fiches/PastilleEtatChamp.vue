<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleProvenance from '~/components/notation/PastilleProvenance.vue'
import type { Provenance } from '~/utils/notation'

/**
 * Les trois états d'un champ, mêmes pastilles partout (UX-E26-F03) : calculé par Cadre (non modifiable), proposé par l'assistant (à valider),
 * saisi par une personne (nom et date quand le serveur les donne). Réutilise `PastilleProvenance` de l'Adéquation pour les couleurs.
 */
export type EtatChamp = 'calcule' | 'propose' | 'saisi'
const props = defineProps<{ etat: EtatChamp; par?: string | null; le?: string | null }>()
const { t } = useI18n()
const provenance = computed<Provenance>(() => (props.etat === 'calcule' ? 'calcul' : props.etat === 'propose' ? 'assistant' : 'saisi'))
const suite = computed(() => (props.etat === 'propose' ? [t('a_completer.etat.propose_suite')] : props.etat === 'saisi' ? [props.par, props.le].filter((x): x is string => typeof x === 'string' && x !== '') : []))
</script>

<template>
  <span
    class="etat-champ"
    :data-etat="etat"
  >
    <PastilleProvenance
      :provenance="provenance"
      :par="par ?? null"
      :le="le ?? null"
    />
    <small v-if="suite.length > 0">{{ suite.join(' · ') }}</small>
  </span>
</template>

<style scoped>
.etat-champ { display: inline-flex; gap: 0.4rem; align-items: center; flex-wrap: wrap; }
small { color: var(--texte-secondaire); }
</style>
