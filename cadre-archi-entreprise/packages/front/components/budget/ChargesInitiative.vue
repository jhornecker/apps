<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { chargeDeLExercice, formaterK, formaterNombre, totauxTransverses, type ComplementsInitiativeApi, type MontantsInitiativeApi } from '~/utils/budget'

/**
 * Charge interne et charge transverse de l'initiative (maquette 31). La charge interne est ce que l'initiative consomme de la capacité
 * de son portefeuille ; la charge transverse est imputée en structure (aucun euro ajouté). Les chiffres viennent de l'API ; le % d'une
 * fonction transverse se surcharge pour cette initiative (vider le champ rétablit celui de l'exercice) : `surcharger` annonce le code
 * et le nouveau % (`null` : rétablir).
 */
const props = defineProps<{ montants: MontantsInitiativeApi; complements: ComplementsInitiativeApi; annee: number; libelle: string; modifiable: boolean }>()
const emit = defineEmits<{ surcharger: [code: string, pourcentage: number | null] }>()
const { t, te } = useI18n()
const k = (v: number): string => formaterK(v)
const charge = computed(() => chargeDeLExercice(props.montants))
const lignes = computed(() => props.complements.transverses)
const totaux = computed(() => totauxTransverses(lignes.value))
const fonction = (code: string): string => (te(`budget.transverse.${code}`) ? t(`budget.transverse.${code}`) : code)
const surchargees = computed(() => lignes.value.filter((l) => l.surcharge).map((l) => fonction(l.code)).join(', '))
const saisir = (code: string, v: number | string | null): void => emit('surcharger', code, v === null ? null : Number(v))
</script>

<template>
  <div class="deuxcol">
    <Carte :titre="t('budget.initiative.charge_interne')">
      <template #action>
        <small class="aide">{{ t('budget.initiative.charge_interne_aide', { portefeuille: libelle, tj: formaterNombre(complements.tj, 0), jours: formaterNombre(complements.joursProductifsTrimestre, 0) }) }}</small>
      </template>
      <dl class="calcul">
        <dt>{{ t('budget.initiative.charge_internes') }}</dt>
        <dd data-testid="charge-euros">
          {{ k(complements.chargeInterne.euros) }} {{ t('budget.unite.k_euros') }}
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
      <div class="defile">
        <table class="tableau-lisible">
          <thead>
            <tr>
              <th scope="col">
                {{ t('budget.initiative.transverse_fonction') }}
              </th>
              <th
                scope="col"
                class="n"
              >
                {{ t('budget.initiative.transverse_pct') }}
              </th>
              <th
                scope="col"
                class="n"
              >
                {{ t('budget.initiative.transverse_k') }}
              </th>
              <th
                scope="col"
                class="n"
              >
                {{ t('budget.initiative.transverse_jh') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="l in lignes"
              :key="l.code"
              :data-fonction="l.code"
            >
              <th scope="row">
                {{ fonction(l.code) }}
              </th>
              <td class="n">
                <ChampSaisie
                  :model-value="l.pourcentage"
                  :modifiable="modifiable"
                  :etiquette="t('budget.initiative.transverse_pct_libelle', { fonction: fonction(l.code) })"
                  :largeur="3"
                  effacable
                  @valider="saisir(l.code, $event)"
                />
              </td>
              <td class="n">
                {{ k(l.euros) }}
              </td>
              <td class="n">
                {{ formaterNombre(l.jh, 0) }}
              </td>
            </tr>
            <tr class="tot">
              <th scope="row">
                {{ t('budget.initiative.transverse_total') }}
              </th>
              <td class="n">
                {{ totaux.pourcentage }}
              </td>
              <td class="n">
                {{ k(totaux.euros) }}
              </td>
              <td class="n">
                {{ formaterNombre(totaux.jh, 0) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="aide note">
        <template v-if="surchargees !== ''">
          {{ t('budget.initiative.transverse_surcharge', { liste: surchargees }) }}
        </template>
        {{ t('budget.initiative.transverse_note', { base: `${k(montants.coutSaisi)} ${t('budget.unite.k_euros')}` }) }}
      </p>
    </Carte>
  </div>
</template>

<style scoped>
.deuxcol { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 28rem), 1fr)); gap: 1.1rem; align-items: start; }
.defile { overflow-x: auto; }
.n { text-align: right; font-variant-numeric: tabular-nums; }
.aide { color: var(--texte-secondaire); font-size: 0.82rem; }
.calcul { display: grid; grid-template-columns: 1fr auto; gap: 0.4rem 1rem; margin: 0; padding: 0.8rem 1rem; background: var(--surface-douce); border-radius: var(--rayon); font-variant-numeric: tabular-nums; }
.calcul dt, .calcul dd { margin: 0; }
.calcul dd { text-align: right; }
.total { font-weight: 700; border-top: 1px solid var(--bordure); padding-top: 0.4rem; }
.note { margin: 0.75rem 0 0; }
tr.tot > * { font-weight: 700; }
</style>
