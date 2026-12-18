<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CarteApi } from '~/utils/capacites'
import { lienFiche } from '~/utils/ids'

/** Les trois alertes de la spec (maquette 09) : sans application, redondances, criticité à risque. Chaque ID cité est un lien. */
defineProps<{ alertes: CarteApi['alertes'] }>()
const { t } = useI18n()
</script>

<template>
  <div
    class="alertes"
    role="group"
    :aria-label="t('capacites.alertes')"
  >
    <Carte
      v-if="alertes.orphelines.length > 0"
      data-test="alerte-orphelines"
    >
      <div class="alerte-tete">
        <h3 class="alerte-titre">
          {{ t('capacites.alerte.orphelines') }}
        </h3>
        <Pill
          :libelle="String(alertes.orphelines.length)"
          couleur="attente"
        />
      </div>
      <p class="alerte-liste">
        <template
          v-for="(a, i) in alertes.orphelines"
          :key="a.id"
        >
          <span v-if="i > 0"> · </span>
          <NuxtLink :to="lienFiche(a.id)">
            {{ a.titre }}
          </NuxtLink>
        </template>
      </p>
    </Carte>
    <Carte>
      <div class="alerte-tete">
        <h3 class="alerte-titre">
          {{ t('capacites.alerte.sans_application') }}
        </h3>
        <Pill
          :libelle="String(alertes.sansApplication.length)"
          :couleur="alertes.sansApplication.length > 0 ? 'ecart' : 'conforme'"
        />
      </div>
      <p
        v-if="alertes.sansApplication.length === 0"
        class="alerte-aucune"
      >
        {{ t('capacites.alerte.aucune') }}
      </p>
      <template v-else>
        <p class="alerte-liste">
          <template
            v-for="(a, i) in alertes.sansApplication"
            :key="a.id"
          >
            <span v-if="i > 0"> · </span>
            <NuxtLink :to="lienFiche(a.id)">
              {{ a.titre }}
            </NuxtLink>
          </template>
        </p>
        <p
          v-for="a in alertes.sansApplication.filter((x) => x.gapsSansInitiative.length > 0)"
          :key="a.id"
          class="alerte-detail"
        >
          {{ t('capacites.alerte.gap_sans_initiative', { capacite: a.titre }) }}
          <template
            v-for="(g, i) in a.gapsSansInitiative"
            :key="g"
          >
            <span v-if="i > 0">, </span>
            <IdLink :id="g" />
          </template>
        </p>
      </template>
    </Carte>
    <Carte>
      <div class="alerte-tete">
        <h3 class="alerte-titre">
          {{ t('capacites.alerte.redondances') }}
        </h3>
        <Pill
          :libelle="String(alertes.redondances.length)"
          :couleur="alertes.redondances.length > 0 ? 'nuance' : 'conforme'"
        />
      </div>
      <p
        v-if="alertes.redondances.length === 0"
        class="alerte-aucune"
      >
        {{ t('capacites.alerte.aucune') }}
      </p>
      <p
        v-else
        class="alerte-liste"
      >
        <template
          v-for="(a, i) in alertes.redondances"
          :key="a.id"
        >
          <span v-if="i > 0"> · </span>
          <NuxtLink :to="lienFiche(a.id)">
            {{ a.titre }}
          </NuxtLink>
          {{ t('capacites.alerte.n_applications', { n: a.nbApplications }) }}
        </template>
        <strong class="alerte-violet">{{ t('capacites.alerte.cases_violettes', { n: alertes.redondances.length }, alertes.redondances.length) }}</strong>
      </p>
    </Carte>
    <Carte>
      <div class="alerte-tete">
        <h3 class="alerte-titre">
          {{ t('capacites.alerte.risque') }}
        </h3>
        <Pill
          :libelle="String(alertes.criticiteARisque.length)"
          :couleur="alertes.criticiteARisque.length > 0 ? 'attente' : 'conforme'"
        />
      </div>
      <p
        v-if="alertes.criticiteARisque.length === 0"
        class="alerte-aucune"
      >
        {{ t('capacites.alerte.aucune') }}
      </p>
      <template v-else>
        <p
          v-for="a in alertes.criticiteARisque"
          :key="a.id"
          class="alerte-liste"
        >
          <NuxtLink :to="lienFiche(a.id)">
            {{ a.titre }}
          </NuxtLink>{{ t('capacites.alerte.critique_servie_par') }}
          <template
            v-for="(x, i) in a.applications"
            :key="x.id"
          >
            <span v-if="i > 0">, </span>
            <IdLink :id="x.id" /> {{ t('capacites.alerte.classee') }} <strong>{{ x.time === null ? '' : t(`code.time.${x.time}`) }}</strong>
          </template>
        </p>
      </template>
    </Carte>
  </div>
</template>

<style scoped>
.alertes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: 1rem; margin-top: 1.25rem; }
.alerte-tete { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; margin-bottom: 0.5rem; }
.alerte-titre { margin: 0; font-size: 1rem; }
.alerte-liste { margin: 0 0 0.4rem; }
.alerte-violet { margin-left: 0.5rem; }
.alerte-detail, .alerte-aucune { margin: 0 0 0.4rem; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
