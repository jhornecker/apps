<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { DepreciationFicheApi } from '~/utils/fiches/types'
import { datesIsoEnTexte } from '~/utils/dates'
import { nomAffiche, type NomsApi } from '~/utils/personnes'

/**
 * UX-E42-F06 : bandeau de la fiche d'un enjeu déprécié (motif, auteur, date), servi par le serveur. Le statut « Déprécié » est la pastille de statut ;
 * le geste « Rétablir » est dans « Autres actions », quand le serveur le permet.
 */
defineProps<{ depreciation: DepreciationFicheApi; noms: NomsApi }>()
const { t } = useI18n()
</script>

<template>
  <section
    class="bandeau-deprecie"
    role="status"
    data-testid="bandeau-enjeu-deprecie"
  >
    <h2>{{ t('enjeux.depreciation.bandeau_titre') }}</h2>
    <p>{{ t('enjeux.depreciation.le', { date: datesIsoEnTexte(depreciation.le), par: nomAffiche(noms, depreciation.par), motif: depreciation.motif }) }}</p>
    <p class="aide">
      {{ t('enjeux.depreciation.bandeau_aide') }}
    </p>
  </section>
</template>

<style scoped>
.bandeau-deprecie { border-left: 3px solid var(--statut-brouillon); background: color-mix(in srgb, var(--statut-brouillon) 10%, var(--surface)); border-radius: var(--rayon-petit); padding: 0.6rem 0.9rem; }
.bandeau-deprecie h2 { margin: 0 0 0.3rem; font-size: 0.9rem; }
.bandeau-deprecie p { margin: 0; font-size: 0.88rem; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; margin-top: 0.25rem; }
</style>
