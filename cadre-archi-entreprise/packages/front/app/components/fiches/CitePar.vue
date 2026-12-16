<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import type { GroupeCiteVue } from '~/utils/fiches/types'

/** « Cité par » : les liens entrants que la configuration ne détaille pas, groupés par type de source. */
defineProps<{ groupes: readonly GroupeCiteVue[] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
</script>

<template>
  <Carte :titre="t('fiche.cite_par.titre')">
    <p
      v-if="groupes.length === 0"
      class="aucun"
    >
      {{ t('fiche.cite_par.aucun') }}
    </p>
    <section
      v-for="g in groupes"
      :key="g.type"
      class="groupe"
    >
      <h3>{{ t(`fiche.type_pluriel.${g.type}`) }}</h3>
      <ul>
        <li
          v-for="l in g.lignes"
          :key="l.id"
        >
          <IdLink :id="l.id" />
          <span>{{ l.titre }}</span>
          <MenuStatut
            v-if="l.statut && l.type"
            :id="l.id"
            :type="l.type"
            :statut="l.statut"
            :atteignables="l.atteignables"
            @change="emit('change')"
          />
        </li>
      </ul>
    </section>
  </Carte>
</template>

<style scoped>
.aucun { margin: 0; color: var(--texte-secondaire); }
h3 { margin: 0.75rem 0 0.4rem; font-size: 0.8125rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
</style>
