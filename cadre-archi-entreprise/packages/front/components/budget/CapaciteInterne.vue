<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { formaterK, formaterNombre, type LectureExerciceApi } from '~/utils/budget'

/**
 * Capacité interne par portefeuille (maquette 30, extension Capacité) : TJ (vide = TJ global repris, en gris) et ETP saisissables ;
 * capacité en j/h par an et par trimestre, équivalent en k€ et totaux calculés par le serveur. Sans l'extension Capacité,
 * l'API ne renvoie aucun ETP : la page n'affiche pas cette carte.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ saisir: [commande: string, champs: Record<string, unknown>] }>()
const { t } = useI18n()
const lignes = computed(() =>
  props.lecture.synthese.portefeuilles.map((p) => ({
    ...p,
    tjPropre: props.lecture.exercice.portefeuilles.find((x) => x.portefeuille === p.portefeuille)?.tj ?? null,
    calcule: props.lecture.complements.portefeuilles[p.portefeuille],
  })),
)
const saisirPortefeuille = (portefeuille: string, champ: 'tj' | 'capaciteEtp', v: number | string | null): void =>
  emit('saisir', 'definirParametresPortefeuilleExercice', { portefeuille, [champ]: v })
const saisirExercice = (champ: 'tjInterne' | 'joursProductifsEtpAn', v: number | string | null): void => {
  if (v !== null) emit('saisir', 'definirParametresExercice', { [champ]: v })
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
    <div class="defile">
      <table class="tableau-lisible">
        <thead>
          <tr>
            <th scope="col">
              {{ t('budget.param.portefeuille') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.param.tj') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.param.etp') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.param.capacite_jh_an') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.param.capacite_trimestre') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.param.capacite_euros') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in lignes"
            :key="l.portefeuille"
            :data-portefeuille="l.portefeuille"
          >
            <th scope="row">
              {{ libelle(l.portefeuille) }}
            </th>
            <td class="n">
              <ChampSaisie
                :model-value="l.tjPropre"
                :modifiable="modifiable"
                :etiquette="`${t('budget.param.tj')} · ${libelle(l.portefeuille)}`"
                :repli="String(l.tjEffectif)"
                :largeur="5"
                effacable
                @valider="saisirPortefeuille(l.portefeuille, 'tj', $event)"
              />
            </td>
            <td class="n">
              <ChampSaisie
                :model-value="l.capaciteEtp"
                :modifiable="modifiable"
                :etiquette="`${t('budget.param.etp')} · ${libelle(l.portefeuille)}`"
                repli="—"
                :largeur="5"
                effacable
                @valider="saisirPortefeuille(l.portefeuille, 'capaciteEtp', $event)"
              />
            </td>
            <td class="n">
              {{ l.calcule?.capaciteJh === undefined ? t('socle.cellule.vide') : formaterNombre(l.calcule.capaciteJh, 0) }}
            </td>
            <td class="n">
              {{ l.calcule?.capaciteJhTrimestre === undefined ? t('socle.cellule.vide') : formaterNombre(l.calcule.capaciteJhTrimestre, 0) }}
            </td>
            <td class="n">
              {{ l.calcule?.capaciteEuros === undefined ? t('socle.cellule.vide') : formaterK(l.calcule.capaciteEuros) }}
            </td>
          </tr>
          <tr
            v-if="lecture.complements.capacite"
            class="tot"
          >
            <th scope="row">
              {{ t('budget.param.total') }}
            </th>
            <td />
            <td class="n">
              {{ formaterNombre(lecture.complements.capacite.etp) }}
            </td>
            <td class="n">
              {{ formaterNombre(lecture.complements.capacite.jh, 0) }}
            </td>
            <td class="n">
              {{ formaterNombre(lecture.complements.capacite.jhTrimestre, 0) }}
            </td>
            <td class="n">
              {{ formaterK(lecture.complements.capacite.euros) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="aide note">
      {{ t('budget.param.capacite_note') }}
    </p>
  </Carte>
</template>

<style scoped>
.defile { overflow-x: auto; }
.n { text-align: right; font-variant-numeric: tabular-nums; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
.globaux { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; justify-content: flex-end; }
.intro { margin: 0 0 0.75rem; }
.note { margin: 0.75rem 0 0; }
tr.tot > * { font-weight: 700; }
</style>
