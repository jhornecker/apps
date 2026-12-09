<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import CampagneCapacitaire from '~/components/budget/roadmap/CampagneCapacitaire.vue'
import ChargeEquipes from '~/components/roadmap/ChargeEquipes.vue'
import Carte from '~/components/socle/Carte.vue'
import type { LectureRoadmapApi } from '~/utils/roadmap'

/**
 * Vue Capacitaire de la Roadmap (UX-E12-L2, C5) : les ETP de l'étape Planifier, repris tels quels par la lecture existante (`CampagneCapacitaire`, en
 * lecture seule : ni lissage, ni ouverture de fiche), puis la charge par équipe (ETP par trimestre, niveaux servis par le serveur). Sans Budget ni Capacité
 * (`etp` nul), seul le tableau des équipes s'affiche.
 */
defineProps<{ capacitaire: LectureRoadmapApi['capacitaire']; trimestres: readonly string[]; libellePortefeuille: (code: string) => string; libelleTrimestre: (t: string) => string }>()
const { t } = useI18n()
</script>

<template>
  <div class="capacitaire">
    <Carte
      v-if="capacitaire.etp"
      :titre="t('roadmap.capacitaire.etp_titre')"
    >
      <p class="aide">
        {{ t('roadmap.capacitaire.etp_aide') }}
      </p>
      <CampagneCapacitaire
        :exercice="capacitaire.etp.exercice"
        :campagne="capacitaire.etp.campagne"
        :libelle="libellePortefeuille"
        :version="0"
        lecture-seule
      />
    </Carte>
    <Carte :titre="t('roadmap.capacitaire.equipes_titre')">
      <p class="aide">
        {{ t('roadmap.capacitaire.equipes_aide') }}
      </p>
      <ChargeEquipes
        :capacitaire="capacitaire"
        :trimestres="trimestres"
        :libelle-trimestre="libelleTrimestre"
      />
    </Carte>
  </div>
</template>

<style scoped>
.capacitaire { display: grid; gap: 1rem; min-width: 0; }
.aide { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
