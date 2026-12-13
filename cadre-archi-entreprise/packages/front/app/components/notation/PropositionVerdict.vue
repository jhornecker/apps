<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { VerdictProposeLuApi } from '~/api/adequation.types'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { Geste } from '~/utils/notation'

/**
 * Verdict proposé par l'assistant sous la règle concernée (UX-E19, écart 15) : « Assistant propose {niveau} : {explication}, Retenir · Écarter ».
 * Le niveau est celui que prendrait le verdict retenu, rendu par le serveur. Une proposition « à confirmer » n'a pas de niveau : la règle reste non notée,
 * seul « Écarter » est offert. Retenir ou écarter part aussitôt, puis la fiche se relit.
 */
const props = defineProps<{ application: string; proposition: VerdictProposeLuApi; geste: Geste }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const preuve = computed(() => {
  const p = props.proposition.preuve
  return p === null ? [] : [[p.source, p.repere, p.extrait].filter((x): x is string => typeof x === 'string' && x !== '').join(' · ')]
})
const retenir = async (): Promise<void> => {
  if (await executer(() => api.retenirVerdictsProposesApplication({ id: props.application, regles: [props.proposition.regle] }))) emit('change')
}
const ecarter = async (): Promise<void> => {
  if (await executer(() => api.ecarterVerdictProposeApplication({ id: props.application, regle: props.proposition.regle }))) emit('change')
}
</script>

<template>
  <div class="propose">
    <span class="prov">{{ t('assistant.pastille') }}</span>
    <span v-if="proposition.niveau === null">{{ t('adequation.proposition_verdict.a_confirmer', { question: proposition.question ?? '' }) }}</span>
    <span v-else-if="proposition.explication">{{ t('adequation.proposition_verdict.propose', { niveau: t(`adequation.niveau.${proposition.niveau}`).toLowerCase(), explication: proposition.explication }) }}</span>
    <span v-else>{{ t('adequation.proposition_verdict.propose_sans_texte', { niveau: t(`adequation.niveau.${proposition.niveau}`).toLowerCase() }) }}</span>
    <Infobulle
      v-if="preuve.length > 0"
      :titre="t('adequation.proposition_verdict.preuve_titre')"
      :liste="preuve"
    >
      <span class="preuve">{{ t('adequation.proposition_verdict.preuve') }}</span>
    </Infobulle>
    <span class="espace" />
    <BoutonGeste
      v-if="proposition.niveau !== null"
      :geste="geste"
      :libelle="t('adequation.proposition_verdict.retenir')"
      :aria-label="t('adequation.proposition_verdict.retenir_aria', { regle: proposition.regle })"
      principal
      petit
      :occupe="envoi"
      @clic="retenir"
    />
    <BoutonGeste
      :geste="geste"
      :libelle="t('adequation.proposition_verdict.ecarter')"
      :aria-label="t('adequation.proposition_verdict.ecarter_aria', { regle: proposition.regle })"
      petit
      :occupe="envoi"
      @clic="ecarter"
    />
    <MessageErreur :message="erreur" />
  </div>
</template>

<style scoped>
.propose { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin: 0.1rem 0 0.3rem; padding: 0.35rem 0.6rem; font-size: 0.82rem; background: color-mix(in srgb, var(--provenance-assistant-fond) 45%, var(--surface)); border: 1px solid color-mix(in srgb, var(--provenance-assistant-texte) 18%, var(--surface)); border-radius: var(--rayon-petit); }
.prov { flex: none; padding: 0.05rem 0.45rem; font-size: 0.72rem; font-weight: 600; color: var(--provenance-assistant-texte); background: var(--provenance-assistant-fond); border-radius: 999px; }
.preuve { color: var(--couleur-accent); font-size: 0.8rem; border-bottom: 1px dotted var(--couleur-accent); cursor: help; }
.espace { flex: 1; }
</style>
