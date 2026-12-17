<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SaisieCalendrierApi } from '~/api/objets.types'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import { useApercuCalendrier } from '~/composables/useApercuCalendrier'
import { dureesProposees, trimestresDemarrage } from '~/utils/budget'
import type { CalendrierApi } from '~/utils/fiches/types'
import { lireTrimestre } from '~/utils/trimestres'

/**
 * Barre « Calendrier » de l'onglet Planning et budget (UX-E20, J6) : le début et la durée se saisissent ICI, une seule fois ; la fin est
 * calculée par le serveur. On peut aussi connaître la fin : le début est alors calculé par l'aperçu du serveur (`GET …/calendrier/apercu`),
 * affiché en direct. Le composant n'écrit pas : il annonce `changer` avec la saisie à enregistrer (`definirCalendrier`).
 */
const props = defineProps<{ id: string; calendrier: CalendrierApi | null; annee: number; modifiable: boolean }>()
const emit = defineEmits<{ changer: [saisie: SaisieCalendrierApi]; poser: [debut: string, duree: number] }>()
const { t } = useI18n()

const mode = ref<'debut' | 'fin'>('debut')
const finSaisie = ref('')
const trimestre = (q: string): string => {
  const l = lireTrimestre(q)
  return l === undefined ? q : t('budget.trimestre', { rang: l.rang, annee: l.annee })
}
const demarrage = computed(() => props.calendrier?.debut ?? null)
/** Durée saisie avant la date de début : gardée à l'écran (jamais perdue) et enregistrée avec le début choisi ensuite. */
const dureeEnAttente = ref<number | null>(null)
const duree = computed(() => (props.calendrier?.debut == null ? dureeEnAttente.value : props.calendrier.duree))
/** Durée proposée quand l'initiative n'en a pas encore : un trimestre (la lecture du serveur dit « durée nulle : un trimestre »). */
const dureeDefaut = computed(() => dureeEnAttente.value ?? props.calendrier?.duree ?? 1)
// Pas d'aperçu à la frappe : chaque choix de la barre se calcule tout de suite (`calculer`) puis s'enregistre.
const { apercu, refus, calculer } = useApercuCalendrier(() => props.id, () => null)
const fin = computed(() => (mode.value === 'debut' ? (props.calendrier?.fin ?? '') : finSaisie.value))
const debutCalcule = computed(() => apercu.value?.calendrier.debut ?? '')
watch(() => props.calendrier?.debut, () => { if (mode.value === 'debut') finSaisie.value = '' })

const proposer = async (s: SaisieCalendrierApi): Promise<void> => {
  const r = await calculer(s)
  if (r !== null) emit('changer', s)
}
/** Vrai quand le premier choix du début a posé la durée par défaut (1 trimestre) : on le dit, au lieu de laisser la durée changer en silence (M3). */
const dureePosee = ref(false)
const choisirDebut = (v: string | null): void => {
  if (v === null) return
  dureePosee.value = props.calendrier?.debut == null && dureeEnAttente.value === null && (props.calendrier?.duree ?? 1) === 1
  emit('changer', { mode: 'debut', debut: v, duree: dureeDefaut.value })
}
const saisirDuree = (v: number | string | null): void => {
  if (v === null || Number(v) < 1) return
  const n = Number(v)
  dureePosee.value = false
  if (mode.value === 'debut') {
    if (demarrage.value !== null) emit('changer', { mode: 'debut', debut: demarrage.value, duree: n })
    else dureeEnAttente.value = n
    return
  }
  if (finSaisie.value !== '') void proposer({ mode: 'fin', fin: finSaisie.value, duree: n })
  else dureeEnAttente.value = n
}
const choisirFin = (v: string | null): void => {
  if (v === null) return
  finSaisie.value = v
  void proposer({ mode: 'fin', fin: v, duree: duree.value })
}
const changerMode = (m: 'debut' | 'fin'): void => {
  mode.value = m
  finSaisie.value = m === 'fin' ? (props.calendrier?.fin ?? '') : ''
}
</script>

