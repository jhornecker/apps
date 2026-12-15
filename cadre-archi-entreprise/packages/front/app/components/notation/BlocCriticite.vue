<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ChoixNiveau from '~/components/notation/ChoixNiveau.vue'
import LigneChamp from '~/components/notation/LigneChamp.vue'
import PastilleEtatChamp from '~/components/fiches/PastilleEtatChamp.vue'
import { etatDeProvenance } from '~/utils/etat-champ'
import { CRITICITES, type Criticite, type Trace } from '~/utils/notation'
import type { NomsApi } from '~/utils/personnes'

/** Criticité et nombre d'utilisateurs : des poids, pas des critères de la note (maquette 06). */
defineProps<{ modifiable: boolean; traceUtilisateurs: (Trace & { valeur: number }) | null; noms?: NomsApi | undefined }>()
const criticite = defineModel<Criticite>('criticite', { required: true })
const utilisateurs = defineModel<string>('utilisateurs', { required: true })
const { t } = useI18n()
const options = computed(() => CRITICITES.map((c) => ({ valeur: c, titre: t(`code.criticite.${c}`), aide: t(`notation.criticite_aide.${c}`) })))
const idUtilisateurs = 'notation-utilisateurs'
</script>

<template>
  <Carte :titre="t('notation.onglet.criticite_titre')">
    <template #action>
      <small class="sous">{{ t('notation.onglet.criticite_sous') }}</small>
    </template>
    <LigneChamp
      :libelle="t('notation.onglet.criticite')"
      :aide="t('notation.onglet.criticite_aide')"
    >
      <ChoixNiveau
        :model-value="criticite"
        :options="options"
        :etiquette="t('notation.onglet.criticite')"
        :modifiable="modifiable"
        @update:model-value="criticite = $event as Criticite"
      />
    </LigneChamp>
    <LigneChamp
      :libelle="t('notation.onglet.utilisateurs')"
      :aide="t('notation.onglet.utilisateurs_aide')"
      :pour="idUtilisateurs"
    >
      <span class="ligne">
        <input
          :id="idUtilisateurs"
          v-model="utilisateurs"
          class="saisie"
          inputmode="numeric"
          :readonly="!modifiable"
        >
        <PastilleEtatChamp
          v-if="traceUtilisateurs && String(traceUtilisateurs.valeur) === utilisateurs"
          :etat="etatDeProvenance(traceUtilisateurs.provenance).etat"
          :origine="etatDeProvenance(traceUtilisateurs.provenance).origine"
          :par="traceUtilisateurs.par"
          :le="traceUtilisateurs.le"
          :noms="noms"
        />
      </span>
    </LigneChamp>
  </Carte>
</template>

<style scoped>
.sous { color: var(--texte-secondaire); font-size: 0.85rem; }
.ligne { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
.saisie { font: inherit; font-size: 0.88rem; width: 100%; max-width: 12rem; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
