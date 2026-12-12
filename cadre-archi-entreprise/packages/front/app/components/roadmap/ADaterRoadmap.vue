<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import type { ADaterApi } from '~/utils/roadmap'

/**
 * Carte « À dater » (UX-E12-L2, RG-RMP-09) : les initiatives sans date de démarrage, avec leur portefeuille et leur date souhaitée. Rien à écrire ici :
 * la date se pose dans la fiche. Sans initiative à dater, la carte n'est pas affichée.
 */
defineProps<{ initiatives: readonly ADaterApi[]; libellePortefeuille: (code: string) => string; libelleTrimestre: (t: string) => string }>()
const { t } = useI18n()
</script>

<template>
  <Carte
    v-if="initiatives.length > 0"
    :titre="t('roadmap.a_dater.titre')"
    data-testid="a-dater"
  >
    <p class="aide">
      {{ t('roadmap.a_dater.aide') }}
    </p>
    <ul>
      <li
        v-for="a in initiatives"
        :key="a.initiative"
      >
        <IdLink
          :id="a.initiative"
          :titre="a.titre"
          en-ligne
        />
        <span class="meta">{{ a.portefeuille === null ? t('roadmap.sans_portefeuille') : libellePortefeuille(a.portefeuille) }} · {{ a.dateSouhaitee === null ? t('roadmap.a_dater.sans_souhait') : t('roadmap.a_dater.souhaitee', { trimestre: libelleTrimestre(a.dateSouhaitee) }) }}</span>
      </li>
    </ul>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.82rem; }
ul { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
li { display: inline-flex; align-items: baseline; gap: 0.5rem; padding: 0.2rem 0.7rem; border-radius: 999px; background: var(--surface-douce); font-size: 0.82rem; }
.meta { color: var(--texte-secondaire); }
</style>