<template>
  <div
    class="barre"
    data-testid="barre-calendrier"
  >
    <strong>{{ t('fiche.planning_budget.calendrier') }}</strong>
    <span
      v-if="modifiable"
      class="dater-par"
    >{{ t('fiche.planning_budget.dater_par') }}</span>
    <span
      v-if="modifiable"
      class="modes"
      data-testid="dater-par"
      role="group"
      :aria-label="t('fiche.planning_budget.dater_par')"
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
    <span class="champ">
      <template v-if="mode === 'debut' || !modifiable">
        {{ t('fiche.planning_budget.debut') }}
        <PastilleValeur
          :valeur="demarrage"
          :options="trimestresDemarrage(annee)"
          :groupe="(q) => q.slice(0, 4)"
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
          :groupe="(q) => q.slice(0, 4)"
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
      <span data-testid="duree-choix"><PastilleValeur
        :valeur="duree === null ? null : String(duree)"
        :options="dureesProposees(duree)"
        :libelles="(n) => t('fiche.planning_budget.duree_valeur', { n: Number(n) }, Number(n))"
        :vide="t('fiche.planning_budget.duree_vide')"
        :etiquette="t('fiche.planning_budget.changer_duree', { valeur: duree === null ? t('fiche.planning_budget.duree_vide') : t('fiche.planning_budget.duree_valeur', { n: duree }, duree) })"
        :menu="t('fiche.planning_budget.menu_duree')"
        :modifiable="modifiable"
        @choisi="saisirDuree"
      /></span>
    </span>
    <span
      class="champ"
      role="status"
      aria-live="polite"
    >
      <template v-if="mode === 'debut' || !modifiable">
        {{ t('fiche.planning_budget.fin') }} <strong data-testid="fin-calculee">{{ fin === '' ? t('socle.cellule.vide') : trimestre(fin) }}</strong>
      </template>
      <template v-else>
        {{ t('fiche.planning_budget.debut') }} <strong data-testid="debut-calcule">{{ debutCalcule === '' ? t('socle.cellule.vide') : trimestre(debutCalcule) }}</strong>
      </template>
      <span class="calculee">{{ t('fiche.planning_budget.calculee') }}</span>
    </span>
    <p
      v-if="calendrier?.provisoire === true && calendrier.debut !== null"
      class="manque"
      role="status"
      data-testid="calendrier-provisoire"
    >
      <span class="provisoire">{{ t('fiche.planning_budget.provisoire') }}</span>
      {{ t('fiche.planning_budget.provisoire_aide') }}
      <button
        v-if="modifiable"
        type="button"
        class="mode"
        data-testid="poser-demarrage"
        @click="emit('poser', calendrier.debut, dureeDefaut)"
      >
        {{ t('fiche.planning_budget.poser_demarrage') }}
      </button>
    </p>
    <p
      v-if="dureePosee && refus === ''"
      class="manque"
      role="status"
      data-testid="duree-posee"
    >
      {{ t('fiche.planning_budget.duree_posee') }}
    </p>
    <p
      v-if="refus !== ''"
      class="manque"
      role="status"
      data-testid="refus-calendrier"
    >
      {{ refus }}
    </p>
  </div>
</template>

<style scoped>
.barre { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1.1rem; padding: 0.6rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.champ { display: inline-flex; align-items: center; gap: 0.4rem; }
.calculee { font-size: 0.78rem; padding: 0.05rem 0.5rem; border-radius: 999px; color: var(--statut-conforme); background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); }
.dater-par { color: var(--texte-secondaire); font-size: 0.85rem; }
.modes { display: inline-flex; gap: 0.3rem; }
.mode { font: inherit; font-size: 0.8rem; padding: 0.15rem 0.6rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--surface); color: var(--texte-secondaire); cursor: pointer; }
.mode[aria-pressed='true'] { color: #fff; background: var(--couleur-accent); border-color: var(--couleur-accent); }
.provisoire { font-size: 0.78rem; padding: 0.05rem 0.5rem; border-radius: 999px; color: var(--texte-attente); background: color-mix(in srgb, var(--texte-attente) 14%, var(--surface)); font-weight: 600; }
.manque { flex-basis: 100%; margin: 0; font-size: 0.85rem; color: var(--texte-secondaire); }
</style>
