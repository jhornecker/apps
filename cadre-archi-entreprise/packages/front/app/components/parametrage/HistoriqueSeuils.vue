<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import { nomAffiche, type NomsApi } from '~/utils/personnes'
import type { CleSeuil, EcranSeuilsApi } from '~/utils/seuils'

/** Historique des seuils (qui, quand, ancienne et nouvelle valeur, motif), le plus récent en tête : rendu tel que le serveur l'ordonne. */
defineProps<{ historique: EcranSeuilsApi['historique']; noms?: NomsApi | undefined }>()
const { t, d } = useI18n()
const { nombre } = useFormat()
const valeur = (cle: CleSeuil, v: number | boolean): string =>
  typeof v === 'boolean' ? t(`parametrage.seuils.eol.${v ? 'activee' : 'desactivee'}`) : `${nombre(v)} ${t(`parametrage.seuils.champ.${cle}.unite`)}`
</script>

<template>
  <Carte :titre="t('parametrage.seuils.historique.titre')">
    <p class="aide">
      {{ t('parametrage.seuils.historique.aide') }}
    </p>
    <p v-if="historique.length === 0">
      {{ t('parametrage.seuils.historique.vide') }}
    </p>
    <ul class="def">
      <li
        v-for="h in historique"
        :key="h.le"
      >
        <span class="qui">{{ t('parametrage.seuils.historique.ligne', { le: d(new Date(h.le), 'heure'), par: nomAffiche(noms, h.par) }) }}</span>
        <span
          v-for="c in h.changements"
          :key="c.cle"
          class="changement"
        >{{ t('parametrage.seuils.historique.changement', { cle: t(`parametrage.seuils.champ.${c.cle}.libelle`), avant: valeur(c.cle, c.avant), apres: valeur(c.cle, c.apres) }) }}</span>
        <q v-if="h.motif">{{ h.motif }}</q>
      </li>
    </ul>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.5rem; color: var(--texte-secondaire); font-size: 0.84rem; }
.def { list-style: none; margin: 0; padding: 0; font-size: 0.85rem; }
.def li { display: grid; gap: 0.15rem; padding: 0.4rem 0; border-top: 1px solid var(--bordure); }
@media (max-width: 56.25rem) { .def li { grid-template-columns: minmax(0, 1fr); } }
.def li:first-child { border-top: 0; }
.qui { color: var(--texte-secondaire); font-size: 0.8rem; }
q { color: var(--texte-secondaire); font-style: italic; }
</style>
