<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import EnteteBudget from '~/components/budget/EnteteBudget.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { ClotureAnnuelleApi } from '~/utils/cloture-campagne'
import { periodeDeCampagne } from '~/utils/grille-campagne'
import { trierAvecFixes, type Ligne, type Sens } from '~/utils/tableau'

/**
 * Bilan de l'exercice, à la clôture de l'annuelle (UX-E04-F19) : provisoire tant qu'une période est en cours, définitif ensuite (le serveur le dit) ; par
 * portefeuille enveloppe, retenu, atterrissage et écart, puis la réserve non affectée et l'exercice (lignes fixes en bas) ; les campagnes de période,
 * leur portée, leur état et la projection tracée à leur clôture (RG-VCL-07). Les deux tableaux se trient (RG-VCL-08). Tout chiffre vient du serveur.
 */
const props = defineProps<{ annuelle: ClotureAnnuelleApi; annee: number; libelle: (code: string) => string; cloturee?: boolean }>()
const { t } = useI18n()
const f = useFormatBudget()
const triPeriodes = ref<{ cle: string; sens: Sens } | null>(null)
const b = computed(() => props.annuelle.bilan)
const k = (v: unknown): string => (typeof v === 'number' ? f.formaterK(v) : t('budget.roadmap.indefini'))
const colonnesPeriodes = computed<readonly Colonne[]>(() => [
  { cle: 'nom', libelle: t('budget.cloture.annuelle.periode'), entete: true, tri: true },
  { cle: 'portee', libelle: t('budget.cloture.annuelle.portee'), tri: true },
  { cle: 'etat', libelle: t('budget.cloture.annuelle.etat'), tri: true },
  { cle: 'projection', libelle: t('budget.cloture.annuelle.projection'), aligne: 'droite', tri: true },
  { cle: 'atterrissage', libelle: t('budget.cloture.annuelle.atterrissage_alors'), aide: t('definitions_budget.atterrissage_alors'), aligne: 'droite', tri: true },
])
const lignesPeriodes = computed<Ligne[]>(() => trierAvecFixes(props.annuelle.periodes.map((p) => ({
  cle: p.campagne, nom: t('budget.arbitrer.nom', { periode: t(`budget.periode_campagne.${periodeDeCampagne(p.campagne) ?? 'annuelle'}`), annee: props.annee }),
  portee: p.portefeuilles.map((c) => props.libelle(c)).join(t('budget.cloture.annuelle.separateur')), etat: p.etat, projection: p.projection, atterrissage: p.atterrissage,
})), triPeriodes.value, () => false))
</script>

<template>
  <Carte
    :titre="t('budget.cloture.annuelle.bilan_titre', { annee })"
    data-testid="cloture-bilan-exercice"
  >
    <p class="aide">
      {{ t(annuelle.definitif ? (cloturee === true ? 'budget.cloture.annuelle.definitif' : 'budget.cloture.annuelle.pret') : 'budget.cloture.annuelle.provisoire') }}
    </p>
    <div
      class="lignes-bilan"
      data-testid="bilan-entetes"
    >
      <EnteteBudget
        v-for="e in b.entetes"
        :key="e.portefeuille"
        :entete="e.entete"
        :nom="libelle(e.portefeuille)"
      />
      <EnteteBudget
        v-if="b.reserve !== null"
        :entete="{ initiatives: 0, enveloppe: b.reserve.enveloppe, engage: 0, projete: 0, atterrissage: b.reserve.atterrissage ?? b.reserve.enveloppe, ecart: b.reserve.ecart }"
        :nom="t('budget.cloture.annuelle.reserve')"
        sans-initiatives
      />
      <EnteteBudget
        :entete="b.entete"
        :nom="t('budget.cloture.annuelle.exercice')"
        total
      />
    </div>
    <div
      v-if="lignesPeriodes.length > 0"
      class="periodes"
    >
      <Tableau
        :colonnes="colonnesPeriodes"
        :lignes="lignesPeriodes"
        cle-ligne="cle"
        :tri-externe="triPeriodes"
        dense
        @trier="(x) => { triPeriodes = x }"
      >
        <template #cell-etat="{ ligne: l }">
          <Pill
            :libelle="t(`budget.etat_campagne.${String(l['etat'])}`)"
            :couleur="l['etat'] === 'cloturee' ? 'conforme' : 'accent'"
          />
        </template>
        <template #cell-projection="{ ligne: l }">
          {{ k(l['projection']) }}
        </template>
        <template #cell-atterrissage="{ ligne: l }">
          {{ k(l['atterrissage']) }}
        </template>
      </Tableau>
    </div>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.5rem; font-size: 0.8125rem; color: var(--texte-secondaire); }
.periodes { margin-top: 1rem; min-width: 0; overflow-x: auto; }
</style>
