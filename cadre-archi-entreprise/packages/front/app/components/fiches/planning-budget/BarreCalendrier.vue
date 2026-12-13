<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { trimestresDemarrage } from '~/utils/budget'
import { resoudreCalendrier, type ModeCalendrier } from '~/utils/edition-rubriques'
import { lireTrimestre } from '~/utils/trimestres'

/**
 * Barre « Calendrier » de l'onglet Planning et budget (UX-E20, J6) : le début et la durée se saisissent ICI, une seule fois ; la fin est
 * calculée. On peut aussi connaître la fin : le début est alors calculé. Le calcul est simulé dans la maquette (`resoudreCalendrier`) ;
 * le composant n'écrit pas : il annonce `changer` avec le début et la durée à enregistrer.
 */
const props = defineProps<{ demarrage: string | null; duree: number | null; annee: number; modifiable: boolean }>()
const emit = defineEmits<{ changer: [demarrage: string, duree: number] }>()
const { t } = useI18n()

const mode = ref<ModeCalendrier>('debut')
const finSaisie = ref('')
const trimestre = (q: string): string => {
  const l = lireTrimestre(q)
  return l === undefined ? q : t('budget.trimestre', { rang: l.rang, annee: l.annee })
}
const debutCourant = computed(() => props.demarrage ?? '')
const dureeCourante = computed(() => (props.duree === null ? '' : String(props.duree)))
const sortie = computed(() => resoudreCalendrier({
  mode: mode.value,
  debut: debutCourant.value,
  fin: finSaisie.value,
  duree: dureeCourante.value,
  build: '',
  coutTrimestriel: null,
}))
const fin = computed(() => (mode.value === 'debut' ? resoudreCalendrier({ mode: 'debut', debut: debutCourant.value, fin: '', duree: dureeCourante.value, build: '', coutTrimestriel: null }).fin : finSaisie.value))
const manque = computed(() => (mode.value === 'fin' ? sortie.value.manque : null))
watch(() => props.demarrage, () => { if (mode.value === 'debut') finSaisie.value = '' })

const choisirDebut = (v: string | null): void => { if (v !== null && props.duree !== null) emit('changer', v, props.duree) }
const saisirDuree = (v: number | string | null): void => {
  if (v === null || Number(v) < 1) return
  if (mode.value === 'debut') {
    if (props.demarrage !== null) emit('changer', props.demarrage, Number(v))
    return
  }
  const s = resoudreCalendrier({ mode: 'fin', debut: '', fin: finSaisie.value, duree: String(v), build: '', coutTrimestriel: null })
  if (s.manque === null && s.duree !== null) emit('changer', s.debut, s.duree)
}
const choisirFin = (v: string | null): void => {
  if (v === null) return
  finSaisie.value = v
  if (props.duree !== null) saisirDuree(props.duree)
}
const changerMode = (m: ModeCalendrier): void => {
  mode.value = m
  finSaisie.value = m === 'fin' ? fin.value || '' : ''
}
</script>

<template>
  <div
    class="barre"
    data-testid="barre-calendrier"
  >
    <strong>{{ t('fiche.planning_budget.calendrier') }}</strong>
    <span aria-hidden="true">·</span>
    <span class="champ">
      <template v-if="mode === 'debut' || !modifiable">
        {{ t('fiche.planning_budget.debut') }}
        <PastilleValeur
          :valeur="demarrage"
          :options="trimestresDemarrage(annee)"
          :libelles="trimestre"
          :vide="t('fiche.planning_budget.non_place')"
          :etiquette="t('budget.initiative.changer_demarrage', { valeur: demarrage === null ? t('fiche.planning_budget.non_place') : trimestre(demarrage) })"
          :menu="t('budget.initiative.menu_demarrage')"
          :modifiable="modifiable"
          @choisi="choisirDebut"
        />
      </template>
      <template v-else>
        {{ t('fiche.planning_budget.fin') }}
        <PastilleValeur
          :valeur="finSaisie === '' ? null : finSaisie"
          :options="trimestresDemarrage(annee)"
          :libelles="trimestre"
          :vide="t('fiche.planning_budget.non_place')"
          :etiquette="t('fiche.planning_budget.fin')"
          :menu="t('fiche.planning_budget.fin')"
          modifiable
          @choisi="choisirFin"
        />
      </template>
    </span>
    <span class="champ">
      {{ t('fiche.planning_budget.duree') }}
      <ChampSaisie
        :model-value="duree"
        :modifiable="modifiable"
        :etiquette="t('fiche.planning_budget.duree')"
        :repli="t('socle.cellule.vide')"
        :largeur="3"
        @valider="saisirDuree"
      />
      {{ t('fiche.planning_budget.trimestres') }}
    </span>
    <span class="champ">
      <template v-if="mode === 'debut' || !modifiable">
        {{ t('fiche.planning_budget.fin') }} <strong data-testid="fin-calculee">{{ fin === '' ? t('socle.cellule.vide') : trimestre(fin) }}</strong>
      </template>
      <template v-else>
        {{ t('fiche.planning_budget.debut') }} <strong>{{ sortie.debut === '' ? t('socle.cellule.vide') : trimestre(sortie.debut) }}</strong>
      </template>
      <span class="calculee">{{ t('fiche.planning_budget.calculee') }}</span>
    </span>
    <span
      v-if="modifiable"
      class="modes"
      role="group"
    >
      <button
        v-for="m in (['debut', 'fin'] as const)"
        :key="m"
        type="button"
        class="mode"
        :aria-pressed="mode === m"
        @click="changerMode(m)"
      >{{ t(`fiche.planning_budget.mode_${m}`) }}</button>
    </span>
    <span class="aide">{{ t('fiche.planning_budget.aide_calendrier') }}</span>
    <p
      v-if="manque !== null"
      class="manque"
      role="status"
    >
      {{ t(`fiche.planning_budget.manque_${manque === 'cout_equipe' ? 'cout_equipe' : manque}`) }}
    </p>
  </div>
</template>

<style scoped>
.barre { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1.1rem; padding: 0.6rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.champ { display: inline-flex; align-items: center; gap: 0.4rem; }
.calculee { font-size: 0.78rem; padding: 0.05rem 0.5rem; border-radius: 999px; color: var(--statut-conforme); background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); }
.aide { margin-left: auto; color: var(--texte-secondaire); font-size: 0.85rem; }
.modes { display: inline-flex; gap: 0.3rem; }
.mode { font: inherit; font-size: 0.8rem; padding: 0.15rem 0.6rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--surface); color: var(--texte-secondaire); cursor: pointer; }
.mode[aria-pressed='true'] { color: var(--texte); border-color: var(--couleur-accent); }
.manque { flex-basis: 100%; margin: 0; font-size: 0.85rem; color: var(--texte-secondaire); }
</style>
