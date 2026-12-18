<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauCampagneCourante from '~/components/budget/campagne/BandeauCampagneCourante.vue'
import SelecteurCampagne from '~/components/budget/campagne/SelecteurCampagne.vue'
import EtapeCloturer from '~/components/budget/campagne/EtapeCloturer.vue'
import ExerciceCampagnes from '~/components/budget/exercice/ExerciceCampagnes.vue'
import SuiviConsomme from './SuiviConsomme.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import { useCampagneCourante } from '~/composables/useCampagneCourante'
import { useLibellesCampagne } from '~/composables/useLibellesCampagne'
import type { LectureExerciceApi, ResumeExerciceApi } from '~/utils/budget'
import { criteresCampagneDeRequete, type EtapeCampagne } from '~/utils/grille-campagne'

/**
 * Étape 4 « Clôture et suivi » (UX-E25-F03) : le bloc de clôture de la campagne choisie (avant la clôture : ce que fait la clôture et le bouton ; après : le bilan), puis,
 * dessous, le suivi de l'exercice (campagnes, atterrissage, lecture par portefeuille), visible avant comme après la clôture. La clôture et ses droits restent ceux du serveur
 * (`EtapeCloturer`) ; la campagne se choisit ici ou vient de `?campagne=`.
 */
const props = defineProps<{ lecture: LectureExerciceApi; resume: ResumeExerciceApi | undefined; campagneDemandee: string | undefined; modifiable: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ change: [information: string]; modifier: []; arbitrer: []; modifie: [] }>()
const { t } = useI18n()
const criteres = ref(criteresCampagneDeRequete({}))
const campagnes = useCampagneCourante(criteres)
const version = ref(0)
const exercice = computed(() => props.lecture.exercice.id)
const resumeRef = computed(() => props.resume)
const synthese = computed(() => campagnes.synthese.value?.synthese)
const etapeRef = ref<EtapeCampagne>('cloturer')
const { court, nom, portee, mois } = useLibellesCampagne(synthese, resumeRef, etapeRef, props.libelle)
const annee = computed(() => props.lecture.exercice.annee)
const charger = async (): Promise<void> => {
  await campagnes.charger(exercice.value, props.campagneDemandee, false)
  // Sans campagne demandée, la clôture proposée est celle de l'annuelle (c'est l'exercice qu'on clôture) ; une campagne de période se choisit dans le sélecteur.
  const annuelleId = campagnes.syntheses.value?.campagnes.find((c) => c.nature === 'annuelle')?.campagne
  if (props.campagneDemandee === undefined && annuelleId !== undefined && annuelleId !== campagnes.campagne.value) await campagnes.choisir(annuelleId, false)
}
watch(() => [exercice.value, props.lecture.empreinte], () => void charger(), { immediate: true })
const choisir = (c: string): void => { void campagnes.choisir(c, false) }
const modifie = async (): Promise<void> => {
  version.value++
  await campagnes.relire(false)
  emit('modifie')
}
</script>

<template>
  <div
    class="cloture-suivi"
    data-testid="etape-cloture-suivi"
  >
    <SelecteurCampagne
      v-if="(campagnes.syntheses.value?.campagnes.length ?? 0) > 1 && campagnes.campagne.value !== null"
      :campagnes="campagnes.syntheses.value?.campagnes ?? []"
      :model-value="campagnes.campagne.value"
      :libelle="libelle"
      @update:model-value="choisir"
    />
    <BandeauCampagneCourante
      v-if="campagnes.campagne.value !== null && nom !== ''"
      :nom="nom"
      :mois="mois"
      :portee="portee"
      :etat="synthese?.etat ?? null"
    />
    <Erreur
      v-if="campagnes.erreur.value"
      :texte="t('budget.cloture.erreur_lecture')"
      @reessayer="charger"
    />
    <Chargement v-else-if="campagnes.campagne.value === null" />
    <EtapeCloturer
      v-else
      :campagne="campagnes.campagne.value"
      :exercice="exercice"
      :annee="Number(annee)"
      :nom="nom"
      :court="court"
      :portee="portee"
      :libelle="libelle"
      :version="version"
      @revenir="emit('arbitrer')"
      @modifie="modifie"
    />
    <SuiviConsomme
      :exercice="exercice"
      :version="version"
    />
    <h3 class="suivi">
      {{ t('budget.cloture_suivi.suivi') }}
    </h3>
    <ExerciceCampagnes
      :lecture="lecture"
      :annee="Number(annee)"
      :modifiable="modifiable"
      :libelle="libelle"
      @change="(i) => emit('change', i)"
      @modifier="emit('modifier')"
    />
  </div>
</template>

<style scoped>
.cloture-suivi { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .cloture-suivi { grid-template-columns: minmax(0, 1fr); } }
.suivi { margin: 0.5rem 0 0; font-size: 1.05rem; }
</style>
