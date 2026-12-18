<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import IconeEtaler from '~/components/socle/IconeEtaler.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { lireMontantK, prevuEffectif, type TrimestreAtterrissage } from '~/utils/fiches/atterrissage'

/**
 * UX-E36 : moduler les trimestres restants pour rattraper un dépassement projeté. Le budget de l'année ne change pas ;
 * un trimestre avec relevé est figé. L'atterrissage se recalcule à la frappe, en k€ ; le message passe du rouge au vert quand l'écart est nul.
 */
const props = defineProps<{
  trimestres: readonly TrimestreAtterrissage[]; budget: number; ecartInitial: number
  /** Proposition « Étaler » du serveur (libellé → euros), modifiable avant l'envoi ; `nonAbsorbe` : ce qu'elle ne peut pas retirer sans passer sous zéro. */
  proposition: Readonly<Record<string, number>> | null; nonAbsorbe: number
  /** Derniers trimestres possibles de l'étalement, servis par le serveur ; `jusqua` : celui choisi (vide : la durée prévue). */
  optionsJusqua: readonly { code: string; libelle: string }[]; jusqua: string
}>()
const emit = defineEmits<{ valider: [nouveaux: Record<string, number>]; ferme: []; jusqua: [code: string] }>()
const { t } = useI18n()
const { formaterK, formaterMontantK, ecartK } = useFormatBudget()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const k = (euros: number): string => String(Math.round(euros / 1_000))
const saisie = ref<Record<string, string>>(Object.fromEntries(props.trimestres.filter((x) => x.consomme === null).map((x) => [x.libelle, k(prevuEffectif(x))])))
watch(() => props.trimestres, (liste) => {
  for (const x of liste) if (x.consomme === null && saisie.value[x.libelle] === undefined) saisie.value[x.libelle] = k(prevuEffectif(x))
})
const nombre = (s: string | undefined): number | null => {
  const v = lireMontantK(s)
  return typeof v === 'number' ? v : null
}
/** Barre consommé / restant : un segment par trimestre (consommé en rouge, prévu modulé en bleu), proportionnel à son montant en k€. */
const segments = computed(() => props.trimestres.map((x) => ({ libelle: x.libelle, consomme: x.consomme !== null, k: x.consomme !== null ? Math.round(x.consomme / 1_000) : Math.round((nombre(saisie.value[x.libelle]) ?? 0) / 1_000) })))
const totalSegments = computed(() => Math.max(1, segments.value.reduce((s, x) => s + x.k, 0)))
const legende = computed(() => t('fiche.planning_budget.consomme.mod_legende', { detail: segments.value.map((x) => `${x.libelle} ${formaterK(x.k * 1_000)}`).join(' · '), total: formaterMontantK(atterrissage.value) }))
const invalide = computed(() => Object.values(saisie.value).some((s) => nombre(s) === null))
/**
 * Montants exacts de la proposition « Étaler » (en euros) : un champ laissé tel qu'affiché (137) envoie 137 400 €, pas 137 000 €,
 * sinon 687 k€ étalés sur 5 trimestres atterrissent à 685 k€ (5e passe Haiku, C2). Un champ retouché envoie ce qui est saisi.
 */
