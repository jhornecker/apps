<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { sensEcartCampagne, type AtterrissageApi } from '~/utils/exercice-campagnes'
import GrapheAtterrissage from './GrapheAtterrissage.vue'

/** Atterrissage de l'exercice (F16, RG-VEX-04) : graphe cumulé et détail du calcul, chaque montant tel que le serveur le rend. */
const props = defineProps<{ annee: number; debutMois: number; atterrissage: AtterrissageApi; dernierTraite: number }>()
const { t } = useI18n()
const { formaterK, ecartK, partSignee } = useFormatBudget()
const a = computed(() => props.atterrissage)
const sens = computed(() => sensEcartCampagne(a.value.ecart))
</script>

<template>
  <Carte
    :titre="t('budget.exercice_campagnes.atterrissage.titre')"
    data-testid="carte-atterrissage"
  >
    <template
      v-if="a.ecart !== null"
      #action
    >
      <Pill
        :libelle="t('budget.exercice_campagnes.atterrissage.pastille', { ecart: ecartK(a.ecart), pourcent: partSignee(a.ecart, a.disponible) })"
        :couleur="sens === 'depasse' ? 'attente' : 'conforme'"
      />
    </template>
    <p class="m">
      {{ t('budget.exercice_campagnes.atterrissage.precision') }}
    </p>
    <div class="deuxcol">
      <GrapheAtterrissage
        v-if="a.disponible !== null && a.total !== null"
        :annee="annee"
        :debut-mois="debutMois"
        :disponible="a.disponible"
        :engage="a.engage"
        :total="a.total"
        :ecart="a.ecart"
        :dernier-traite="dernierTraite"
      />
      <p
        v-else
        class="m"
      >
        {{ t('budget.exercice_campagnes.atterrissage.sans_disponible') }}
      </p>
      <dl
        class="calc"
        data-testid="calcul-atterrissage"
      >
        <dt>{{ t('budget.exercice_campagnes.atterrissage.consomme') }}</dt><dd>{{ formaterK(a.engage) }}</dd>
        <dt>{{ t('budget.exercice_campagnes.atterrissage.non_traites') }}</dt><dd>{{ formaterK(a.restant) }}</dd>
        <template v-if="a.reserveComptee !== null">
          <dt>{{ t('budget.exercice_campagnes.atterrissage.reserve') }}</dt><dd>{{ formaterK(a.reserveComptee) }}</dd>
        </template>
        <template v-if="a.total !== null">
          <dt class="eg">
            {{ t('budget.exercice_campagnes.atterrissage.total') }}
          </dt><dd class="eg">
            {{ formaterK(a.total) }}
          </dd>
        </template>
        <template v-if="a.disponible !== null">
          <dt>{{ t('budget.exercice_campagnes.atterrissage.disponible') }}</dt><dd>{{ formaterK(a.disponible) }}</dd>
          <dt
            class="eg"
            :class="sens"
          >
            {{ t('budget.exercice_campagnes.atterrissage.ecart') }}
          </dt>
          <dd
            class="eg"
            :class="sens"
          >
            {{ ecartK(a.ecart) }}
          </dd>
        </template>
        <dt class="m">
          {{ t('budget.exercice_campagnes.atterrissage.projection') }}
        </dt><dd class="m">
          {{ formaterK(a.projection) }}
        </dd>
      </dl>
    </div>
  </Carte>
</template>

<style scoped>
.m { color: var(--texte-secondaire); font-size: 0.85rem; }
.deuxcol { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 1.25rem; align-items: center; }
.calc { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 1rem; margin: 0; font-size: 0.88rem; }
.calc dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
.eg { border-top: 1px solid var(--bordure); padding-top: 0.35rem; font-weight: 700; }
.depasse { color: var(--statut-ecart); }
.sous { color: var(--statut-conforme); }
@media (max-width: 760px) { .deuxcol { grid-template-columns: 1fr; } }
</style>
