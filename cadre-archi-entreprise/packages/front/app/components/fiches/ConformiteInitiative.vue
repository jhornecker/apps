<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import type { FicheVue, SectionVue } from '~/utils/fiches/types'
import PastillesDepliables, { type PastilleDepliable } from './PastillesDepliables.vue'

/**
 * Conformité d'une initiative (UX-E20), réutilisable : trois pastilles dépliables (règles évaluées, non-conformités ouvertes, applications
 * touchées) lues sur les liens de la fiche déjà chargée. Affichage seul : rattacher ou détacher se fait dans « Ce que touche » de la Synthèse.
 */
const props = defineProps<{ fiche: FicheVue }>()
const { t } = useI18n()
const section = (cle: string): SectionVue | undefined => props.fiche.sections.find((s) => s.cle === cle)
const lignes = (cle: string) => section(cle)?.lignes ?? []
const ncOuvertes = computed(() => lignes('entrant_concerne_nc').filter((l) => l.statut === 'ouverte'))
const pastilles = computed<readonly PastilleDepliable[]>(() => [
  { cle: 'sortant_evaluee_sur', libelle: t('fiche_archi.conformite.regles', { n: lignes('sortant_evaluee_sur').length }, lignes('sortant_evaluee_sur').length) },
  { cle: 'entrant_concerne_nc', libelle: t('fiche_archi.conformite.nc', { n: ncOuvertes.value.length }, ncOuvertes.value.length) },
  { cle: 'sortant_touche', libelle: t('fiche_archi.conformite.applications', { n: lignes('sortant_touche').length }, lignes('sortant_touche').length) },
])
const listeDe = (cle: string) => (cle === 'entrant_concerne_nc' ? ncOuvertes.value : lignes(cle))
</script>

<template>
  <Carte :titre="t('fiche_archi.conformite.titre')">
    <PastillesDepliables
      :titre="t('fiche_archi.conformite.titre')"
      class="conformite"
      :pastilles="pastilles"
    >
      <template #liste="{ cle }">
        <ul
          v-if="listeDe(cle).length > 0"
          class="liste"
        >
          <li
            v-for="l in listeDe(cle)"
            :key="l.id"
          >
            <IdLink :id="l.id" /> {{ l.titre }}
            <Pill
              v-if="l.type !== undefined && l.statut !== null"
              :type="l.type"
              :code="l.statut"
            />
          </li>
        </ul>
        <p
          v-else
          class="vide"
        >
          {{ t('fiche_archi.conformite.vide') }}
        </p>
      </template>
    </PastillesDepliables>
  </Carte>
</template>

<style scoped>
.conformite { border: 0; padding: 0; background: none; }
.conformite :deep(h2) { display: none; }
.liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
.vide { margin: 0; color: var(--texte-secondaire); }
</style>
