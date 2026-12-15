<script setup lang="ts">
import type { ChampsParametresExercice, LignePortefeuilleApi, SaisieExercice } from '~/api/budget.types'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LectureExerciceApi } from '~/utils/budget'
import type { TjmResoluApi } from '~/utils/tjm'

/**
 * Capacité interne par portefeuille (maquette 30, extension Capacité) : TJM interne et externe hérités du Paramétrage (UX-E34), avec leur origine ; ETP
 * des équipes ; capacité en j/h par an et par trimestre, équivalent en k€ et totaux calculés par le serveur. Sans l'extension Capacité,
 * l'API ne renvoie aucun ETP : la page n'affiche pas cette carte.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ saisir: SaisieExercice }>()
const { t } = useI18n()
const { formaterK, formaterNombre } = useFormatBudget()
const vide = (): string => t('socle.cellule.vide')
// UX-E34 : les TJM ne se saisissent plus dans l'exercice, ils sont hérités du Paramétrage (équipe, portefeuille, global) et résolus par le serveur.
const tjmDe = (l: Readonly<Record<string, unknown>>, n: 'interne' | 'externe'): TjmResoluApi | null => (l['tjm'] as LignePortefeuilleApi['tjm'])[n]
const origine = (v: TjmResoluApi | null): string => (v === null ? t('tjm.origine.aucune') : t(`tjm.origine.${v.origine}`))
const montantTjm = (v: TjmResoluApi | null): string => (v === null ? vide() : t('tjm.montant', { v: formaterNombre(v.valeur, 0) }))

const lignes = computed(() => [
  ...props.lecture.synthese.portefeuilles.map((p) => ({
    cle: p.portefeuille,
    total: false,
    portefeuille: p.portefeuille,
    tjm: p.tjm,
    capaciteEtp: p.capaciteEtp,
    calcule: props.lecture.complements.portefeuilles[p.portefeuille],
  })),
  ...(props.lecture.complements.capacite ? [{ cle: 'total', total: true }] : []),
])
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'portefeuille', libelle: t('budget.param.portefeuille'), tri: false, filtre: false },
  { cle: 'tj', libelle: t('tjm.exercice.col_interne'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'tje', libelle: t('tjm.exercice.col_externe'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'origine', libelle: t('tjm.exercice.col_origine'), tri: false, filtre: false },
  { cle: 'etp', libelle: t('budget.param.etp'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'jh', libelle: t('budget.param.capacite_jh_an'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'trimestre', libelle: t('budget.param.capacite_trimestre'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'euros', libelle: t('budget.param.capacite_euros'), tri: false, filtre: false, aligne: 'droite' },
])
const classeLigne = (l: Readonly<Record<string, unknown>>): string | undefined => (l['total'] === true ? 'total' : undefined)
const calcule = (l: Readonly<Record<string, unknown>>): NonNullable<LectureExerciceApi['complements']['portefeuilles'][string]> | undefined =>
  l['calcule'] as LectureExerciceApi['complements']['portefeuilles'][string] | undefined
/** « Hériter du Paramétrage » change les j/h et ETP de l'exercice : le geste passe par une confirmation, jamais un clic direct. */
const confirmation = ref(false)
const heriter = (): void => {
  confirmation.value = false
  emit('saisir', 'heriterTjmExercice', {})
}
const saisirExercice = (champ: 'joursProductifsEtpAn', v: number | string | null): void => {
  if (v !== null) emit('saisir', 'definirParametresExercice', { [champ]: Number(v) } as ChampsParametresExercice)
}
</script>

<template>
  <Carte :titre="t('budget.param.capacite_titre')">
    <template #action>
      <span class="globaux aide">
        <span>{{ t('budget.param.jours_productifs') }}</span>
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
    <p
      class="aide intro"
      data-testid="tjm-herite"
    >
      <strong>{{ t('tjm.exercice.titre') }}.</strong> {{ t('tjm.exercice.aide') }}
    </p>
    <p
      v-if="lecture.tjm.fige"
      class="aide intro"
      data-testid="tjm-fige"
    >
      {{ t(`tjm.exercice.fige_${lecture.tjm.raison ?? 'conversion'}`) }}
      <button
        v-if="lecture.tjm.peutHeriter && lecture.tjm.raison === 'conversion'"
        type="button"
        class="heriter"
        data-testid="tjm-heriter"
        @click="confirmation = true"
      >
        {{ t('tjm.exercice.heriter') }}
      </button>
    </p>
    <Dialogue
      v-if="confirmation"
      :titre="t('tjm.exercice.heriter_titre')"
      variante="popup"
      croix
      @ferme="confirmation = false"
    >
      <p data-testid="tjm-heriter-texte">
        {{ t('tjm.exercice.heriter_confirmation') }}
      </p>
      <template #pied>
        <button
          type="button"
          class="btn"
          data-testid="tjm-heriter-annuler"
          @click="confirmation = false"
        >
          {{ t('action.annuler') }}
        </button>
        <button
          type="button"
          class="btn primaire"
          data-testid="tjm-heriter-confirmer"
          @click="heriter"
        >
          {{ t('tjm.exercice.heriter') }}
        </button>
      </template>
    </Dialogue>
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
        <template v-if="ligne['total'] !== true">
          {{ montantTjm(tjmDe(ligne, 'interne')) }}
          <small class="origine">{{ origine(tjmDe(ligne, 'interne')) }}</small>
        </template>
      </template>
      <template #cell-tje="{ ligne }">
        <template v-if="ligne['total'] !== true">
          {{ montantTjm(tjmDe(ligne, 'externe')) }}
          <small class="origine">{{ origine(tjmDe(ligne, 'externe')) }}</small>
        </template>
      </template>
      <template #cell-origine="{ ligne }">
        <span
          v-if="ligne['total'] !== true"
          class="aide"
        >
          <NuxtLink :to="{ path: '/portefeuilles' }">{{ t('tjm.exercice.lien_portefeuille') }}</NuxtLink>
          ·
          <NuxtLink :to="{ path: '/parametrage' }">{{ t('tjm.exercice.lien_global') }}</NuxtLink>
        </span>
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
.origine { display: block; color: var(--texte-secondaire); font-size: 0.75rem; font-style: italic; }
.heriter { font: inherit; margin-left: 0.5rem; padding: 0.2rem 0.6rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure-controle); background: var(--surface); color: var(--texte); cursor: pointer; }
.note { margin: 0.75rem 0 0; }
</style>
