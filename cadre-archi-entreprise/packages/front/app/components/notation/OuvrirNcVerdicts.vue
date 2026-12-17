<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AdequationTechniqueApi } from '~/api/adequation.types'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import type { ActionConfig } from '~/utils/actions'

/**
 * Non-conformités depuis les verdicts « non conforme » de l'application (UX-E19) : une seule fenêtre demande la gravité, le responsable et l'échéance
 * (plus de retour par « Modifier »). Une NC par verdict, liée à la règle et à l'application. Le serveur dit quand le geste est possible (extension, rôle,
 * aucun verdict sans NC). La gravité retenue reste affichée après l'ouverture (D8), le temps que la fiche soit relue.
 */
const props = defineProps<{ id: string; gestes: AdequationTechniqueApi['gestes'] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const ouverte = ref(false)
type Ouverture = { gravite: string; n: number }
const derniere = ref<Ouverture | null>(null)

const action = (): ActionConfig => ({
  cle: 'ouvrir_nc_verdicts',
  commande: 'ouvrirNcDepuisVerdict',
  roles: ['architecte'],
  constantes: { id: props.id },
  champs: [
    { cle: 'gravite', kind: 'choix', espace: 'gravite', options: ['mineure', 'moyenne', 'majeure'], requis: true, defaut: 'moyenne' },
    { cle: 'responsable', kind: 'personne' },
    { cle: 'echeance', kind: 'date' },
  ],
})
const fait = (r: unknown): void => {
  const sortie = r as { nc?: { gravite?: string }[] } | undefined
  const nc = sortie?.nc ?? []
  derniere.value = { gravite: nc[0]?.gravite ?? '', n: nc.length }
  ouverte.value = false
  emit('change')
}
</script>

<template>
  <div
    v-if="(gestes.ouvrirNc.raison !== 'extension_inactive' && gestes.ncAOuvrir > 0) || derniere !== null"
    class="nc"
  >
    <BoutonGeste
      v-if="gestes.ouvrirNc.raison !== 'extension_inactive' && gestes.ncAOuvrir > 0"
      :geste="gestes.ouvrirNc"
      :libelle="t('adequation.nc.ouvrir', { n: gestes.ncAOuvrir })"
      petit
      :occupe="false"
      @clic="ouverte = true"
    />
    <p
      v-if="derniere !== null"
      class="ouverte"
      role="status"
      data-testid="nc-ouvertes"
    >
      {{ t('adequation.nc.ouvertes', { n: derniere.n }, derniere.n) }}<template v-if="derniere.gravite !== ''">
        · {{ t('adequation.nc.gravite_retenue', { gravite: t(`adequation.nc.${derniere.gravite}`).toLowerCase() }) }}
      </template>
    </p>
    <FormulaireCommande
      v-if="ouverte"
      :action="action()"
      :sujet="t('adequation.nc.sujet', { n: gestes.ncAOuvrir }, gestes.ncAOuvrir)"
      @fait="fait"
      @ferme="ouverte = false"
    />
  </div>
</template>

<style scoped>
.nc { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-top: 0.7rem; font-size: 0.85rem; }
.ouverte { margin: 0; color: var(--texte-secondaire); }
</style>
