<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import { couleurEtat, pourcentage, type ConsolidationApi } from '~/utils/lots'
import { couleurNiveauAlerte } from '~/utils/statuts'

/** Consolidation calculée par le serveur (étape, état d'exécution, avancement, période, pire alerte) : lecture seule. */
defineProps<{ conso: ConsolidationApi; etape: string }>()
const { t } = useI18n()
const periodeTexte = (p: { debut: string; fin: string } | null): string => (p === null ? '' : t('lots.periode_valeur', { debut: p.debut, fin: p.fin }))
</script>

<template>
  <Carte :titre="t('lots.consolidation.titre')">
    <dl class="conso">
      <dt>{{ t('lots.consolidation.etape') }}</dt>
      <dd>
        <Pill
          type="initiative"
          :code="etape"
        />
      </dd>
      <dt>{{ t('lots.consolidation.etat') }}</dt>
      <dd>
        <Pill
          :couleur="couleurEtat(conso.etat)"
          :libelle="t(`lots.etat.${conso.etat}`)"
        />
      </dd>
      <dt>{{ t('lots.consolidation.avancement') }}</dt>
      <dd>
        <template v-if="conso.avancement.total > 0">
          {{ t('lots.avancement', { livres: conso.avancement.livres, total: conso.avancement.total }) }}
          <progress
            :value="conso.avancement.livres"
            :max="conso.avancement.total"
            :aria-label="t('lots.consolidation.avancement')"
          >
            {{ pourcentage(conso.avancement) }} %
          </progress>
        </template>
        <template v-else>
          {{ t('lots.avancement_vide') }}
        </template>
      </dd>
      <dt>{{ t('lots.consolidation.periode') }}</dt>
      <dd>{{ conso.periode ? periodeTexte(conso.periode) : t('lots.consolidation.periode_vide') }}</dd>
      <dt>{{ t('lots.consolidation.alerte') }}</dt>
      <dd>
        <Pill
          v-if="conso.alerte"
          :couleur="couleurNiveauAlerte(conso.alerte)"
          :libelle="t(`lots.alerte.${conso.alerte}`)"
        />
        <template v-else>
          {{ t('lots.consolidation.alerte_aucune') }}
        </template>
      </dd>
    </dl>
    <p
      v-if="conso.implicite"
      class="note"
    >
      {{ t('lots.implicite_note') }}
    </p>
  </Carte>
</template>

<style scoped>
.conso { display: grid; grid-template-columns: minmax(10rem, 14rem) 1fr; gap: 0.5rem 1.5rem; margin: 0; }
dt { color: var(--texte-secondaire); }
dd { margin: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
progress { width: 8rem; accent-color: var(--couleur-accent); }
.note { margin: 0.75rem 0 0; color: var(--texte-secondaire); }
</style>
