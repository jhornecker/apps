<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ChampCritere from '~/components/notation/ChampCritere.vue'
import LigneChamp from '~/components/notation/LigneChamp.vue'
import PropositionAssistant from '~/components/notation/PropositionAssistant.vue'
import TechnologiesUtilisees from '~/components/notation/TechnologiesUtilisees.vue'
import type { BrouillonAdequation } from '~/composables/useAdequationBrouillon'
import type { AdequationTechniqueApi } from '~/api/adequation.types'
import { CRITERES_SANTE, propositionDe, type OngletNotationApi } from '~/utils/notation'

/** Bloc « Santé technique » de l'onglet Notation : fin de support (technologies), dette, stabilité, architecture, note proposée. */
defineProps<{
  lu: OngletNotationApi
  /** Lecture ou aperçu de l'onglet (serveur) : aperçu de la note, fin de support. */
  vue: AdequationTechniqueApi
  modifiable: boolean
  /** Propositions de l'assistant par critère (SIMULÉES, UX-E32). */
  simulee?: Readonly<Record<string, { valeur: string; source: string; extrait: string }>> | null
}>()
/** Le brouillon de l'onglet (`useNotationBrouillon`), modifié sur place. */
const brouillon = defineModel<BrouillonAdequation>('brouillon', { required: true })
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
</script>

<template>
  <Carte :titre="t('adequation.sante.titre')">
    <template #action>
      <span class="entete">
        <small>{{ t('adequation.sante.sous') }}</small>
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
        :apercu="vue.apercu"
        :fin-de-support="vue.finDeSupport"
        :geste="lu.gestes.technologies"
        @change="emit('change')"
      />
    </LigneChamp>
    <ChampCritere
      v-for="c in CRITERES_SANTE"
      :key="c"
      :model-value="brouillon.criteres[c] ?? ''"
      :critere="c"
      :trace="lu.notation.criteres[c]"
      :modifiable="modifiable"
      :noms="lu.noms"
      :propose="simulee?.[c] ?? null"
      @update:model-value="brouillon.criteres[c] = $event"
    >
      <PropositionAssistant
        :application="lu.application.id"
        :proposition="propositionDe(lu, c)"
        :geste="lu.gestes.propositions"
        @change="emit('change')"
      />
    </ChampCritere>
    <LigneChamp
      :libelle="t('adequation.sante.architecture')"
      :aide="t('adequation.sante.architecture_aide')"
    >
      <span class="calcule">
        <Pill
          :libelle="t('adequation.architecture.calculee')"
          couleur="brouillon"
        />
        {{ vue.conformite.note === null ? t('adequation.architecture.non_renseigne') : t('adequation.sante.calcule_globale', { note: vue.conformite.note }) }}
      </span>
    </LigneChamp>
  </Carte>
</template>

<style scoped>
.calcule { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.55rem 0.8rem; border-radius: var(--rayon-petit); background: var(--surface-douce); font-weight: 600; }
.entete { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: baseline; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
