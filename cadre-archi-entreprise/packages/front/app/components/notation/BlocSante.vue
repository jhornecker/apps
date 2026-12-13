<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BlocArchitecture from '~/components/notation/BlocArchitecture.vue'
import ChampCritere from '~/components/notation/ChampCritere.vue'
import ExplicationNote from '~/components/notation/ExplicationNote.vue'
import LigneChamp from '~/components/notation/LigneChamp.vue'
import PropositionAssistant from '~/components/notation/PropositionAssistant.vue'
import TechnologiesUtilisees from '~/components/notation/TechnologiesUtilisees.vue'
import type { Brouillon } from '~/composables/useNotationBrouillon'
import { CRITERES_SANTE, propositionDe, type OngletNotationApi, type ApercuNotation } from '~/utils/notation'

/** Bloc « Santé technique » de l'onglet Notation : fin de support (technologies), dette, stabilité, architecture, note proposée. */
defineProps<{ lu: OngletNotationApi; apercu: ApercuNotation; modifiable: boolean }>()
/** Le brouillon de l'onglet (`useNotationBrouillon`), modifié sur place. */
const brouillon = defineModel<Brouillon>('brouillon', { required: true })
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
</script>

<template>
  <Carte :titre="t('notation.onglet.sante_titre')">
    <template #action>
      <span class="entete">
        <small>{{ t('notation.onglet.sante_sous') }}</small>
        <span>{{ t('notation.onglet.proposee_entete', { note: apercu.sante.proposition.note ?? t('notation.tiret') }) }}</span>
      </span>
    </template>
    <LigneChamp
      :libelle="t('notation.critere.fin_support')"
      :aide="t('notation.aide_critere.fin_support')"
    >
      <TechnologiesUtilisees
        :application="lu.application.id"
        :technologies="lu.technologies"
        :ajoutables="lu.ajoutables"
        :apercu="apercu"
        :geste="lu.gestes.technologies"
        @change="emit('change')"
      />
    </LigneChamp>
    <ChampCritere
      v-for="c in CRITERES_SANTE"
      :key="c"
      v-model="brouillon.criteres[c]"
      :critere="c"
      :trace="lu.notation.criteres[c]"
      :modifiable="modifiable"
    >
      <PropositionAssistant
        :application="lu.application.id"
        :proposition="propositionDe(lu, c)"
        :geste="lu.gestes.propositions"
        @change="emit('change')"
      />
    </ChampCritere>
    <LigneChamp
      :libelle="t('notation.critere.architecture')"
      :aide="t('notation.aide_critere.architecture')"
    >
      <BlocArchitecture
        v-model:architecte="brouillon.architecte"
        v-model:familles="brouillon.familles"
        :architecture="lu.architecture"
        :apercu="apercu"
        :modifiable="modifiable && lu.gestes.architecture.permis"
      />
      <PropositionAssistant
        :application="lu.application.id"
        :proposition="propositionDe(lu, 'architecture')"
        :geste="lu.gestes.propositions"
        @change="emit('change')"
      />
    </LigneChamp>
    <LigneChamp :libelle="t('notation.onglet.note_proposee')">
      <ExplicationNote :proposition="apercu.sante.proposition" />
    </LigneChamp>
  </Carte>
</template>

<style scoped>
.entete { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: baseline; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
