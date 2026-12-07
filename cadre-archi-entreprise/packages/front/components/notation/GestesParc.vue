<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import DialogueImportNotation from '~/components/notation/DialogueImportNotation.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import type { NotationParcApi, ResultatDemandeNotationApi } from '~/utils/notation'

/**
 * Gestes de « Noter le parc » (UX-E10-F12, F14, maquette 06) : exporter le classeur, importer un classeur rempli (aperçu puis
 * application, dans un dialogue), demander à l'assistant pour les applications sans note. Droits et raisons viennent du serveur.
 */
defineProps<{ gestes: NotationParcApi['gestes'] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const message = ref('')
const importer = ref(false)
type Export = { nom: string; type: string; contenuBase64: string; lignes: number }
const exporter = async (): Promise<void> => {
  message.value = ''
  const recu = ref<Export | null>(null)
  if (!(await executer(async () => { recu.value = await api.ecrire<Export>('commandes/exporterNotationParc', 'POST', {}) })) || recu.value === null) return
  declencherTelechargement(recu.value.nom, recu.value.type, octetsDepuisBase64(recu.value.contenuBase64))
  message.value = t('assistant.export.fait', { nom: recu.value.nom, lignes: recu.value.lignes })
}
const demander = async (): Promise<void> => {
  message.value = ''
  const recu = ref<ResultatDemandeNotationApi | null>(null)
  if (!(await executer(async () => { recu.value = await api.ecrire<ResultatDemandeNotationApi>('commandes/demanderPropositionsNotation', 'POST', { sansNote: true }) })) || recu.value === null) return
  const r = recu.value
  message.value = r.degrade
    ? t('assistant.resultat.degrade')
    : t('assistant.resultat.parc', { n: r.resultats.length, propositions: r.resultats.reduce((s, x) => s + x.propositions, 0) }, r.resultats.length)
  emit('change')
}
</script>

<template>
  <span class="gestes">
    <BoutonGeste
      :geste="gestes.exporter"
      :libelle="t('notation.parc.exporter')"
      :occupe="envoi"
      @clic="exporter"
    />
    <BoutonGeste
      :geste="gestes.importer"
      :libelle="t('notation.parc.importer')"
      :occupe="envoi"
      @clic="importer = true"
    />
    <BoutonGeste
      :geste="gestes.assistant"
      :libelle="t('notation.parc.assistant')"
      :occupe="envoi"
      @clic="demander"
    />
    <span
      v-if="message"
      class="message"
      role="status"
    >{{ message }}</span>
    <MessageErreur :message="erreur" />
    <DialogueImportNotation
      v-if="importer"
      @ferme="importer = false"
      @applique="emit('change')"
    />
  </span>
</template>

<style scoped>
.gestes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.message { flex-basis: 100%; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
