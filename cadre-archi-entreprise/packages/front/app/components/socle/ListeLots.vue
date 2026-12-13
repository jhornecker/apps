<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useApiRoadmap } from '~/api/roadmap'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { lienFiche } from '~/utils/ids'
import { couleurStatutLot } from '~/utils/lots'
import type { LigneLotApi } from '~/api/roadmap.types'

/** Vue « lots » des listes de pilotage : tous les lots de toutes les initiatives, avec leur initiative et leur statut. */
const { t } = useI18n()
const api = useApiRoadmap()
const colonnes: readonly Colonne[] = [
  { cle: 'id', libelle: t('lots.colonne.id'), tri: false, entete: true },
  { cle: 'titre', libelle: t('lots.colonne.titre'), tri: false },
  { cle: 'parent', libelle: t('lots.liste.parent'), tri: false },
  { cle: 'statut', libelle: t('lots.colonne.statut'), tri: false },
]
const lots = ref<readonly LigneLotApi[]>([])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    lots.value = await api.listerLots()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
</script>

<template>
  <Carte>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <p
      v-else-if="lots.length === 0"
      class="vide"
    >
      {{ t('lots.liste.vide') }}
    </p>
    <Tableau
      v-else
      :colonnes="colonnes"
      :lignes="lots"
      cle-ligne="id"
      lisible
      deborde
    >
      <template #cell-id="{ ligne }">
        <a :href="`${lienFiche(ligne['parent'] as string)}`">{{ ligne['id'] }}</a>
      </template>
      <template #cell-parent="{ ligne }">
        <IdLink :id="ligne['parent'] as string" />
      </template>
      <template #cell-statut="{ ligne }">
        <Pill
          :couleur="couleurStatutLot(ligne['statut'] as string)"
          :libelle="t(`lots.statut.${ligne['statut'] as string}`)"
        />
      </template>
    </Tableau>
  </Carte>
</template>

<style scoped>
.vide { margin: 0; color: var(--texte-secondaire); }
</style>
