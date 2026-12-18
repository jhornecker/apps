<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { AlerteLienApi } from '~/utils/fiches/types'
import { datesIsoEnTexte } from '~/utils/dates'
import { lienFiche } from '~/utils/ids'

/**
 * Alertes non bloquantes d'une fiche (UX-E42) : chaque lien vers un enjeu déprécié, « à remplacer ou retirer ». Calculées par le serveur à la
 * lecture ; ce composant ne fait que les montrer.
 */
defineProps<{ alertes: readonly AlerteLienApi[] }>()
const { t } = useI18n()
</script>

<template>
  <section
    v-if="alertes.length > 0"
    class="alertes-liens"
    role="status"
    data-testid="alertes-liens-deprecies"
  >
    <h2>{{ t('enjeux.alertes_liens.titre') }}</h2>
    <ul>
      <li
        v-for="a in alertes"
        :key="`${a.lien}-${a.cible}`"
      >
        <i18n-t
          keypath="enjeux.alertes_liens.ligne"
          tag="span"
          scope="global"
        >
          <template #cible>
            <NuxtLink
              :to="lienFiche(a.cible)"
              :title="a.cible"
            >{{ a.code === null ? a.titre : `${a.code} · ${a.titre}` }}</NuxtLink>
          </template>
          <template #date>
            {{ datesIsoEnTexte(a.depreciele) }}
          </template>
        </i18n-t>
        <span class="motif">{{ t('enjeux.alertes_liens.motif', { motif: a.motif }) }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.alertes-liens { border-left: 3px solid var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); border-radius: var(--rayon-petit); padding: 0.6rem 0.9rem; }
.alertes-liens h2 { margin: 0 0 0.35rem; font-size: 0.9rem; }
.alertes-liens ul { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.3rem; font-size: 0.88rem; }
.motif { display: block; color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
