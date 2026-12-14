<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ChoixNiveau from '~/components/notation/ChoixNiveau.vue'
import LigneChamp from '~/components/notation/LigneChamp.vue'
import PastilleProvenance from '~/components/notation/PastilleProvenance.vue'
import { useFormat } from '~/composables/useFormat'
import { NIVEAUX_CRITERE, type CritereSaisi, type Trace } from '~/utils/notation'
import { nomAffiche, type NomsApi } from '~/utils/personnes'

/** Un critère de la notation : « — non renseigné » puis ses trois crans, la provenance de la valeur enregistrée ; le slot reçoit la proposition de l'assistant. */
const props = defineProps<{ critere: CritereSaisi; modelValue: string; trace: (Trace & { valeur: string }) | null; modifiable: boolean; noms?: NomsApi | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [valeur: string] }>()
const { t, te } = useI18n()
const { date } = useFormat()
const options = computed(() => [
  { valeur: '', titre: t('notation.tiret'), aide: t('notation.non_renseigne') },
  ...NIVEAUX_CRITERE[props.critere].map((n) => {
    const aide = `notation.aide_niveau.${props.critere}.${n}`
    return { valeur: n, titre: t(`notation.niveau.${props.critere}.${n}`), ...(te(aide) ? { aide: t(aide) } : {}) }
  }),
])
/** La provenance ne se montre que pour la valeur enregistrée, tant que la saisie ne l'a pas changée. */
const trace = computed(() => (props.trace !== null && props.trace.valeur === props.modelValue ? props.trace : null))
</script>

<template>
  <LigneChamp
    :libelle="t(`notation.critere.${critere}`)"
    :aide="t(`notation.aide_critere.${critere}`)"
  >
    <ChoixNiveau
      :model-value="modelValue"
      :options="options"
      :etiquette="t(`notation.critere.${critere}`)"
      :modifiable="modifiable"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <span
      v-if="trace"
      class="trace"
    >
      <PastilleProvenance
        :provenance="trace.provenance"
        :par="trace.par"
        :le="trace.le"
        :noms="noms"
      />
      <small
        v-if="trace.par || trace.le"
        class="auteur"
      >{{ [trace.par ? nomAffiche(noms, trace.par) : null, trace.le ? date(trace.le) : null].filter(Boolean).join(' · ') }}</small>
    </span>
    <slot />
  </LigneChamp>
</template>

<style scoped>
.trace { display: flex; align-items: center; gap: 0.5rem; }
.auteur { color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
