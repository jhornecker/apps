<script setup lang="ts">
import type { ChampsParametresExercice, SaisieExercice } from '~/api/budget.types'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LectureExerciceApi } from '~/utils/budget'

/**
 * Capacité interne par portefeuille (maquette 30, extension Capacité) : TJ (vide = TJ global repris, en gris) et ETP saisissables ;
 * capacité en j/h par an et par trimestre, équivalent en k€ et totaux calculés par le serveur. Sans l'extension Capacité,
 * l'API ne renvoie aucun ETP : la page n'affiche pas cette carte.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ saisir: SaisieExercice }>()
const { t } = useI18n()
const { formaterK, formaterNombre } = useFormatBudget()
const vide = (): string => t('socle.cellule.vide')

const lignes = computed(() => [
  ...props.lecture.synthese.portefeuilles.map((p) => ({
    cle: p.portefeuille,
    total: false,
    portefeuille: p.portefeuille,
    tjEffectif: p.tjEffectif,
    capaciteEtp: p.capaciteEtp,
    tjPropre: props.lecture.exercice.portefeuilles.find((x) => x.portefeuille === p.portefeuille)?.tj ?? null,
    calcule: props.lecture.complements.portefeuilles[p.portefeuille],
  })),
  ...(props.lecture.complements.capacite ? [{ cle: 'total', total: true }] : []),
])
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'portefeuille', libelle: t('budget.param.portefeuille'), tri: false, filtre: false },
  { cle: 'tj', libelle: t('budget.param.tj'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'etp', libelle: t('budget.param.etp'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'jh', libelle: t('budget.param.capacite_jh_an'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'trimestre', libelle: t('budget.param.capacite_trimestre'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'euros', libelle: t('budget.param.capacite_euros'), tri: false, filtre: false, aligne: 'droite' },
])
const classeLigne = (l: Readonly<Record<string, unknown>>): string | undefined => (l['total'] === true ? 'total' : undefined)
const calcule = (l: Readonly<Record<string, unknown>>): NonNullable<LectureExerciceApi['complements']['portefeuilles'][string]> | undefined =>
  l['calcule'] as LectureExerciceApi['complements']['portefeuilles'][string] | undefined
const saisirPortefeuille = (portefeuille: string, champ: 'tj', v: number | string | null): void =>
  emit('saisir', 'definirParametresPortefeuilleExercice', { portefeuille, [champ]: v === null ? null : Number(v) })
const saisirExercice = (champ: 'tjInterne' | 'joursProductifsEtpAn', v: number | string | null): void => {
  if (v !== null) emit('saisir', 'definirParametresExercice', { [champ]: Number(v) } as ChampsParametresExercice)
}
</script>

<template>
  <Carte :titre="t('budget.param.capacite_titre')">
    <template #action>
      <span class="globaux aide">
        <span>{{ t('budget.param.tj_global') }}</span>
        <ChampSaisie
          :model-value="lecture.exercice.tjInterne"
          :modifiable="modifiable"
          :etiquette="t('budget.param.tj_global')"
          :largeur="5"
          @valider="saisirExercice('tjInterne', $event)"
        />
        <span>{{ t('budget.unite.euros') }} · {{ t('budget.param.jours_productifs') }}</span>
        <ChampSaisie
          :model-value="lecture.exercice.joursProductifsEtpAn"
          :modifiable="modifiable"
          :etiquette="t('budget.param.jours_productifs')"
          :largeur="4"
          @valider="saisirExercice('joursProductifsEtpAn', $event)"
        />
      </span>
    </template>
    <p class="aide intro">
      {{ t('budget.param.capacite_aide') }}
    </p>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      :classe-ligne="classeLigne"
      dense
    >
      <template #cell-portefeuille="{ ligne }">
        <template v-if="ligne['total'] !== true">
          {{ libelle(ligne['portefeuille'] as string) }}
        </template>
        <template v-else>
          {{ t('budget.param.total') }}
        </template>
      </template>
      <template #cell-tj="{ ligne }">
        <ChampSaisie
          v-if="ligne['total'] !== true"
          :model-value="(ligne['tjPropre'] as number | null)"
          :modifiable="modifiable"
          :etiquette="`${t('budget.param.tj')} · ${libelle(ligne['portefeuille'] as string)}`"
          :repli="String(ligne['tjEffectif'])"
          :largeur="5"
          effacable
          @valider="saisirPortefeuille(ligne['portefeuille'] as string, 'tj', $event)"
        />
      </template>
      <template #cell-etp="{ ligne }">
        <!-- Les ETP viennent des équipes du portefeuille (Paramétrage) : le serveur rend la capacité staffée moyenne sur l'exercice. -->
        <span
          v-if="ligne['total'] !== true"
          :title="t('budget.param.etp_equipes')"
          data-testid="etp-lecture"
        >{{ ligne['capaciteEtp'] === null || ligne['capaciteEtp'] === undefined ? vide() : formaterNombre(ligne['capaciteEtp'] as number) }}</span>
        <template v-else-if="lecture.complements.capacite">
          {{ formaterNombre(lecture.complements.capacite.etp) }}
        </template>
      </template>
      <template #cell-jh="{ ligne }">
        <template v-if="ligne['total'] === true">
          {{ lecture.complements.capacite ? formaterNombre(lecture.complements.capacite.jh, 0) : vide() }}
        </template>
        <template v-else>
          {{ calcule(ligne)?.capaciteJh === undefined ? vide() : formaterNombre(calcule(ligne)?.capaciteJh ?? 0, 0) }}
        </template>
      </template>
      <template #cell-trimestre="{ ligne }">
        <template v-if="ligne['total'] === true">
          {{ lecture.complements.capacite ? formaterNombre(lecture.complements.capacite.jhTrimestre, 0) : vide() }}
        </template>
        <template v-else>
          {{ calcule(ligne)?.capaciteJhTrimestre === undefined ? vide() : formaterNombre(calcule(ligne)?.capaciteJhTrimestre ?? 0, 0) }}
        </template>
      </template>
      <template #cell-euros="{ ligne }">
        <template v-if="ligne['total'] === true">
          {{ lecture.complements.capacite ? formaterK(lecture.complements.capacite.euros) : vide() }}
        </template>
        <template v-else>
          {{ calcule(ligne)?.capaciteEuros === undefined ? vide() : formaterK(calcule(ligne)?.capaciteEuros ?? 0) }}
        </template>
      </template>
    </Tableau>
    <p class="aide note">
      {{ t('budget.param.capacite_note') }}
    </p>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
.globaux { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; justify-content: flex-end; }
.intro { margin: 0 0 0.75rem; }
.note { margin: 0.75rem 0 0; }
</style>
