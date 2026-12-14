<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import EnjeuxGroupes from '~/components/idees/EnjeuxGroupes.vue'
import type { CarteInitiative } from '~/composables/useCartesInitiatives'
import { useFormat } from '~/composables/useFormat'

/** Une initiative d'un couple de doublons possibles : identifiant, statut, titre, portefeuille et sponsor, budget, date, applications et enjeux. */
defineProps<{ id: string; carte: CarteInitiative | undefined; retenue: boolean }>()
const { t } = useI18n()
const { nombre, echeance } = useFormat()
const NBSP = ' '
const kEuros = (n: number | null): string => (n === null ? t('rapprochement.initiatives.non_renseigne') : `${nombre(Math.round(n / 1000))}${NBSP}k€`)
const dateTexte = (d: string | null): string => (d === null ? t('rapprochement.initiatives.non_renseigne') : echeance(d))
</script>

<template>
  <article
    class="init"
    :class="{ retenue }"
  >
    <p class="ident">
      <IdLink
        :id="id"
        en-ligne
      /> <Pill
        v-if="carte"
        type="initiative"
        :code="carte.statut"
      />
    </p>
    <Chargement v-if="!carte" />
    <template v-else>
      <h3>{{ carte.titre }}</h3>
      <p class="note">
        {{ carte.portefeuille }} · {{ t('rapprochement.initiatives.sponsor', { sponsor: carte.sponsor }) }}
      </p>
      <p class="note">
        {{ t('rapprochement.initiatives.budget', { montant: kEuros(carte.budget) }) }}
        · {{ t('rapprochement.initiatives.date', { date: dateTexte(carte.date) }) }}
      </p>
      <p class="note">
        {{ t('rapprochement.initiatives.applications', { liste: carte.applications.join(', ') || t('rapprochement.initiatives.aucune') }) }}
      </p>
      <EnjeuxGroupes :ids="carte.enjeux" />
    </template>
  </article>
</template>

<style scoped>
.init { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.init.retenue { border: 2px solid var(--statut-conforme); }
.ident { margin: 0; font-size: 0.85rem; }
h3 { margin: 0.4rem 0; font-size: 1.05rem; }
.note { margin: 0.15rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
