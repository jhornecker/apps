<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PastillesDepliables, { type PastilleDepliable } from './PastillesDepliables.vue'
import IdLink from '~/components/socle/IdLink.vue'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * « Ce que touche la décision » d'une décision d'arbitrage (même présentation que la porte) : initiatives concernées et séance, lues dans les liens
 * `decide_pour` et `inscrit_a` de la fiche. Aucun calcul : le front ne fait que ranger ce que la fiche contient.
 */
const props = defineProps<{ fiche: FicheVue }>()
const { t } = useI18n()
const liens = computed(() => (Array.isArray(props.fiche.brut['liens']) ? (props.fiche.brut['liens'] as { type?: string; cible?: string }[]) : []))
const cibles = (type: string): string[] => liens.value.filter((l) => l.type === type && typeof l.cible === 'string').map((l) => l.cible as string)
const initiatives = computed(() => cibles('decide_pour'))
const seances = computed(() => cibles('inscrit_a'))
const pastilles = computed<readonly PastilleDepliable[]>(() => [
  { cle: 'initiatives', libelle: t('revue.decision.initiatives_n', { n: initiatives.value.length }, initiatives.value.length), vide: initiatives.value.length === 0 },
  { cle: 'seance', libelle: t('revue.decision.seance_un'), vide: seances.value.length === 0 },
])
</script>

<template>
  <PastillesDepliables
    :titre="t('revue.decision.touche')"
    :pastilles="pastilles"
  >
    <template #liste="{ cle }">
      <ul v-if="cle === 'initiatives'">
        <li
          v-for="i in initiatives"
          :key="i"
        >
          <IdLink :id="i" />
        </li>
      </ul>
      <p v-else-if="seances.length > 0">
        <IdLink :id="seances[0]!" />
      </p>
      <p v-else>
        {{ t('revue.decision.pas_de_seance') }}
      </p>
    </template>
  </PastillesDepliables>
</template>
