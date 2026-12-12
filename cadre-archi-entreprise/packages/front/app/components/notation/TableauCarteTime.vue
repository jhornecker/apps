<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { COULEUR_CRITICITE, COULEUR_TIME, type CarteTimeApi, type PointCarte } from '~/utils/notation'
import type { Ligne } from '~/utils/tableau'

/**
 * Tableau équivalent de la carte TIME (accessibilité) : une ligne par bulle, les mêmes informations que le dessin (notes, criticité,
 * tranche de fin de support, utilisateurs, TIME proposé et décidé, marques M et ✎, à revoir).
 */
const props = defineProps<{ points: readonly PointCarte[]; tranches: CarteTimeApi['legende']['tranches'] }>()
const { t, n } = useI18n()
const CLES = ['application', 'sante', 'adequation', 'criticite', 'fin', 'utilisateurs', 'propose', 'decide', 'marques', 'etat'] as const
const DROITE = new Set<string>(['sante', 'adequation', 'utilisateurs'])
const colonnes = computed(() => CLES.map((cle) => ({ cle, libelle: t(`notation.carte.tableau.${cle}`), ...(cle === 'application' ? { entete: true } : {}), ...(DROITE.has(cle) ? { aligne: 'droite' as const } : {}) })))
const point = (l: Ligne): PointCarte => l as PointCarte
const lignes = computed(() => props.points)
const tranche = (p: PointCarte): string => {
  const tr = props.tranches.find((x) => x.code === p.tranche)
  return t(`notation.carte.legende.tranche.${p.tranche}`, { de: tr?.de ?? '', a: tr?.a ?? '' })
}
const marques = (p: PointCarte): string => {
  const m = [...(p.marques.placeeALaMain ? [t('notation.carte.marque_main')] : []), ...(p.marques.forcee ? [t('notation.carte.marque_forcee')] : [])]
  return m.length === 0 ? t('notation.carte.tableau.aucune_marque') : m.join(t('notation.symbole.point'))
}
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
    <template #cell-criticite="{ ligne: l }">
      <Pill
        :libelle="t(`code.criticite.${point(l).criticite}`)"
        :couleur="COULEUR_CRITICITE[point(l).criticite]"
      />
    </template>
    <template #cell-fin="{ ligne: l }">
      {{ tranche(point(l)) }}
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
      <span v-else>{{ t('notation.carte.tableau.non_decide') }}</span>
    </template>
    <template #cell-marques="{ ligne: l }">
      {{ marques(point(l)) }}
    </template>
    <template #cell-etat="{ ligne: l }">
      {{ point(l).aRevoir ? t('notation.parc.a_revoir') : t('notation.parc.a_jour') }}
    </template>
  </Tableau>
</template>
