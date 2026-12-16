<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import CampagneCapacitaire from '~/components/budget/roadmap/CampagneCapacitaire.vue'
import ChargeEquipes from '~/components/roadmap/ChargeEquipes.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import Carte from '~/components/socle/Carte.vue'
import type { LectureRoadmapApi } from '~/utils/roadmap'

/**
 * Vue Capacitaire de la Roadmap (UX-E12-L2, C5) : les ETP de l'étape Planifier, repris tels quels par la lecture existante (`CampagneCapacitaire`, en
 * lecture seule : ni lissage, ni ouverture de fiche), puis la charge par équipe (ETP par trimestre, niveaux servis par le serveur). Sans Budget ni Capacité
 * (`etp` nul), seul le tableau des équipes s'affiche.
 */
defineProps<{ capacitaire: LectureRoadmapApi['capacitaire']; trimestres: readonly string[]; libellePortefeuille: (code: string) => string; libelleTrimestre: (t: string) => string }>()
const { t } = useI18n()
const lettreInfo = 'i'
const { active: extensionActive } = useExtensions()
// Sans l'extension Capacité le serveur masque les jours estimés : tout lot en cours compte pour 1 personne.
const notice = (): string[] => [t('roadmap.capacitaire.notice.case'), t(extensionActive('capacite') ? 'roadmap.capacitaire.notice.charge' : 'roadmap.capacitaire.notice.charge_sans_capacite'), t('roadmap.capacitaire.notice.portefeuille'), t('roadmap.capacitaire.notice.orange'), t('roadmap.capacitaire.notice.rouge')]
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
    <Carte>
      <div class="entete">
        <h2 class="titre">
          {{ t('roadmap.capacitaire.equipes_titre') }}
        </h2>
        <Infobulle
          :liste="notice()"
          :focalisable="false"
        >
          <button
            type="button"
            class="info"
            :aria-label="`${t('roadmap.capacitaire.notice_bouton')} : ${notice().join(' ')}`"
            data-testid="notice-charge"
          >
            <span aria-hidden="true">{{ lettreInfo }}</span>
          </button>
        </Infobulle>
      </div>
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
@media (max-width: 56.25rem) { .capacitaire { grid-template-columns: minmax(0, 1fr); } }
.entete { position: relative; display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.75rem; }
/* La bulle s'aligne sur l'en-tête (et non sur le bouton) : elle ne dépasse jamais de la carte, même sur un écran étroit. */
.entete :deep(.infobulle) { position: static; }
.entete :deep(.bulle) { max-width: min(22rem, 100%); }
.titre { margin: 0; font-size: 1.0625rem; }
.info { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 1.25rem; height: 1.25rem; padding: 0; border: 1px solid var(--bordure-forte); border-radius: 50%; background: var(--surface); color: var(--texte-secondaire); font: italic 700 0.75rem/1 serif; cursor: help; }
/* Cercle visuel de 20 px, zone cliquable d'au moins 24 px (40 px au doigt) sans déplacer la mise en page. */
.info::after { content: ''; position: absolute; top: 50%; left: 50%; width: 1.5rem; height: 1.5rem; transform: translate(-50%, -50%); }
@media (pointer: coarse) { .info::after { width: 2.5rem; height: 2.5rem; } }
.info:hover, .info:focus-visible { color: var(--texte); border-color: var(--texte-secondaire); }
.info:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.aide { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