const exacts = ref<Record<string, number>>({})
const nouveaux = computed<Record<string, number>>(() => Object.fromEntries(Object.entries(saisie.value).map(([lib, s]) => {
  const exact = exacts.value[lib]
  return [lib, exact !== undefined && s === k(exact) ? exact : (nombre(s) ?? 0)]
})))
const consomme = computed(() => props.trimestres.reduce((s, x) => s + (x.consomme ?? 0), 0))
/** Tout se compare en k€ entiers, comme les champs : 229 k€ affiché ne laisse pas 1 k€ d'écart caché. */
const budgetK = computed(() => Math.round(props.budget / 1_000))
const consommeK = computed(() => Math.round(consomme.value / 1_000))
const restantK = computed(() => Math.round(Object.values(nouveaux.value).reduce((s, v) => s + v, 0) / 1_000))
const ecartKe = computed(() => consommeK.value + restantK.value - budgetK.value)
const ecart = computed(() => ecartKe.value * 1_000)
const atterrissage = computed(() => (consommeK.value + restantK.value) * 1_000)
const etat = computed<'rattrape' | 'encore' | 'marge'>(() => (ecart.value === 0 ? 'rattrape' : ecart.value > 0 ? 'encore' : 'marge'))
/** « Étaler » : reprend la proposition du serveur dans les champs, qui restent modifiables. Rien n'est calculé ici. */
const etaler = (): void => {
  const p = props.proposition
  if (p === null) return
  const ouverts = props.trimestres.filter((x) => x.consomme === null)
  exacts.value = Object.fromEntries(ouverts.map((x) => [x.libelle, p[x.libelle] ?? prevuEffectif(x)]))
  saisie.value = Object.fromEntries(ouverts.map((x) => [x.libelle, k(p[x.libelle] ?? prevuEffectif(x))]))
}
const valider = (): void => {
  if (invalide.value) return
  emit('valider', nouveaux.value)
  emit('ferme')
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="ecartInitial > 0 ? t('fiche.planning_budget.consomme.mod_titre', { montant: formaterMontantK(ecartInitial) }) : t('fiche.planning_budget.consomme.mod_titre_rattrape')"
    variante="simple"
    largeur="large"
    soumettre
    @soumet="valider"
    @ferme="emit('ferme')"
  >
    <p class="aide">
      {{ t('fiche.planning_budget.consomme.mod_aide', { budget: formaterMontantK(budget) }) }}
    </p>
    <table
      v-cartes
      class="mod"
    >
      <thead>
        <tr>
          <th scope="col">
            {{ t('fiche.planning_budget.consomme.col_trimestre') }}
          </th>
          <th scope="col">
            {{ t('fiche.planning_budget.consomme.mod_col_avant') }}
          </th>
          <th scope="col">
            {{ t('fiche.planning_budget.consomme.mod_col_nouveau') }}
          </th>
          <th scope="col">
            {{ t('fiche.planning_budget.consomme.mod_col_variation') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="x in trimestres"
          :key="x.libelle"
        >
          <th scope="row">
            {{ x.libelle }}
          </th>
          <td>{{ formaterK(prevuEffectif(x)) }}</td>
          <template v-if="x.consomme !== null">
            <td class="fige">
              {{ t('fiche.planning_budget.consomme.mod_fige', { consomme: formaterK(x.consomme) }) }}
            </td>
            <td :class="{ rouge: x.consomme > prevuEffectif(x) }">
              {{ ecartK(x.consomme - prevuEffectif(x)) }}
            </td>
          </template>
          <template v-else>
            <td>
              <input
                v-model="saisie[x.libelle]"
                type="text"
                inputmode="decimal"
                class="champ-k"
                :aria-label="t('fiche.planning_budget.consomme.mod_champ', { trimestre: x.libelle })"
                :aria-invalid="nombre(saisie[x.libelle]) === null"
                :data-testid="`modulation-${x.libelle}`"
              >
            </td>
            <td>{{ ecartK((nombre(saisie[x.libelle]) ?? 0) - prevuEffectif(x)) }}</td>
          </template>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">
            {{ t('fiche.planning_budget.consomme.mod_ligne') }}
          </th>
          <td>{{ formaterK(budget + ecartInitial) }}</td>
          <td
            :class="etat === 'encore' ? 'rouge' : 'vert'"
            data-testid="modulation-atterrissage"
          >
            {{ formaterK(consommeK * 1_000) }} + {{ formaterK(restantK * 1_000) }} = {{ formaterK((consommeK + restantK) * 1_000) }}
          </td>
          <td :class="etat === 'encore' ? 'rouge' : 'vert'">
            {{ ecartK(ecart) }}
          </td>
        </tr>
      </tfoot>
    </table>
    <div
      class="barre"
      role="img"
      :aria-label="legende"
      data-testid="modulation-barre"
    >
      <i
        v-for="x in segments"
        :key="x.libelle"
        :class="{ 'barre--consomme': x.consomme }"
        :style="{ width: `${(x.k / totalSegments) * 100}%` }"
      />
    </div>
    <p
      class="legende"
      data-testid="modulation-legende"
    >
      {{ legende }}
    </p>
    <p
      v-if="nonAbsorbe > 0"
      class="rouge"
      data-testid="modulation-non-absorbe"
    >
      {{ t('fiche.planning_budget.consomme.mod_non_absorbe', { montant: formaterMontantK(nonAbsorbe) }) }}
    </p>
    <p
      v-if="invalide"
      role="alert"
      class="rouge"
    >
      {{ t('fiche.planning_budget.consomme.saisie_invalide') }}
    </p>
    <div
      class="message"
      :class="`message--${etat}`"
      role="status"
      data-testid="modulation-message"
    >
      <strong>{{ etat === 'rattrape' ? t(ecartInitial > 0 ? 'fiche.planning_budget.consomme.mod_rattrape_titre' : 'fiche.planning_budget.consomme.mod_egal_titre', { atterrissage: formaterMontantK(atterrissage) })
        : etat === 'encore' ? t('fiche.planning_budget.consomme.mod_encore_titre', { ecart: formaterMontantK(ecart), atterrissage: formaterMontantK(atterrissage) })
          : t('fiche.planning_budget.consomme.mod_marge_titre', { atterrissage: formaterMontantK(atterrissage), marge: formaterMontantK(-ecart) }) }}</strong>
      <span>{{ t(etat === 'rattrape' && ecartInitial <= 0 ? 'fiche.planning_budget.consomme.mod_egal_texte' : `fiche.planning_budget.consomme.mod_${etat}_texte`) }}</span>
    </div>
    <template #pied>
      <label class="jusqua">
        {{ t('fiche.planning_budget.consomme.mod_jusqua') }}
        <select
          :value="jusqua"
          data-testid="modulation-jusqua"
          @change="emit('jusqua', ($event.target as HTMLSelectElement).value)"
        >
          <option value="">{{ t('fiche.planning_budget.consomme.mod_jusqua_prevue') }}</option>
          <option
            v-for="o in optionsJusqua"
            :key="o.code"
            :value="o.code"
          >{{ o.libelle }}</option>
        </select>
      </label>
      <button
        type="button"
        class="bouton egal"
        :disabled="proposition === null"
        data-testid="modulation-etaler"
        @click="etaler"
      >
        <IconeEtaler />
        {{ t('fiche.planning_budget.consomme.mod_etaler') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="dialogue?.fermer?.()"
      >
        {{ t('fiche.planning_budget.consomme.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="invalide"
      >
        {{ t('fiche.planning_budget.consomme.mod_enregistrer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.aide { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.9rem; }
.mod { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.mod th, .mod td { padding: 0.45rem 0.6rem; text-align: right; border-bottom: 1px solid var(--bordure); }
.mod th:first-child { text-align: left; font-weight: 600; }
.mod thead th { font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); background: var(--surface-douce); }
.mod tfoot th, .mod tfoot td { font-weight: 700; border-top: 2px solid var(--bordure); }
.fige { color: var(--texte-secondaire); }
.champ-k { width: 5.5rem; font: inherit; text-align: right; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.rouge { color: var(--texte-ecart); font-weight: 700; }
.vert { color: var(--statut-conforme); font-weight: 700; }
.message { display: grid; gap: 0.15rem; margin-top: 0.8rem; padding: 0.7rem 0.9rem; border-radius: var(--rayon); border: 1px solid; }
@media (max-width: 56.25rem) { .message { grid-template-columns: minmax(0, 1fr); } }
.message--rattrape, .message--marge { border-color: var(--statut-conforme); background: color-mix(in srgb, var(--statut-conforme) 10%, var(--surface)); }
.message--encore { border-color: var(--statut-ecart); background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); }
.egal { margin-right: auto; display: inline-flex; align-items: center; gap: 0.4rem; }
.barre { display: flex; height: 0.75rem; border-radius: 0.4rem; overflow: hidden; background: var(--surface-douce); margin-top: 0.6rem; gap: 1px; }
.barre i { display: block; height: 100%; background: var(--couleur-accent); }
.barre i.barre--consomme { background: var(--statut-ecart); }
.legende { margin: 0.3rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.jusqua { display: inline-flex; gap: 0.4rem; align-items: center; font-size: 0.9rem; }
</style>
