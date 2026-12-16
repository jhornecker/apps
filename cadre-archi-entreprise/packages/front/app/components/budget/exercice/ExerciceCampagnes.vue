<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import type { LectureExerciceApi } from '~/utils/budget'
import { choixDePeriode, lignesCampagnes, type PeriodeCampagneApi, type SynthesesCampagnesApi, type TypeOuverture } from '~/utils/exercice-campagnes'
import RecapVoyants from './RecapVoyants.vue'
import CarteAtterrissage from './CarteAtterrissage.vue'
import CartoucheCampagnes from './CartoucheCampagnes.vue'
import DialogueOuvrirCampagne from './DialogueOuvrirCampagne.vue'
import FriseCampagnes from './FriseCampagnes.vue'
import TableauCampagnes from './TableauCampagnes.vue'
import TableauPortefeuillesExercice from './TableauPortefeuillesExercice.vue'

/**
 * Onglet « Exercice et campagnes » de la page Budget (UX-E04-F16, maquette `parcours/budget.html`) : cartouche, frise, campagnes, atterrissage et lecture par
 * portefeuille, tous lus dans `GET /budget/exercices/:id/syntheses-campagnes` (`listerSynthesesCampagnes`) ; la base d'une campagne clôturée y est le bilan figé.
 * Relu à chaque nouvelle empreinte de l'exercice (une écriture). Ouvrir une campagne : `DialogueOuvrirCampagne`, puis `change` pour que la page relise.
 */
const props = defineProps<{ lecture: LectureExerciceApi; annee: number; modifiable: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ change: [information: string]; modifier: [portefeuille: string] }>()
const { t } = useI18n()
const api = useApiBudget()

const syntheses = ref<SynthesesCampagnesApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const dialogue = ref<{ type: TypeOuverture; debut: number } | null>(null)
const ex = computed(() => props.lecture.exercice)

const charger = async (): Promise<void> => {
  try {
    syntheses.value = await api.lireSynthesesCampagnes({ exercice: ex.value.id })
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
watch(() => [ex.value.id, props.lecture.empreinte], () => void charger(), { immediate: true })

const lignes = computed(() => (syntheses.value === undefined ? [] : lignesCampagnes(syntheses.value)))
const codes = computed(() => (syntheses.value?.portefeuilles ?? []).map((p) => p.portefeuille))
const projete = computed(() => syntheses.value?.campagnes.find((c) => c.nature === 'annuelle')?.annuelle?.projete ?? null)

const ouvrir = (periode?: PeriodeCampagneApi): void => {
  dialogue.value = periode === undefined ? choixDePeriode(syntheses.value?.aOuvrir.find((a) => a.periode !== 'annuelle')?.periode ?? 't1') : choixDePeriode(periode)
}
const ouverte = (campagne: string): void => {
  dialogue.value = null
  emit('change', t('budget.exercice_campagnes.dialogue.ouverte', { campagne }))
}
</script>

<template>
  <div
    class="exercice-campagnes"
    data-testid="exercice-campagnes"
  >
    <Chargement v-if="etat === 'chargement'" />
    <p
      v-else-if="etat === 'erreur' || syntheses === undefined"
      class="erreur"
      role="alert"
    >
      {{ t('budget.exercice_campagnes.erreur_chargement') }}
    </p>
    <template v-else>
      <RecapVoyants
        :exercice="ex.id"
        :annee="annee"
        mode="suivi"
        :libelle="libelle"
      />
      <CartoucheCampagnes
        :annee="annee"
        :synthese="lecture.synthese"
        :complements="lecture.complements"
        :atterrissage="syntheses.atterrissage"
      />
      <Carte :titre="t('budget.exercice_campagnes.campagnes.titre')">
        <template
          v-if="modifiable"
          #action
        >
          <button
            type="button"
            class="bouton principal"
            data-testid="ouvrir-campagne"
            @click="ouvrir()"
          >
            {{ t('budget.exercice_campagnes.ouvrir') }}
          </button>
        </template>
        <p class="m">
          {{ t('budget.exercice_campagnes.campagnes.precision') }}
        </p>
        <FriseCampagnes
          :exercice="ex.id"
          :annee="annee"
          :debut-mois="ex.debutMois"
          :trimestres="lecture.synthese.trimestres"
          :lignes="lignes"
          :portefeuilles="codes"
          :libelle="libelle"
        />
        <TableauCampagnes
          :exercice="ex.id"
          :annee="annee"
          :debut-mois="ex.debutMois"
          :trimestres="lecture.synthese.trimestres"
          :lignes="lignes"
          :modifiable="modifiable"
          :libelle="libelle"
          @ouvrir="ouvrir"
        />
      </Carte>
      <CarteAtterrissage
        :annee="annee"
        :debut-mois="ex.debutMois"
        :atterrissage="syntheses.atterrissage"
        :dernier-traite="syntheses.dernierTraite"
      />
      <TableauPortefeuillesExercice
        :annee="annee"
        :modifiable="modifiable"
        :portefeuilles="syntheses.portefeuilles"
        :atterrissage="syntheses.atterrissage"
        :projete="projete"
        :chiffres="syntheses.budget"
        :libelle="libelle"
        @modifier="emit('modifier', $event)"
      />
      <DialogueOuvrirCampagne
        v-if="dialogue"
        :exercice="ex.id"
        :titre="ex.titre"
        :empreinte="lecture.empreinte"
        :portefeuilles="codes"
        :libelle="libelle"
        :initial="dialogue"
        @ferme="dialogue = null"
        @ouverte="ouverte"
      />
    </template>
  </div>
</template>

<style scoped>
.exercice-campagnes { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .exercice-campagnes { grid-template-columns: minmax(0, 1fr); } }
.erreur { color: var(--texte-ecart); }
.m { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.85rem; }
:deep(.frise) { margin-bottom: 1rem; }
</style>
