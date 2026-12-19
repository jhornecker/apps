<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiSchemas } from '~/api/schemas'
import type { RevueApi } from '~/api/revues.types'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import LienDossierPresente from '~/components/validation/LienDossierPresente.vue'
import { useGenerationFichier } from '~/composables/useGenerationFichier'

/**
 * « Générer le dossier de la porte » (deck pptx, récit de l'initiative) : visible sur l'onglet Gouvernance, à côté de la carte de chaque porte ou revue.
 * Le geste (droit, porte tranchée) est annoncé par le serveur ; comme tous les « Générer », le fichier est joint à l'initiative ET téléchargé tout de suite.
 */
const props = defineProps<{ id: string; revue: RevueApi }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiSchemas()
const fichier = useGenerationFichier()
const generer = async (): Promise<void> => {
  const r = await fichier.generer(props.id, () => api.preparerDossierRevue({ id: props.id, revue: props.revue.id }))
  if (r !== undefined) emit('change')
}
/** Raison du refus, dite en clair à côté du bouton grisé (pas seulement au survol : rejeu 19/12, E4). */
const raison = computed(() => (props.revue.gestes.preparerDossier.permis ? '' : t(`notation.geste.raison.${props.revue.gestes.preparerDossier.raison ?? 'role'}`)))
const porte = (): string => props.revue.type.toUpperCase()
</script>

<template>
  <div
    class="dossier-porte"
    data-testid="dossier-porte"
  >
    <BoutonGeste
      :geste="revue.gestes.preparerDossier"
      :libelle="t(revue.type === 'intermediaire' ? 'revue.dossier.generer_revue' : 'revue.dossier.generer', { porte: porte() })"
      :occupe="fichier.occupe.value"
      export-pptx
      @clic="generer"
    />
    <span
      v-if="raison !== ''"
      class="raison"
      data-testid="dossier-porte-raison"
    >{{ raison }}</span>
    <!-- H5 : une porte tranchée garde le téléchargement du dossier figé (lecture seule), même si on ne le régénère plus. -->
    <LienDossierPresente
      v-if="!revue.gestes.preparerDossier.permis && revue.gestes.telechargerDossier?.permis === true"
      :geste="revue.gestes.telechargerDossier"
      :libelle="t('revue.dossier_decision.telecharger')"
    />
    <span
      v-if="fichier.info.value"
      role="status"
      data-testid="dossier-porte-info"
    >{{ fichier.info.value }}<template v-if="fichier.piece.value"> <a :href="fichier.piece.value.href">{{ fichier.piece.value.nom }}</a></template></span>
    <span
      v-if="fichier.erreur.value"
      role="alert"
    >{{ fichier.erreur.value }}</span>
  </div>
</template>

<style scoped>
.raison { color: var(--texte-secondaire); }
.dossier-porte { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin: -0.4rem 0 0.4rem; font-size: 0.9rem; }
</style>
