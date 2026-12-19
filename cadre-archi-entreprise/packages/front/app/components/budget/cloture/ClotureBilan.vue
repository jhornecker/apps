<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { ApercuClotureApi } from '~/utils/cloture-campagne'
import { trierAvecFixes, type Ligne, type Sens } from '~/utils/tableau'

/**
 * Bilan d'une campagne de période (UX-E04-F19) : base, retenu (build qui tombe dans la période) et écart par portefeuille, puis la période ; « figé au snapshot
 * final » une fois clôturée (le serveur le dit). Le motif de l'écart, facultatif, part avec la clôture (`v-model:motif`). Tout chiffre vient du serveur.
 */
const props = defineProps<{ apercu: ApercuClotureApi; portee: string; court: string; libelle: (code: string) => string; desactive: boolean }>()
const motif = defineModel<string>('motif', { required: true })
const { t } = useI18n()
const f = useFormatBudget()
const tri = ref<{ cle: string; sens: Sens } | null>(null)
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'nom', libelle: t('budget.param.portefeuille'), entete: true, tri: true },
  { cle: 'base', libelle: t('budget.cloture.colonne.base'), aligne: 'droite', tri: true },
  { cle: 'retenu', libelle: t('budget.cloture.colonne.retenu'), aligne: 'droite', tri: true },
  { cle: 'ecart', libelle: t('budget.cloture.colonne.ecart'), aide: t('definitions_budget.ecart_base'), aligne: 'droite', tri: true },
])
const lignes = computed<Ligne[]>(() => trierAvecFixes([
  ...props.apercu.bilan.portefeuilles.map((p) => ({ cle: p.portefeuille, nom: props.libelle(p.portefeuille), base: p.base, retenu: p.retenu, ecart: p.ecart, fixe: false })),
  { cle: '__total', nom: props.court, base: props.apercu.bilan.base, retenu: props.apercu.bilan.retenu, ecart: props.apercu.bilan.ecart, fixe: true },
], tri.value, (l) => l['fixe'] === true))
const k = (v: unknown): string => (typeof v === 'number' ? f.formaterK(v) : t('budget.roadmap.indefini'))
const aide = computed(() => t(props.apercu.fige ? 'budget.cloture.bilan.aide_fige' : 'budget.cloture.bilan.aide', { portee: props.portee, periode: props.court }))
</script>

<template>
  <Carte
    :titre="t('budget.cloture.bilan.titre')"
    data-testid="cloture-bilan"
  >
    <p class="aide">
      {{ aide }}
    </p>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      :tri-externe="tri"
      :classe-ligne="(l) => (l['fixe'] === true ? 'total' : undefined)"
      dense
      @trier="(x) => { tri = x }"
    >
      <template #cell-base="{ ligne: l }">
        {{ k(l['base']) }}
      </template>
      <template #cell-retenu="{ ligne: l }">
        {{ k(l['retenu']) }}
      </template>
      <template #cell-ecart="{ ligne: l }">
        <span :class="{ depasse: typeof l['ecart'] === 'number' && l['ecart'] > 0 }">{{ f.ecartK(typeof l['ecart'] === 'number' ? l['ecart'] : null) }}</span>
      </template>
    </Tableau>
    <div class="motif">
      <label for="cloture-motif">{{ t('budget.cloture.motif.libelle') }}</label>
      <p class="aide">
        {{ t('budget.cloture.motif.aide') }}
      </p>
      <textarea
        id="cloture-motif"
        v-model="motif"
        rows="2"
        maxlength="4000"
        :disabled="desactive"
        data-testid="cloture-motif"
      />
    </div>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.5rem; font-size: 0.8125rem; color: var(--texte-secondaire); }
.depasse { color: var(--texte-ecart); font-weight: 600; }
:deep(tr.total) { font-weight: 600; }
.motif { display: grid; gap: 0.2rem; margin-top: 0.9rem; }
@media (max-width: 56.25rem) { .motif { grid-template-columns: minmax(0, 1fr); } }
.motif label { font-weight: 600; font-size: 0.875rem; }
.motif .aide { margin: 0; }
textarea { width: 100%; box-sizing: border-box; font: inherit; padding: 0.45rem 0.6rem; border: 1px solid var(--bordure-forte); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
</style>
