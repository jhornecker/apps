<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import type { FicheVue } from '~/utils/fiches/types'
import type { NiveauValeurApi } from '~/utils/valeur'
import { reponsesValidees } from '~/utils/a-completer'

/**
 * Quatre indicateurs en tête de la synthèse d'une initiative (UX-E20, PNG onglet-1) : qualification, valeur, décisions en attente, lots livrés.
 * Les gaps et les applications vivent dans les pastilles « Ce que touche l'initiative », la gouvernance dans la frise : plus de doublon.
 * Tout vient de la fiche déjà chargée, sauf le niveau de valeur (aperçu serveur, tolérant : une panne laisse « — »).
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ ouvrir: [onglet: string] }>()
const { t, n } = useI18n()
const api = useApiObjets()
const niveau = ref<NiveauValeurApi | null>(null)
const charger = async (): Promise<void> => {
  try {
    niveau.value = (await api.lireNiveauValeur({ id: props.fiche.id })).niveau
  } catch {
    niveau.value = null
  }
}
onMounted(charger)
watch(() => [props.fiche.id, props.fiche.empreinte], () => void charger())

const lignes = (cle: string) => props.fiche.sections.find((s) => s.cle === cle)?.lignes ?? []
const completude = computed(() => reponsesValidees(props.fiche.brut))
/** Une décision n'attend plus rien une fois acceptée, rejetée, remplacée ou dépréciée. */
const EN_ATTENTE = ['brouillon', 'soumise'] as const
const decisions = computed(() => lignes('entrant_decide_pour_decision').filter((d) => (EN_ATTENTE as readonly string[]).includes(d.statut ?? '')))
const bloquantes = computed(() => decisions.value.filter((d) => d.champs.some((c) => c.cle === 'bloquant' && c.valeur === true)).length)
const lots = computed(() => (Array.isArray(props.fiche.brut['lots']) ? (props.fiche.brut['lots'] as readonly { statut?: string; livreLe?: string | null }[]) : []))
const livres = computed(() => lots.value.filter((l) => l.statut === 'livre' || (l.livreLe !== undefined && l.livreLe !== null)).length)
const valeur = computed(() => (niveau.value === null || niveau.value.valeur === null ? null : n(niveau.value.valeur, 'dixieme')))
</script>

<template>
  <section
    class="scorecard"
    :aria-label="t('scorecard.titre')"
  >
    <button
      type="button"
      class="tuile"
      data-testid="tuile-qualification"
      @click="emit('ouvrir', 'qualification-valeur')"
    >
      <span class="legende">{{ t('scorecard.qualification') }}</span>
      <span class="valeur">{{ t('scorecard.qualification_valeur', { n: completude }) }}</span>
    </button>
    <button
      type="button"
      class="tuile"
      data-testid="tuile-valeur"
      @click="emit('ouvrir', 'qualification-valeur')"
    >
      <span class="legende">{{ t('scorecard.valeur.legende') }}</span>
      <span class="valeur">{{ valeur === null ? t('scorecard.valeur.aucune') : t('scorecard.valeur.sur_cinq', { n: valeur }) }}</span>
    </button>
    <button
      type="button"
      class="tuile"
      :class="{ 'tuile--alerte': bloquantes > 0 }"
      data-testid="tuile-decisions"
      @click="emit('ouvrir', 'gouvernance')"
    >
      <span class="legende">{{ t('scorecard.decisions') }}</span>
      <span class="valeur">{{ t('scorecard.decisions_valeur', { n: decisions.length, b: bloquantes }) }}</span>
    </button>
    <button
      type="button"
      class="tuile"
      data-testid="tuile-lots"
      @click="emit('ouvrir', 'realisation')"
    >
      <span class="legende">{{ t('scorecard.lots') }}</span>
      <span class="valeur">{{ t('scorecard.lots_valeur', { n: livres, total: lots.length }) }}</span>
    </button>
  </section>
</template>

<style scoped>
.scorecard { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; }
.tuile { display: grid; min-width: 0; gap: 0.25rem; align-content: start; text-align: left; font: inherit; color: var(--texte); padding: 0.85rem 1.15rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); cursor: pointer; transition: border-color var(--duree-effet) ease; }
@media (max-width: 56.25rem) { .tuile { grid-template-columns: minmax(0, 1fr); } }
.tuile:hover { border-color: var(--couleur-accent); }
.tuile:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.tuile--alerte { border-color: var(--statut-attente); }
.legende { font-size: 0.72rem; font-weight: 600; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.valeur { font-size: 1.35rem; font-weight: 700; line-height: 1.2; }
@media (max-width: 900px) { .scorecard { display: flex; flex-wrap: wrap; } .scorecard > .tuile { flex: 1 1 11rem; } }
</style>
