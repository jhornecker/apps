<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Colonne } from '~/components/socle/Tableau.vue'
import type { ApercuSeuilsApi } from '~/utils/seuils'

/** « Effet sur le parc avant d'enregistrer » : décomptes rendus par le serveur pour les seuils enregistrés et pour la saisie. */
defineProps<{ apercu: ApercuSeuilsApi | null }>()
const { t } = useI18n()
const CLES = ['haute', 'moyenne', 'basse', 'sansPriorite', 'aRevoir', 'finProche'] as const
const colonnes = computed<Colonne[]>(() => [
  { cle: 'indicateur', libelle: t('parametrage.seuils.effet.colonne'), entete: true },
  { cle: 'actuel', libelle: t('parametrage.seuils.effet.actuel'), aligne: 'droite' },
  { cle: 'apres', libelle: t('parametrage.seuils.effet.apres'), aligne: 'droite' },
])
const lignes = (a: ApercuSeuilsApi) => CLES.map((c) => ({
  cle: c, indicateur: t(`parametrage.seuils.effet.${c}`), actuel: a.actuel[c],
  apres: a.apercu === null ? t('technologie.ecran.source.vide') : a.apercu[c], change: a.apercu !== null && a.apercu[c] !== a.actuel[c],
}))
</script>

<template>
  <Carte :titre="t('parametrage.seuils.effet.titre')">
    <Tableau
      v-if="apercu"
      :colonnes="colonnes"
      :lignes="lignes(apercu)"
      cle-ligne="cle"
      :classe-ligne="(l) => (l['change'] ? 'change' : undefined)"
      dense
    >
      <template #cell-apres="{ ligne }">
        <span :data-cle="ligne['cle']">{{ ligne['apres'] }}</span>
      </template>
    </Tableau>
    <Chargement v-else />
  </Carte>
</template>

<style scoped>
:deep(tr.change td:last-child) { font-weight: 700; color: var(--couleur-accent); }
</style>
