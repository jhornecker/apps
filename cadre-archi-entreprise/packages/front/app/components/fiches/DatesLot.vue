<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { texteEquipe, valeurDeChamp, TEXTE_NON_RECONNU, type ChoixEquipeApi, type EquipeLueApi } from '~/utils/equipes'
import { avantDemarrage, compteDuLot, croissanceTaille, type LotInitApi } from '~/utils/lots'
import type { ChampsLot } from '~/api/roadmap.types'
import { partiesTrimestre } from '~/utils/trimestres'
import ChampsDatesLot from './ChampsDatesLot.vue'

/**
 * Datation d'un lot sur sa carte (UX-E12-L2) : trimestre (ou « à la suite »), durée et équipe modifiables sur place quand le serveur l'annonce, sinon
 * en texte. Le trimestre effectif, le lot précédent (`suiteDe`) et l'alerte « avant le démarrage » viennent du serveur ; rien n'est calculé ici.
 */
const props = defineProps<{ lot: LotInitApi; modifiable: boolean; occupe: boolean; trimestres: readonly string[]; choix: readonly ChoixEquipeApi[]; equipeInitiative: EquipeLueApi | null; demarrageInitiative: string | null; reste?: number | undefined; dureeInitiative?: number | null | undefined }>()
const emit = defineEmits<{ modifier: [champs: ChampsLot] }>()
const { t } = useI18n()

const demarrage = ref(props.lot.demarrage ?? '')
const equipe = ref(valeurDeChamp(props.lot.equipePropre))
watch(() => [props.lot.demarrage, props.lot.equipe], () => { demarrage.value = props.lot.demarrage ?? ''; equipe.value = valeurDeChamp(props.lot.equipePropre) })
const libelle = (q: string): string => t('lots.dates.trimestre_valeur', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
const DUREES = Array.from({ length: 12 }, (_, i) => i + 1)
const durees = computed(() => (props.lot.dureeTrimestres !== null && !DUREES.includes(props.lot.dureeTrimestres) ? [...DUREES, props.lot.dureeTrimestres] : DUREES))

const valider = (champ: 'demarrage' | 'equipe'): void => {
  if (champ === 'demarrage') {
    if (demarrage.value !== (props.lot.demarrage ?? '')) emit('modifier', { demarrage: demarrage.value === '' ? null : demarrage.value })
  } else if (equipe.value !== valeurDeChamp(props.lot.equipePropre) && equipe.value !== TEXTE_NON_RECONNU) emit('modifier', { equipe: equipe.value === '' ? null : equipe.value })
}
const changerDuree = (e: Event): void => {
  const voulue = Number((e.target as HTMLSelectElement).value)
  if (voulue === props.lot.dureeTrimestres) return
  const vers = croissanceTaille(compteDuLot(props.lot), props.lot.statut === 'abandonne' ? 0 : voulue, props.reste, props.dureeInitiative)
  if (vers !== null && globalThis.window !== undefined && !globalThis.window.confirm(t('lots.dates.confirmer_croissance', { de: props.dureeInitiative ?? 0, vers }))) {
    ;(e.target as HTMLSelectElement).value = String(props.lot.dureeTrimestres ?? '')
    return
  }
  emit('modifier', { dureeTrimestres: voulue })
}
const aide = computed(() => {
  const p = props.lot.periode
  if (p === null || props.lot.demarrage) return ''
  return props.lot.suiteDe ? t('lots.dates.a_la_suite_de', { lot: props.lot.suiteDe, trimestre: libelle(p.debut) }) : t('lots.dates.au_demarrage', { trimestre: libelle(p.debut) })
})
const avant = computed(() => avantDemarrage(props.lot))
</script>

<template>
  <div class="dates">
    <template v-if="modifiable">
      <ChampsDatesLot
        v-model:demarrage="demarrage"
        v-model:equipe="equipe"
        :trimestres="trimestres"
        :choix="choix"
        :equipe-initiative="equipeInitiative"
        :actuelle="lot.equipePropre ?? null"
        :desactive="occupe"
        @valide="valider"
      />
      <label :for="`duree-${lot.id}`">{{ t('lots.dates.duree') }}</label>
      <select
        :id="`duree-${lot.id}`"
        :value="lot.dureeTrimestres ?? ''"
        :disabled="occupe"
        @change="changerDuree"
      >
        <option
          v-if="lot.dureeTrimestres === null"
          value=""
        >
          {{ t('lots.taille_heritee') }}
        </option>
        <option
          v-for="d in durees"
          :key="d"
          :value="d"
        >
          {{ t('lots.duree_valeur', { n: d }) }}
        </option>
      </select>
    </template>
    <dl
      v-else
      class="lecture"
    >
      <dt>{{ t('lots.dates.trimestre') }}</dt>
      <dd>{{ lot.demarrage ? libelle(lot.demarrage) : t('lots.dates.a_la_suite') }}</dd>
      <dt>{{ t('lots.dates.duree') }}</dt>
      <dd>{{ lot.dureeTrimestres === null ? t('lots.taille_heritee') : t('lots.duree_valeur', { n: lot.dureeTrimestres }) }}</dd>
      <dt>{{ t('lots.dates.equipe') }}</dt>
      <dd>
        {{ texteEquipe(lot.equipeEffective) }}
        <span
          v-if="lot.equipePropre === null || lot.equipePropre === undefined"
          class="herite"
        >{{ t('lots.dates.equipe_heritee') }}</span>
        <span
          v-else-if="lot.equipePropre.genre === 'non_reconnue'"
          class="herite"
        >{{ t('lots.dates.non_reconnue') }}</span>
      </dd>
    </dl>
    <p
      v-if="lot.periode === null"
      class="aide"
    >
      {{ t('lots.dates.non_place') }}
    </p>
    <p
      v-else-if="aide !== ''"
      class="aide"
    >
      {{ aide }}
    </p>
    <p
      v-if="avant"
      class="avant"
      role="status"
    >
      <strong>{{ t('lots.glyphe.alerte') }} {{ t('lots.dates.avant') }}</strong>
      {{ t('lots.dates.avant_aide', { lot: lot.periode ? libelle(lot.periode.debut) : '', demarrage: demarrageInitiative ? libelle(demarrageInitiative) : '' }) }}
    </p>
  </div>
</template>

<style scoped>
.dates { display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .dates { grid-template-columns: minmax(0, 1fr); } }
label { color: var(--texte-secondaire); font-size: 0.8125rem; }
select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); width: 100%; }
.lecture { display: grid; grid-template-columns: auto 1fr; gap: 0.2rem 0.75rem; margin: 0; font-size: 0.875rem; }
.lecture dt { color: var(--texte-secondaire); }
.lecture dd { margin: 0; }
.herite { margin-left: 0.4rem; color: var(--texte-secondaire); font-size: 0.8125rem; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.avant { margin: 0; font-size: 0.8125rem; padding: 0.3rem 0.5rem; border: 1px solid var(--statut-ecart); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
