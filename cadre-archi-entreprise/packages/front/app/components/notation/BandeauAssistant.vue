<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import { useSourcesAssistant } from '~/composables/useSourcesAssistant'
import type { Geste, PropositionsNotationApi, ResultatDemandeNotationApi } from '~/utils/notation'

/**
 * Bandeau de l'assistant dans l'onglet Notation (UX-E10-F12, maquette 06) : nombre de propositions en attente et leurs sources,
 * « Demander à l'assistant » (à la demande seulement) et « Tout retenir (n) ». Mode dégradé : le geste est désactivé avec sa raison.
 */
const props = defineProps<{ application: string; propositions: PropositionsNotationApi | null; demander: Geste; retenir: Geste; /** Sans proposition en attente : seul le bouton « Demander à l'assistant », sans encadré (maquette v2). */ discret?: boolean }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const { liste } = useSourcesAssistant()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const message = ref('')
const enAttente = computed(() => props.propositions?.enAttente ?? 0)
const sousTitre = computed(() => (props.propositions === null
  ? t('assistant.bandeau.texte')
  : t('assistant.bandeau.depuis', { sources: liste(props.propositions.sources), le: date(props.propositions.demandeeLe) })))
const dire = (r: ResultatDemandeNotationApi): string => {
  if (r.degrade) return t('assistant.resultat.degrade')
  const premier = r.resultats[0]
  if (premier === undefined) return ''
  if (premier.statut !== 'propose') return t(`assistant.resultat.${premier.statut}`)
  const propose = t('assistant.resultat.propose', premier.propositions)
  return premier.ecartees > 0 ? t('assistant.symbole.suite', { debut: propose, suite: t('assistant.resultat.ecartees', premier.ecartees) }) : propose
}
const lancer = async (): Promise<void> => {
  message.value = ''
  const recu = ref<ResultatDemandeNotationApi | null>(null)
  if (await executer(async () => { recu.value = await api.demanderPropositionsNotation({ applications: [props.application] }) })) {
    if (recu.value !== null) message.value = dire(recu.value)
    emit('change')
  }
}
const toutRetenir = async (): Promise<void> => {
  message.value = ''
  if (await executer(() => api.retenirPropositionsNotation({ id: props.application }))) emit('change')
}
</script>

<template>
  <section
    class="assistant"
    :class="{ discret }"
  >
    <template v-if="!discret">
      <span class="titre">{{ t('assistant.bandeau.titre', enAttente) }}</span>
      <small>{{ sousTitre }}</small>
    </template>
    <span class="espace" />
    <BoutonGeste
      :geste="demander"
      :libelle="t(propositions === null ? 'assistant.bandeau.demander' : 'assistant.bandeau.redemander')"
      :occupe="envoi"
      @clic="lancer"
    />
    <BoutonGeste
      v-if="enAttente > 0"
      :geste="retenir"
      :libelle="t('assistant.bandeau.tout_retenir', { n: enAttente })"
      principal
      :occupe="envoi"
      @clic="toutRetenir"
    />
    <p
      v-if="message"
      class="message"
      role="status"
    >
      {{ message }}
    </p>
    <MessageErreur :message="erreur" />
  </section>
</template>

<style scoped>
.assistant { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7rem; padding: 0.8rem 1.1rem; background: var(--provenance-assistant-fond); border: 1px solid color-mix(in srgb, var(--provenance-assistant-texte) 25%, var(--surface)); border-radius: var(--rayon); }
.assistant.discret { padding: 0; background: none; border: 0; justify-content: flex-end; }
.titre { font-weight: 700; }
small { color: var(--texte-secondaire); font-size: 0.85rem; }
.espace { flex: 1; }
.message { flex-basis: 100%; margin: 0; font-size: 0.85rem; }
</style>
