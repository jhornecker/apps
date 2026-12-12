<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import type { EtatCampagneApi } from '~/utils/exercice-campagnes'
import type { EtapeCampagne } from '~/utils/grille-campagne'

/**
 * En-tête de la page de campagne (UX-E04-F17, F18, F19) : fil d'Ariane (« Budget 2027 › Campagne T1 2027 · janv. → mars › Planifier »), titre de l'étape et
 * pastille d'état de la campagne, phrase d'introduction de l'étape Clôturer. À droite, les commandes de l'étape (slot). Libellés composés par la page.
 */
defineProps<{ annee: number | string; nom: string; mois: string; titre: string; etape: EtapeCampagne; etat: EtatCampagneApi | null }>()
const { t } = useI18n()
</script>

<template>
  <header class="tete">
    <div class="titres">
      <p class="fil">
        <NuxtLink to="/budget">
          {{ t('budget.arbitrer.fil', { annee }) }}
        </NuxtLink>
        <template v-if="nom !== ''">
          <span
            class="sep"
            aria-hidden="true"
          >{{ t('budget.arbitrer.separateur') }}</span><b>{{ nom }} {{ mois }}</b>
          <template v-if="etape !== 'arbitrer'">
            <span
              class="sep"
              aria-hidden="true"
            >{{ t('budget.arbitrer.separateur') }}</span>{{ t(`budget.arbitrer.fil_etape.${etape}`) }}
          </template>
        </template>
      </p>
      <h2>
        {{ titre }}
        <Pill
          v-if="etat !== null"
          :libelle="t(`budget.etat_campagne.${etat}`)"
          :couleur="etat === 'cloturee' ? 'conforme' : 'accent'"
        />
      </h2>
      <p
        v-if="etape === 'cloturer'"
        class="intro"
      >
        {{ t('budget.cloture.intro') }}
      </p>
    </div>
    <div class="droite">
      <slot />
    </div>
  </header>
</template>

<style scoped>
.tete { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 0.75rem 1.25rem; }
.titres { min-width: 0; }
.fil { margin: 0; font-size: 0.85rem; color: var(--texte-secondaire); }
.fil a { color: var(--couleur-accent); }
.fil .sep { margin: 0 0.35rem; }
.tete h2 { margin: 0.15rem 0 0; font-size: 1.45rem; display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
.intro { margin: 0.3rem 0 0; max-width: 60rem; font-size: 0.8125rem; color: var(--texte-secondaire); }
.droite { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 0.75rem; min-width: 0; }
</style>
