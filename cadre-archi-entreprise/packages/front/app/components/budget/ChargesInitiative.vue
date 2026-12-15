<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { ComplementsInitiativeApi, MontantsInitiativeApi } from '~/utils/budget'

/**
 * Charge interne et charge transverse de l'initiative (maquette 31). La charge interne est ce que l'initiative consomme de la capacité
 * de son portefeuille ; la charge transverse est imputée en structure (aucun euro ajouté). Les chiffres et le regroupement des lignes
 * viennent de l'API : architecture, sécurité et les fonctions surchargées ont leur ligne, les autres sont groupées tant qu'elles sont aux
 * valeurs de l'exercice. « Détailler » montre une ligne par fonction, où le % se surcharge pour cette initiative (vider le champ
 * rétablit celui de l'exercice) : `surcharger` annonce le code et le nouveau % (`null` : rétablir).
 */
const props = defineProps<{ montants: MontantsInitiativeApi; complements: ComplementsInitiativeApi; annee: number; libelle: string; modifiable: boolean }>()
const emit = defineEmits<{ surcharger: [code: string, pourcentage: number | null] }>()
const { t, te } = useI18n()
const { formaterK, formaterMontantK, formaterNombre } = useFormatBudget()
const k = (v: number): string => formaterK(v)
const charge = computed(() => props.complements.chargeExercice)
const fonction = (code: string): string => (te(`budget.transverse.${code}`) ? t(`budget.transverse.${code}`) : code)
const surchargees = computed(() => props.complements.transverses.filter((l) => l.surcharge).map((l) => fonction(l.code)).join(', '))
const saisir = (code: string, v: number | string | null): void => emit('surcharger', code, v === null ? null : Number(v))

const detaille = ref(false)
const regroupe = computed(() => props.complements.transversesAffichees.some((g) => g.codes.length > 1))
const nom = (codes: readonly string[]): string => codes.map(fonction).join(' · ')
const lignes = computed(() => [
  ...(detaille.value
    ? props.complements.transverses.map((l) => ({ cle: l.code, codes: [l.code], pourcentage: l.pourcentage, euros: l.euros, jh: l.jh, total: false }))
    : props.complements.transversesAffichees.map((g) => ({ cle: g.codes.join('+'), codes: g.codes, pourcentage: g.pourcentage, euros: g.euros, jh: g.jh, total: false }))),
  { cle: 'total', codes: [] as readonly string[], ...props.complements.totalTransverses, total: true },
])
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'fonction', libelle: t('budget.initiative.transverse_fonction'), tri: false, filtre: false },
  { cle: 'pourcentage', libelle: t('budget.initiative.transverse_pct'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'euros', libelle: t('budget.initiative.transverse_k'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'jh', libelle: t('budget.initiative.transverse_jh'), tri: false, filtre: false, aligne: 'droite' },
])
const classeLigne = (l: Readonly<Record<string, unknown>>): string | undefined => (l['total'] === true ? 'total' : undefined)
/** Une ligne d'une seule fonction se surcharge ; un groupe se détaille d'abord. */
const seule = (l: Readonly<Record<string, unknown>>): boolean => (l['codes'] as readonly string[]).length === 1
</script>

