<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import { lienFiche } from '~/utils/ids'
import { couleurStatutLot } from '~/utils/lots'

/** Vue « lots » des listes de pilotage : tous les lots de toutes les initiatives, avec leur initiative et leur statut. */
type LigneLot = { id: string; parent: string; titre: string; statut: string }
const { t } = useI18n()
const api = useApi()
const lots = ref<readonly LigneLot[]>([])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    lots.value = await api.lire<LigneLot[]>('lots')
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
    <table v-else>
      <thead>
        <tr>
          <th scope="col">
            {{ t('lots.colonne.id') }}
          </th>
          <th scope="col">
            {{ t('lots.colonne.titre') }}
          </th>
          <th scope="col">
            {{ t('lots.liste.parent') }}
          </th>
          <th scope="col">
            {{ t('lots.colonne.statut') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="l in lots"
          :key="l.id"
        >
          <th scope="row">
            <a :href="`${lienFiche(l.parent)}`">{{ l.id }}</a>
          </th>
          <td>{{ l.titre }}</td>
          <td><IdLink :id="l.parent" /></td>
          <td>
            <Pill
              :couleur="couleurStatutLot(l.statut)"
              :libelle="t(`lots.statut.${l.statut}`)"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </Carte>
</template>

<style scoped>
.vide { margin: 0; color: var(--texte-secondaire); }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--bordure); }
thead th { color: var(--texte-secondaire); font-weight: 600; }
tbody th { font-weight: 400; }
</style>
