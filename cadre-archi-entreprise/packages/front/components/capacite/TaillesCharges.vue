<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formaterMontant } from '~/utils/budget'
import { CONFIANCES, TAILLES, type LotCapaciteApi, type SaisieInitiativeApi, type SaisieLotApi } from '~/utils/capacite'

/**
 * Tailles et charges (L5-E01-F02) : une taille (XS à XL) ou une charge directe, un niveau de confiance, et le % d'accompagnement de
 * l'initiative. Le serveur décide ce qui est modifiable et calcule la charge retenue ; un lot sans taille est « non chiffré » (exclu des
 * calculs, jamais refusé). Chaque modification est une commande (`definirChargeInitiative`, `definirChargeLot`).
 */
const props = defineProps<{ saisies: readonly SaisieInitiativeApi[]; lots: readonly LotCapaciteApi[]; occupe: boolean; coutDevTrimestre?: number | null | undefined }>()
const emit = defineEmits<{
  initiative: [id: string, champs: Record<string, string | number | null>]
  lot: [id: string, champs: Record<string, string | number | null>]
}>()
const { t, n, locale } = useI18n()

const retenue = computed(() => new Map(props.lots.map((l) => [l.cle, l.chargeJh])))
const chiffres = computed(() => props.lots.filter((l) => l.chargeJh !== null).length)
const nonChiffres = computed(() => props.lots.filter((l) => l.chargeJh === null).length)

const valeurNombre = (e: Event): number | null => {
  const brut = (e.target as HTMLInputElement).value.trim()
  return brut === '' ? null : Number(brut)
}
const valeurChoix = (e: Event): string | null => {
  const v = (e.target as HTMLSelectElement).value
  return v === '' ? null : v
}
/** Coût induit d'un trimestre pour `dev` développeurs : le serveur donne le coût d'un développeur par trimestre (extension Budget active), le front multiplie. */
const coutInduit = (dev: number | null | undefined): string | null =>
  dev === null || dev === undefined || props.coutDevTrimestre === null || props.coutDevTrimestre === undefined
    ? null
    : t('capacite.tailles.cout_induit', { cout: formaterMontant(dev * props.coutDevTrimestre, 'EUR', locale.value) })
const ligneLot = (i: SaisieInitiativeApi): readonly SaisieLotApi[] => i.lots
</script>