<template>
  <div class="deuxcol">
    <Carte :titre="t('budget.initiative.charge_interne')">
      <template #action>
        <small class="aide">{{ t(complements.tjOrigine === 'equipe' ? 'budget.initiative.charge_interne_aide_equipe' : 'budget.initiative.charge_interne_aide', { portefeuille: libelle, tj: formaterNombre(complements.tj, 0), jours: formaterNombre(complements.joursProductifsTrimestre, 0) }) }}</small>
      </template>
      <dl class="calcul">
        <dt>{{ t('budget.initiative.charge_internes') }}</dt>
        <dd data-testid="charge-euros">
          {{ t('budget.initiative.charge_euros', { interne: k(complements.composition.interne), accompagnement: k(complements.composition.accompagnement), total: formaterMontantK(complements.chargeInterne.euros) }) }}
        </dd>
        <dt>{{ t('budget.initiative.charge_tj') }}</dt>
        <dd>{{ t('budget.initiative.charge_jh_total', { jh: formaterNombre(complements.chargeInterne.jh, 0) }) }}</dd>
        <dt>{{ t('budget.initiative.charge_part', { annee }) }}</dt>
        <dd data-testid="charge-exercice">
          {{ formaterNombre(charge.jh, 0) }} {{ t('budget.unite.jh') }}
        </dd>
        <dt class="total">
          {{ t('budget.initiative.charge_trimestre', { annee }) }}
        </dt>
        <dd
          class="total"
          data-testid="charge-trimestre"
        >
          {{ charge.pic.etp === undefined ? t('budget.initiative.charge_trimestre_valeur', { jh: formaterNombre(charge.pic.jh, 0) }) : t('budget.initiative.charge_trimestre_etp', { jh: formaterNombre(charge.pic.jh, 0), etp: formaterNombre(charge.pic.etp, 1) }) }}
        </dd>
      </dl>
      <p class="aide note">
        {{ t('budget.initiative.charge_run_note') }}
      </p>
    </Carte>
    <Carte :titre="t('budget.initiative.transverse')">
      <template #action>
        <small class="aide">{{ t('budget.initiative.transverse_aide') }}</small>
      </template>
      <Tableau
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="cle"
        :classe-ligne="classeLigne"
        dense
      >
        <template #cell-fonction="{ ligne }">
          <strong v-if="ligne['total'] === true">{{ t('budget.initiative.transverse_total') }}</strong>
          <span
            v-else
            :data-fonction="(ligne['codes'] as string[]).join('+')"
          >{{ nom(ligne['codes'] as string[]) }}</span>
        </template>
        <template #cell-pourcentage="{ ligne }">
          <ChampSaisie
            v-if="ligne['total'] !== true && seule(ligne)"
            :model-value="(ligne['pourcentage'] as number)"
            :modifiable="modifiable"
            :etiquette="t('budget.initiative.transverse_pct_libelle', { fonction: nom(ligne['codes'] as string[]) })"
            :largeur="3"
            effacable
            @valider="saisir((ligne['codes'] as string[])[0] ?? '', $event)"
          />
          <template v-else>
            {{ ligne['pourcentage'] }}
          </template>
        </template>
        <template #cell-euros="{ ligne }">
          {{ k(ligne['euros'] as number) }}
        </template>
        <template #cell-jh="{ ligne }">
          {{ formaterNombre(ligne['jh'] as number, 0) }}
        </template>
      </Tableau>
      <p
        v-if="regroupe || detaille"
        class="detail"
      >
        <button
          type="button"
          class="lien"
          :aria-pressed="detaille"
          @click="detaille = !detaille"
        >
          {{ detaille ? t('budget.initiative.transverse_regrouper') : t('budget.initiative.transverse_detailler') }}
        </button>
      </p>
      <p
        class="aide note"
        data-testid="charge-transverse-note"
      >
        <template v-if="surchargees !== ''">
          {{ t('budget.initiative.transverse_surcharge', { liste: surchargees }) }}
        </template>
        {{ t('budget.initiative.transverse_note', { base: formaterMontantK(montants.coutTotalAlloue) }) }}
      </p>
    </Carte>
  </div>
</template>

<style scoped>
.deuxcol { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 28rem), 1fr)); gap: 1.1rem; align-items: start; }
.aide { color: var(--texte-secondaire); font-size: 0.82rem; }
.calcul { display: grid; grid-template-columns: 1fr auto; gap: 0.4rem 1rem; margin: 0; padding: 0.8rem 1rem; background: var(--surface-douce); border-radius: var(--rayon); font-variant-numeric: tabular-nums; }
.calcul dt, .calcul dd { margin: 0; }
.calcul dd { text-align: right; }
.total { font-weight: 700; border-top: 1px solid var(--bordure); padding-top: 0.4rem; }
.note { margin: 0.75rem 0 0; }
.detail { margin: 0.5rem 0 0; font-size: 0.84rem; }
.lien { font: inherit; padding: 0; border: 0; background: none; color: var(--couleur-accent); cursor: pointer; text-decoration: underline; }
</style>
