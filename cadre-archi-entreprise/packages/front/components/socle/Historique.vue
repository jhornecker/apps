<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { VersionApi } from '~/utils/fiches/types'

/** Liste des versions enregistrées d'un objet (présentation seule : les données arrivent par props). */
const props = defineProps<{ versions: readonly VersionApi[] }>()
/** L'API rend les versions de la plus ancienne à la plus récente ; on affiche la plus récente d'abord. */
const recentes = computed(() => [...props.versions].reverse())
const { t } = useI18n()
const { date } = useFormat()
</script>

<template>
  <EtatVide
    v-if="versions.length === 0"
    :titre="t('fiche.historique.aucun_titre')"
    :texte="t('fiche.historique.aucun_texte')"
  />
  <ol
    v-else
    class="versions"
  >
    <li
      v-for="v in recentes"
      :key="v.ref"
    >
      <span class="quand">{{ t('fiche.historique.version', { date: date(v.date.slice(0, 10), 'long') }) }}</span>
      <span class="qui">{{ t('fiche.historique.par', { auteur: v.auteur }) }}</span>
      <Pill
        v-if="v.horsApplication"
        :libelle="t('fiche.historique.hors_application')"
        couleur="attente"
      />
    </li>
  </ol>
</template>

<style scoped>
.versions { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.1rem; }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; padding: 0.6rem 0; border-bottom: 1px solid var(--bordure); }
.quand { font-weight: 600; }
.qui { color: var(--texte-secondaire); }
</style>
