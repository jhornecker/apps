<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'

/**
 * Lots par équipe et par trimestre (UX-E12-L2, RG-RMP-06) : le nombre de lots en cours, jamais une charge. Une ligne par équipe saisie, « Sans équipe » en
 * dernier (en discret) ; zéro rendu « · ». Les comptes sont ceux du serveur.
 */
const props = defineProps<{ equipes: readonly { equipe: string | null; trimestres: readonly number[] }[]; trimestres: readonly string[]; libelleTrimestre: (t: string) => string }>()
const { t } = useI18n()
const colonnes = computed<Colonne[]>(() => [
  { cle: 'equipe', libelle: t('roadmap.capacitaire.equipe'), entete: true, tri: false, filtre: false },
  ...props.trimestres.map((q) => ({ cle: q, libelle: props.libelleTrimestre(q), aligne: 'droite' as const, tri: false, filtre: false })),
])
const lignes = computed(() => props.equipes.map((e) => ({
  cle: e.equipe ?? '_',
  equipe: e.equipe ?? t('roadmap.lot.sans_equipe'),
  sans: e.equipe === null,
  ...Object.fromEntries(props.trimestres.map((q, i) => [q, e.trimestres[i] ?? 0])),
})))
</script>

<template>
  <p
    v-if="equipes.length === 0"
    class="vide"
  >
    {{ t('roadmap.capacitaire.vide') }}
  </p>
  <Tableau
    v-else
    :colonnes="colonnes"
    :lignes="lignes"
    cle-ligne="cle"
    lisible
    deborde
    :classe-ligne="(l) => (l['sans'] === true ? 'discrete' : undefined)"
    data-testid="lots-par-equipe"
  >
    <template
      v-for="q in trimestres"
      :key="q"
      #[`cell-${q}`]="{ ligne }"
    >
      {{ Number(ligne[q]) === 0 ? t('roadmap.capacitaire.zero') : ligne[q] }}
    </template>
  </Tableau>
</template>

<style scoped>
.vide { margin: 0; color: var(--texte-secondaire); }
:deep(.discrete) { color: var(--texte-secondaire); }
</style>
