<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ClotureActe from '~/components/budget/cloture/ClotureActe.vue'
import ClotureBilan from '~/components/budget/cloture/ClotureBilan.vue'
import ClotureBilanExercice from '~/components/budget/cloture/ClotureBilanExercice.vue'
import ClotureEtApres from '~/components/budget/cloture/ClotureEtApres.vue'
import ClotureResteAFaire from '~/components/budget/cloture/ClotureResteAFaire.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import type { ApercuClotureApi } from '~/utils/cloture-campagne'

/**
 * Étape « 3 · Clôturer » (UX-E04-F19) : l'aperçu de clôture de la campagne (`GET /budget/campagnes/:id/cloture`). Période : bilan et motif, « ce que fait la
 * clôture » (réunion, clôturer et acter), reste à faire des engagées, « et après ». Annuelle : bilan de l'exercice et campagnes de période, clôture de l'exercice.
 * Après chaque écriture, l'aperçu est relu et la page relit sa synthèse (`modifie`). Tout chiffre et tout droit viennent du serveur.
 */
const props = defineProps<{ campagne: string; exercice: string; annee: number; nom: string; court: string; portee: string; libelle: (code: string) => string; version: number }>()
const emit = defineEmits<{ revenir: []; modifie: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const apercu = ref<ApercuClotureApi | undefined>(undefined)
const echec = ref(false)
const motif = ref('')
let numero = 0
const charger = async (): Promise<void> => {
  const mien = ++numero
  try {
    const lu = await api.previsualiserCloture({ campagne: props.campagne })
    if (mien !== numero) return
    apercu.value = lu
    echec.value = false
  } catch {
    if (mien !== numero) return
    echec.value = true
  }
}
watch(() => [props.campagne, props.version], () => void charger(), { immediate: true })
watch(() => props.campagne, () => { motif.value = ''; apercu.value = undefined })
const annuelle = computed(() => apercu.value?.synthese.nature === 'annuelle')
const cloturee = computed(() => apercu.value?.cloture != null)
const modifie = async (): Promise<void> => {
  await charger()
  emit('modifie')
}
</script>

<template>
  <div
    class="cloturer"
    data-testid="etape-cloturer"
  >
    <Chargement v-if="apercu === undefined && !echec" />
    <Erreur
      v-else-if="apercu === undefined"
      :texte="t('budget.cloture.erreur_lecture')"
      @reessayer="charger"
    />
    <template v-else>
      <div class="deuxcol">
        <ClotureBilanExercice
          v-if="annuelle && apercu.annuelle"
          :annuelle="apercu.annuelle"
          :annee="annee"
          :libelle="libelle"
          :cloturee="cloturee"
        />
        <ClotureBilan
          v-else
          v-model:motif="motif"
          :apercu="apercu"
          :portee="portee"
          :court="court"
          :libelle="libelle"
          :desactive="cloturee"
        />
        <ClotureActe
          :key="campagne"
          :apercu="apercu"
          :exercice="exercice"
          :nom="nom"
          :court="court"
          :annee="annee"
          :motif="motif"
          @cloture="modifie"
          @revenir="emit('revenir')"
        />
      </div>
      <ClotureResteAFaire
        v-if="!annuelle && apercu.aRevoir.length > 0"
        :lignes="apercu.aRevoir"
        :exercice="exercice"
        :campagne="campagne"
        :court="court"
        :desactive="cloturee"
        @modifie="modifie"
      />
      <ClotureEtApres
        v-if="!annuelle && apercu.etApres"
        :et-apres="apercu.etApres"
        :annee="annee"
        :court="court"
        :portee="portee"
        :atterrissage-ecart="apercu.atterrissage.ecart"
      />
    </template>
  </div>
</template>

<style scoped>
.cloturer { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .cloturer { grid-template-columns: minmax(0, 1fr); } }
.deuxcol { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: 1rem; align-items: start; }
/* Large écran : le bilan (son tableau des campagnes de période a six colonnes) prend plus de place que l'acte de clôture. */
@media (min-width: 70rem) { .deuxcol { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } }
</style>
