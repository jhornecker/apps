<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { consommation, eurosVersK, formaterK, kVersEuros, type LectureExerciceApi } from '~/utils/budget'
import { teintePortefeuille } from '~/utils/roadmap'

/**
 * Enveloppes par portefeuille (maquette 30) : enveloppe saisissable (optionnelle), run nouveau et demandé calculés par le serveur, barre
 * de consommation du demandé dans la référence (l'enveloppe, ou la réserve sans enveloppe), total et réserve non affectée.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ saisir: [commande: string, champs: Record<string, unknown>] }>()
const { t } = useI18n()
const codes = computed(() => props.lecture.synthese.portefeuilles.map((p) => p.portefeuille))
const lignes = computed(() =>
  props.lecture.synthese.portefeuilles.map((p) => {
    const demande = props.lecture.complements.portefeuilles[p.portefeuille]?.demande ?? 0
    const c = consommation(demande, p.reference)
    return {
      ...p,
      demande,
      teinte: teintePortefeuille(codes.value, p.portefeuille),
      conso: c,
      pourcent: c === null ? 0 : Math.round(c.part * 100),
      enveloppeK: eurosVersK(exerciceEnveloppe(p.portefeuille)),
    }
  }),
)
const exerciceEnveloppe = (code: string): number | null => props.lecture.exercice.portefeuilles.find((x) => x.portefeuille === code)?.enveloppe ?? null
const surReserve = computed(() => props.lecture.synthese.portefeuilles.filter((p) => p.surReserve).map((p) => props.libelle(p.portefeuille)))
const saisir = (portefeuille: string, v: number | string | null): void =>
  emit('saisir', 'definirParametresPortefeuilleExercice', { portefeuille, enveloppe: v === null ? null : kVersEuros(Number(v)) })
</script>

<template>
  <Carte :titre="t('budget.param.portefeuilles_titre')">
    <template #action>
      <small class="aide">{{ t('budget.param.portefeuilles_aide') }}</small>
    </template>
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
              {{ t('budget.param.enveloppe') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.param.run_nouveau') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.param.demande') }}
            </th>
            <th scope="col">
              {{ t('budget.param.consommation') }}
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
              <span
                class="bulle"
                :class="`portefeuille--${l.teinte}`"
                aria-hidden="true"
              />{{ libelle(l.portefeuille) }}
            </th>
            <td class="n">
              <ChampSaisie
                :model-value="l.enveloppeK"
                :modifiable="modifiable"
                :etiquette="`${t('budget.param.enveloppe')} · ${libelle(l.portefeuille)}`"
                repli="—"
                effacable
                @valider="saisir(l.portefeuille, $event)"
              />
            </td>
            <td class="n">
              {{ formaterK(l.runNouveau) }}
            </td>
            <td class="n">
              {{ formaterK(l.demande) }}
            </td>
            <td>
              <template v-if="l.conso">
                <div
                  class="barre"
                  role="meter"
                  :aria-valuenow="l.pourcent"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  :aria-label="`${t('budget.param.consommation')} · ${libelle(l.portefeuille)}`"
                >
                  <i
                    :class="`niveau-${l.conso.niveau}`"
                    :style="{ width: `${Math.min(100, l.pourcent)}%` }"
                  />
                </div>
                <span
                  class="aide"
                  :class="{ rouge: l.conso.niveau === 'depasse' }"
                >{{ l.conso.niveau === 'depasse' ? t('budget.param.au_dela', { montant: formaterK(l.conso.ecart) }) : t(l.surReserve ? 'budget.param.part_reserve' : 'budget.param.part', { part: l.pourcent }) }}</span>
              </template>
              <span
                v-else
                class="aide"
              >{{ t('budget.param.sans_reference') }}</span>
            </td>
          </tr>
          <tr class="tot">
            <th scope="row">
              {{ t('budget.param.total_enveloppes') }}
            </th>
            <td class="n">
              {{ formaterK(lecture.synthese.sommeEnveloppes) }}
            </td>
            <td class="n">
              {{ formaterK(lecture.complements.runNouveau) }}
            </td>
            <td class="n">
              {{ formaterK(lecture.complements.demande) }}
            </td>
            <td />
          </tr>
          <tr
            v-if="lecture.synthese.reserve !== null"
            class="sec"
          >
            <th scope="row">
              {{ t('budget.param.reserve') }}
            </th>
            <td
              class="n"
              data-testid="reserve"
            >
              {{ formaterK(lecture.synthese.reserve) }}
            </td>
            <td
              colspan="3"
              class="aide"
            >
              {{ t('budget.param.reserve_detail', { disponible: formaterK(lecture.synthese.detail.disponible ?? 0), somme: formaterK(lecture.synthese.sommeEnveloppes) }) }}
              <template v-if="surReserve.length > 0">
                · {{ t('budget.param.reserve_portefeuilles', { liste: surReserve.join(', ') }, surReserve.length) }}
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </Carte>
</template>

<style scoped>
.defile { overflow-x: auto; }
.n { text-align: right; font-variant-numeric: tabular-nums; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
.rouge { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.bulle { display: inline-block; width: 0.6rem; height: 0.6rem; margin-right: 0.4rem; border-radius: 50%; vertical-align: middle; background: var(--c, var(--portefeuille-0)); }
.portefeuille--1 { --c: var(--portefeuille-1); }
.portefeuille--2 { --c: var(--portefeuille-2); }
.portefeuille--3 { --c: var(--portefeuille-3); }
.portefeuille--4 { --c: var(--portefeuille-4); }
.portefeuille--5 { --c: var(--portefeuille-5); }
.portefeuille--6 { --c: var(--portefeuille-6); }
.barre { display: flex; height: 0.7rem; border-radius: 99px; overflow: hidden; background: var(--surface-douce); }
.barre i { display: block; height: 100%; }
.niveau-ok { background: var(--statut-conforme); }
.niveau-attention { background: var(--statut-attente); }
.niveau-depasse { background: var(--statut-ecart); }
tr.tot > * { font-weight: 700; }
tr.sec > * { color: var(--texte-secondaire); font-size: 0.84rem; }
</style>
