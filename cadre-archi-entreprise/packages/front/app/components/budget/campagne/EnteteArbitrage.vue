<script setup lang="ts">
import BarreVue from '~/components/budget/BarreVue.vue'
import EnteteCampagne from '~/components/budget/campagne/EnteteCampagne.vue'
import EtapesCampagne from '~/components/budget/campagne/EtapesCampagne.vue'
import SelecteursCampagne from '~/components/budget/campagne/SelecteursCampagne.vue'
import BasculeEdition from '~/components/socle/BasculeEdition.vue'
import type { ResumeExerciceApi } from '~/utils/budget'
import type { CleVue } from '~/utils/campagne'
import type { EtatCampagneApi, SynthesePeriodeApi } from '~/utils/exercice-campagnes'
import type { EtapeCampagne } from '~/utils/grille-campagne'

/** En-tête de la page Arbitrage (UX-E04-F17) : fil d'Ariane et titre, vues et bascule d'édition, étapes, puis sélecteurs d'exercice et de campagne. Aucune règle : tout vient de la page. */
defineProps<{
  annee: number | string; nom: string; mois: string; titre: string; etat: EtatCampagneApi | null
  etape: EtapeCampagne; vue: CleVue; avecCapacite: boolean; clos: boolean; annuelle: boolean; clotureEnFinExercice: boolean
  exercices: readonly ResumeExerciceApi[]; exercice: string
  campagnes: readonly SynthesePeriodeApi[]; campagne: string | null
  libelle: (code: string) => string
}>()
defineEmits<{ etape: [e: EtapeCampagne]; vue: [v: CleVue]; exercice: [id: string]; campagne: [id: string] }>()
</script>

<template>
  <EnteteCampagne
    :annee="annee"
    :nom="nom"
    :mois="mois"
    :titre="titre"
    :etape="etape"
    :etat="etat"
  >
    <BarreVue
      v-if="etape === 'planifier'"
      :vue="vue"
      :avec-capacite="avecCapacite"
      @choisir="(v) => $emit('vue', v)"
    />
    <BasculeEdition
      v-if="etape !== 'cloturer'"
      :desactive="clos"
    />
  </EnteteCampagne>
  <slot name="apres-titre" />
  <EtapesCampagne
    :etape="etape"
    :annuelle="annuelle"
    :cloture-en-fin-exercice="clotureEnFinExercice"
    @choisir="(e) => $emit('etape', e)"
  />
  <SelecteursCampagne
    class="discret"
    :exercices="exercices"
    :exercice="exercice"
    :campagnes="campagnes"
    :campagne="campagne"
    :libelle="libelle"
    @update:exercice="(id) => $emit('exercice', id)"
    @update:campagne="(id) => $emit('campagne', id)"
  />
</template>

<style scoped>
/* Le sélecteur de campagne double l'étape « Campagnes » du fil de l'exercice : on le garde (changer de campagne sans quitter l'écran) mais discret. */
.discret { font-size: 0.8rem; opacity: 0.85; }
</style>
