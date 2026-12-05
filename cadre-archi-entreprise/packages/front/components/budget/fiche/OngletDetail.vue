<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import OngletBudget from '~/components/budget/OngletBudget.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { FicheArbitrageApi } from '~/utils/fiche-arbitrage'
import { couleurStatutLot } from '~/utils/lots'

/**
 * Détail de la fiche d'arbitrage (UX-E04-F07, V7-2) : l'onglet Budget de l'initiative (F02) monté tel quel, sur l'exercice de la fiche et sans sa propre
 * bascule de mode (elle est dans l'en-tête de la fiche), puis les lots en lecture seule. Chaque écriture prévient la fiche (`modifie`).
 */
defineProps<{ id: string; exercice: string; lots: FicheArbitrageApi['lots']; /** `droits.chiffrage` de la fiche : faux (exercice clos, pas de rôle) = aucune saisie dans l'onglet. */ chiffrage: boolean }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const colonnes: readonly Colonne[] = [
  { cle: 'id', libelle: t('lots.colonne.id'), entete: true },
  { cle: 'titre', libelle: t('lots.colonne.titre') },
  { cle: 'statut', libelle: t('lots.colonne.statut') },
  { cle: 'duree', libelle: t('budget.grille.colonne.duree') },
]
</script>

<template>
  <div class="detail">
    <OngletBudget
      :id="id"
      :exercice-id="exercice"
      sans-bascule
      tiroir
      :modifiable="chiffrage"
      @change="emit('modifie')"
    />
    <section
      class="lots"
      data-testid="fiche-lots"
    >
      <h4>{{ t('budget.fiche.lots') }}</h4>
      <p
        v-if="lots.length === 0"
        class="discret"
      >
        {{ t('budget.fiche.aucun_lot') }}
      </p>
      <Tableau
        v-else
        :colonnes="colonnes"
        :lignes="lots.map((l) => ({ ...l }))"
        cle-ligne="id"
        lisible
        dense
      >
        <template #cell-statut="{ ligne }">
          <Pill
            :couleur="couleurStatutLot(String(ligne['statut']))"
            :libelle="t(`lots.statut.${String(ligne['statut'])}`)"
          />
        </template>
        <template #cell-duree="{ ligne }">
          {{ ligne['dureeTrimestres'] === null ? '—' : t('budget.fiche.lot_duree', { n: Number(ligne['dureeTrimestres']) }) }}
        </template>
      </Tableau>
    </section>
  </div>
</template>

<style scoped>
.detail { display: grid; gap: 1.1rem; min-width: 0; }
.lots h4 { margin: 0 0 0.4rem; }
.discret { margin: 0; color: var(--texte-secondaire); }
</style>
