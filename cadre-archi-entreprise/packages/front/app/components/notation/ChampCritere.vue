<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ChoixNiveau from '~/components/notation/ChoixNiveau.vue'
import LigneChamp from '~/components/notation/LigneChamp.vue'
import PastilleEtatChamp from '~/components/fiches/PastilleEtatChamp.vue'
import { useFormat } from '~/composables/useFormat'
import { etatDeProvenance } from '~/utils/etat-champ'
import { NIVEAUX_CRITERE, type CritereSaisi, type Trace } from '~/utils/notation'
import { nomAffiche, type NomsApi } from '~/utils/personnes'

/** Un critère de la notation : « — non renseigné » puis ses trois crans, la provenance de la valeur enregistrée ; le slot reçoit la proposition de l'assistant. */
const props = defineProps<{ critere: CritereSaisi; modelValue: string; trace: (Trace & { valeur: string }) | null; modifiable: boolean; noms?: NomsApi | undefined; /** Proposition de l'assistant (UX-E32, citation vérifiée par le serveur) : montrée tant que la valeur n'a pas été changée par la personne. */ propose?: { valeur: string; source: string; extrait: string } | null }>()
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
const proposeActif = computed(() => (props.propose != null && props.propose.valeur === props.modelValue ? props.propose : null))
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
      v-if="proposeActif"
      class="trace propose"
    >
      <PastilleEtatChamp etat="propose" />
      <small class="auteur">{{ t('assistant_d_abord.adequation.citation', { source: proposeActif.source, extrait: proposeActif.extrait }) }}</small>
    </span>
    <span
      v-else-if="trace"
      class="trace"
    >
      <PastilleEtatChamp
        :etat="etatDeProvenance(trace.provenance).etat"
        :origine="etatDeProvenance(trace.provenance).origine"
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
.trace { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
.propose .auteur { overflow-wrap: anywhere; min-width: 0; color: var(--provenance-assistant-texte); }
.auteur { color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
