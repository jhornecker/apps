<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { COULEUR_TIME, type PointCarte } from '~/utils/notation'
import type { Ligne } from '~/utils/tableau'

/** Tableau équivalent de la carte TIME (accessibilité) : une ligne par bulle, mêmes informations que le dessin. */
const props = defineProps<{ points: readonly PointCarte[] }>()
const { t, n } = useI18n()
const CLES = ['application', 'sante', 'adequation', 'utilisateurs', 'propose', 'decide', 'etat'] as const
const colonnes = computed(() => CLES.map((cle) => ({ cle, libelle: t(`notation.carte.tableau.${cle}`), ...(cle === 'application' ? { entete: true } : {}), ...(cle === 'utilisateurs' || cle === 'sante' || cle === 'adequation' ? { aligne: 'droite' as const } : {}) })))
const point = (l: Ligne): PointCarte => l as PointCarte
const lignes = computed(() => props.points)
</script>

<template>
  <Tableau
    :colonnes="colonnes"
    :lignes="lignes"
    cle-ligne="application"
    dense
  >
    <template #cell-application="{ ligne: l }">
      <IdLink
        :id="point(l).application"
        :titre="point(l).titre"
        en-ligne
      />
    </template>
    <template #cell-utilisateurs="{ ligne: l }">
      {{ point(l).utilisateurs === null ? t('notation.parc.sans_objet') : n(point(l).utilisateurs ?? 0, 'entier') }}
    </template>
    <template #cell-propose="{ ligne: l }">
      <Pill
        :libelle="t(`notation.time.${point(l).propose}`)"
        :couleur="COULEUR_TIME[point(l).propose]"
      />
    </template>
    <template #cell-decide="{ ligne: l }">
      <Pill
        v-if="point(l).decide"
        :libelle="t(`notation.time.${point(l).decide}`)"
        :couleur="point(l).ecart ? 'ecart' : COULEUR_TIME[point(l).decide ?? 'tolerate']"
      />
      <span v-else>{{ t('notation.priorite.aucune') }}</span>
    </template>
    <template #cell-etat="{ ligne: l }">
      {{ point(l).aRevoir ? t('notation.parc.a_revoir') : t('notation.parc.a_jour') }}
    </template>
  </Tableau>
</template>
