<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRapprochement } from '~/api/rapprochement'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import { nomPersonne, type FicheIdee } from '~/utils/ideation'

/**
 * Fiche d'une idée archivée par fusion : renvoi « fusionnée dans IDE-xxx » et, seulement si le serveur annonce `gestes.annulerFusion.permis`, le bouton « Annuler la fusion »
 * (la date limite d'annulation vient du serveur ; le bouton n'est jamais montré sinon).
 */
const props = defineProps<{ fiche: FicheIdee }>()
const emit = defineEmits<{ annulee: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiRapprochement()
const { envoi, erreur, executer } = useEnvoi()
const fusion = computed(() => props.fiche.idee.fusion)
const permis = computed(() => props.fiche.gestes.annulerFusion.permis)
const annuler = async (): Promise<void> => {
  if (await executer(() => api.annulerFusionIdee({ id: props.fiche.idee.id }))) emit('annulee')
}
</script>

<template>
  <div
    v-if="fusion"
    class="bandeau"
    role="status"
  >
    <span class="texte">
      {{ t('rapprochement.fiche.fusionnee_dans') }}
      <IdLink
        :id="fusion.dans"
        :titre="fusion.titre ?? undefined"
        en-ligne
      />
      · {{ t('rapprochement.fiche.fusionnee_par', { date: date(fusion.le, 'long'), par: nomPersonne(fiche.personnes, fusion.par) }) }}
      <template v-if="permis">
        · {{ t('rapprochement.fiche.annulable_jusquau', { date: date(fusion.annulableJusquau, 'long') }) }}
      </template>
    </span>
    <button
      v-if="permis"
      type="button"
      class="bouton"
      :disabled="envoi"
      @click="annuler"
    >
      {{ t('rapprochement.fiche.annuler_fusion') }}
    </button>
    <MessageErreur :message="erreur" />
  </div>
</template>

<style scoped>
.bandeau { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; padding: 0.75rem 1rem; background: var(--surface-douce); border: 1px solid var(--statut-attente); border-radius: var(--rayon); }
.texte { flex: 1; }
</style>