<template>
  <Carte :titre="t('capacite.tailles.titre')">
    <p class="aide">
      {{ t('capacite.tailles.aide') }}
    </p>
    <EtatVide
      v-if="saisies.length === 0"
      :texte="t('capacite.tailles.vide')"
    />
    <div
      v-else
      class="defilement"
    >
      <table class="tableau">
        <thead>
          <tr>
            <th scope="col">
              {{ t('capacite.tailles.initiative') }}
            </th>
            <th scope="col">
              {{ t('capacite.tailles.taille') }}
            </th>
            <th scope="col">
              {{ t('capacite.tailles.charge') }}
            </th>
            <th scope="col">
              {{ t('capacite.tailles.dev') }}
            </th>
            <th scope="col">
              {{ t('capacite.tailles.confiance') }}
            </th>
            <th scope="col">
              {{ t('capacite.tailles.accompagnement') }}
            </th>
            <th scope="col">
              {{ t('capacite.tailles.retenue') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <template
            v-for="i in saisies"
            :key="i.id"
          >
            <tr class="initiative">
              <th scope="row">
                <IdLink
                  :id="i.id"
                  :titre="i.titre"
                />
              </th>
              <td>
                <select
                  :aria-label="`${t('capacite.tailles.taille')} ${i.id}`"
                  :disabled="!i.modifiable || occupe"
                  :value="i.taille ?? ''"
                  @change="emit('initiative', i.id, { taille: valeurChoix($event) })"
                >
                  <option value="">
                    {{ t('capacite.tailles.aucune') }}
                  </option>
                  <option
                    v-for="x in TAILLES"
                    :key="x"
                    :value="x"
                  >
                    {{ t(`code.taille.${x}`) }}
                  </option>
                </select>
              </td>
              <td>
                <input
                  type="number"
                  min="0"
                  :aria-label="`${t('capacite.tailles.charge')} ${i.id}`"
                  :disabled="!i.modifiable || occupe"
                  :value="i.chargeJh ?? ''"
                  @change="emit('initiative', i.id, { chargeJh: valeurNombre($event) })"
                >
              </td>
              <td>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  :aria-label="`${t('capacite.tailles.dev')} ${i.id}`"
                  :disabled="!i.modifiable || occupe"
                  :value="i.devParTrimestre ?? ''"
                  @change="emit('initiative', i.id, { devParTrimestre: valeurNombre($event) })"
                >
                <small
                  v-if="coutInduit(i.devParTrimestre)"
                  class="induit"
                  data-test="cout-induit"
                >{{ coutInduit(i.devParTrimestre) }}</small>
              </td>
              <td>
                <select
                  :aria-label="`${t('capacite.tailles.confiance')} ${i.id}`"
                  :disabled="!i.modifiable || occupe"
                  :value="i.confiance ?? ''"
                  @change="emit('initiative', i.id, { confiance: valeurChoix($event) })"
                >
                  <option value="">
                    {{ t('capacite.tailles.aucune') }}
                  </option>
                  <option
                    v-for="c in CONFIANCES"
                    :key="c"
                    :value="c"
                  >
                    {{ t(`code.confiance.${c}`) }}
                  </option>
                </select>
              </td>
              <td>
                <input
                  type="number"
                  min="0"
                  max="100"
                  :aria-label="`${t('capacite.tailles.accompagnement')} ${i.id}`"
                  :disabled="!i.modifiable || occupe"
                  :value="i.accompagnementPct ?? ''"
                  @change="emit('initiative', i.id, { accompagnementPct: valeurNombre($event) })"
                >
              </td>
              <td>
                <template v-if="ligneLot(i).length === 0">
                  <span v-if="retenue.get(i.id) !== null && retenue.get(i.id) !== undefined">{{ n(retenue.get(i.id) ?? 0) }}</span>
                  <Pill
                    v-else
                    :libelle="t('capacite.tailles.non_chiffre')"
                    couleur="brouillon"
                  />
                </template>
              </td>
            </tr>
            <tr
              v-for="l in ligneLot(i)"
              :key="l.id"
              class="lot"
            >
              <th scope="row">
                <IdLink
                  :id="l.id"
                  :titre="l.titre"
                />
              </th>
              <td>
                <select
                  :aria-label="`${t('capacite.tailles.taille')} ${l.id}`"
                  :disabled="!i.modifiable || occupe"
                  :value="l.taille ?? ''"
                  @change="emit('lot', l.id, { taille: valeurChoix($event) })"
                >
                  <option value="">
                    {{ t('capacite.tailles.aucune') }}
                  </option>
                  <option
                    v-for="x in TAILLES"
                    :key="x"
                    :value="x"
                  >
                    {{ t(`code.taille.${x}`) }}
                  </option>
                </select>
              </td>
              <td>
                <input
                  type="number"
                  min="0"
                  :aria-label="`${t('capacite.tailles.charge')} ${l.id}`"
                  :disabled="!i.modifiable || occupe"
                  :value="l.chargeJh ?? ''"
                  @change="emit('lot', l.id, { chargeJh: valeurNombre($event) })"
                >
              </td>
              <td>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  :aria-label="`${t('capacite.tailles.dev')} ${l.id}`"
                  :disabled="!i.modifiable || occupe"
                  :value="l.devParTrimestre ?? ''"
                  @change="emit('lot', l.id, { devParTrimestre: valeurNombre($event) })"
                >
                <small
                  v-if="coutInduit(l.devParTrimestre)"
                  class="induit"
                  data-test="cout-induit"
                >{{ coutInduit(l.devParTrimestre) }}</small>
              </td>
              <td>
                <select
                  :aria-label="`${t('capacite.tailles.confiance')} ${l.id}`"
                  :disabled="!i.modifiable || occupe"
                  :value="l.confiance ?? ''"
                  @change="emit('lot', l.id, { confiance: valeurChoix($event) })"
                >
                  <option value="">
                    {{ t('capacite.tailles.aucune') }}
                  </option>
                  <option
                    v-for="c in CONFIANCES"
                    :key="c"
                    :value="c"
                  >
                    {{ t(`code.confiance.${c}`) }}
                  </option>
                </select>
              </td>
              <td />
              <td>
                <span v-if="retenue.get(l.id) !== null && retenue.get(l.id) !== undefined">{{ n(retenue.get(l.id) ?? 0) }}</span>
                <Pill
                  v-else-if="l.statut !== 'abandonne'"
                  :libelle="t('capacite.tailles.non_chiffre')"
                  couleur="brouillon"
                />
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <p class="bilan">
      {{ t('capacite.tailles.bilan', { chiffres, non_chiffres: nonChiffres }) }}
    </p>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.defilement { overflow-x: auto; }
.tableau { width: 100%; border-collapse: collapse; }
.tableau th, .tableau td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--bordure); vertical-align: middle; }
.tableau thead th { font-size: 0.8125rem; color: var(--texte-secondaire); }
.initiative th { font-weight: 600; }
.lot th { padding-left: 1.6rem; font-weight: 400; }
.lot { background: var(--surface-douce); }
select, input { font: inherit; padding: 0.25rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); max-width: 9rem; }
input[type='number'] { width: 6rem; }
.bilan { margin: 0.75rem 0 0; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
