<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import { useChoixCampagne } from '~/composables/useChoixCampagne'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { CoutValeurApi } from '~/utils/cout-valeur'
import type { GrilleCampagneApi, LigneGrilleCampagneApi } from '~/utils/grille-campagne'

/**
 * Simulation « retenir les quick wins » (arbitrage de l'exercice) : les initiatives du quart « coût faible, valeur forte » du graphe, pas encore retenues, dont
 * les prérequis sont retenus (déjà, ou dans la même simulation). SIMULÉ en maquette : la sélection et l'effet sont calculés ici sur les chiffres de la grille et du
 * graphe (le serveur devra porter ce calcul) ; seul « Garder » écrit, par les commandes existantes de la case de retenue. « Annuler » n'écrit rien.
 */
const props = defineProps<{ grille: GrilleCampagneApi }>()
const emit = defineEmits<{ ferme: []; modifie: [] }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
const api = useApiBudget()
const donnees = ref<CoutValeurApi | null>(null)
const erreur = ref(false)
const ecriture = ref(false)
const choix = useChoixCampagne(() => undefined)
onMounted(async () => {
  try { donnees.value = await api.lireCoutValeurCampagne({ campagne: props.grille.campagne, portefeuille: null }) } catch { erreur.value = true }
})

const lignes = computed(() => new Map<string, LigneGrilleCampagneApi>(props.grille.blocs.flatMap((b) => b.groupes.flatMap((g) => g.lignes)).map((l) => [l.initiative, l])))
/** « Retenue » = la case de la grille est cochée (retenue, projetée ou planifiée) ; `dedans` du graphe dit seulement que le coût tient dans l'enveloppe. */
const coche = (id: string): boolean | undefined => lignes.value.get(id)?.choix.coche
const candidats = computed(() => (donnees.value?.points ?? []).filter((p) => p.quadrant === 'quick_wins' && coche(p.initiative) === false && lignes.value.get(p.initiative)?.modifiable.choix === true))
/** Point fixe : une initiative est retenue si tous ses prérequis non tenus sont eux-mêmes retenus par la simulation. */
const retenues = computed<ReadonlySet<string>>(() => {
  const ids = new Set(candidats.value.map((p) => p.initiative))
  let change = true
  while (change) {
    change = false
    for (const id of [...ids]) {
      const manque = lignes.value.get(id)?.dependancesNonTenues ?? []
      if (manque.some((m) => !ids.has(m))) { ids.delete(id); change = true }
    }
  }
  return ids
})
const manquants = (id: string): string => (lignes.value.get(id)?.dependancesNonTenues ?? []).filter((m) => !retenues.value.has(m)).join(', ')
const points = computed(() => donnees.value?.points ?? [])
/** Chiffres de la grille (build de l'exercice, pas le coût total du graphe) : « retenus » est la somme des blocs, la valeur vient des notes du graphe. */
const buildDe = (id: string): number => lignes.value.get(id)?.buildExercice ?? 0
const avant = computed(() => {
  const dedans = points.value.filter((p) => coche(p.initiative) === true)
  return { retenus: props.grille.blocs.reduce((s, b) => s + b.retenu, 0), valeur: dedans.reduce((s, p) => s + p.valeur, 0), nombre: dedans.length }
})
const ajout = computed(() => candidats.value.filter((p) => retenues.value.has(p.initiative)))
const apres = computed(() => ({ retenus: avant.value.retenus + ajout.value.reduce((s, p) => s + buildDe(p.initiative), 0), valeur: avant.value.valeur + ajout.value.reduce((s, p) => s + p.valeur, 0), nombre: avant.value.nombre + ajout.value.length }))
const base = computed(() => (props.grille.blocs.every((b) => b.base === null) ? null : props.grille.blocs.reduce((s, b) => s + (b.base ?? 0), 0)))
const nombre = (v: number): string => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })

const garder = async (): Promise<void> => {
  ecriture.value = true
  const annuelle = props.grille.nature === 'annuelle'
  for (const p of ajout.value) {
    const l = lignes.value.get(p.initiative)
    if (l === undefined) continue
    await (annuelle ? choix.projeter(l, props.grille.exercice, true) : choix.retenir(l, props.grille.campagne, true))
  }
  ecriture.value = false
  emit('modifie')
  emit('ferme')
}
</script>

<template>
  <section
    class="simulation"
    data-testid="simulation-quick-wins"
  >
    <header>
      <h3>{{ t('budget_simulation.titre') }}</h3>
      <span class="etiquette">{{ t('budget_simulation.non_enregistree') }}</span>
    </header>
    <p class="discret">
      {{ t('budget_simulation.aide') }}
    </p>
    <p
      v-if="erreur"
      role="alert"
    >
      {{ t('budget_simulation.erreur') }}
    </p>
    <p
      v-else-if="donnees === null"
      class="discret"
    >
      {{ t('budget_simulation.chargement') }}
    </p>
    <template v-else>
      <p v-if="candidats.length === 0">
        {{ t('budget_simulation.aucun') }}
      </p>
      <template v-else>
        <p>{{ t('budget_simulation.resume', { total: candidats.length, retenus: ajout.length, ecartes: candidats.length - ajout.length }) }}</p>
        <ul class="candidats">
          <li
            v-for="p in candidats"
            :key="p.initiative"
          >
            <span><code>{{ p.initiative }}</code> {{ p.titre }}</span>
            <span
              class="etat"
              :class="{ ecartee: !retenues.has(p.initiative) }"
            >{{ t(retenues.has(p.initiative) ? 'budget_simulation.retenue' : 'budget_simulation.ecartee') }}</span>
            <small
              v-if="!retenues.has(p.initiative)"
              class="discret"
            >{{ t('budget_simulation.prerequis', { liste: manquants(p.initiative) }) }}</small>
          </li>
        </ul>
        <p class="discret">
          {{ t('budget_simulation.regle_prerequis') }}
        </p>
        <h4>{{ t('budget_simulation.effet.titre') }} <small class="discret">{{ t('budget_simulation.effet.aide') }}</small></h4>
        <ul class="effet">
          <li><span>{{ t('budget_simulation.effet.retenus') }}</span><span>{{ t('budget_simulation.effet.avant_apres', { avant: formaterMontantK(avant.retenus), apres: formaterMontantK(apres.retenus) }) }}</span></li>
          <li><span>{{ t('budget_simulation.effet.valeur') }}</span><span>{{ t('budget_simulation.effet.avant_apres', { avant: nombre(avant.valeur), apres: nombre(apres.valeur) }) }}</span></li>
          <li v-if="base !== null">
            <span>{{ t('budget_simulation.effet.reste') }}</span><span>{{ t('budget_simulation.effet.avant_apres', { avant: formaterMontantK(base - avant.retenus), apres: formaterMontantK(base - apres.retenus) }) }}</span>
          </li>
          <li><span>{{ t('budget_simulation.effet.nombre') }}</span><span>{{ t('budget_simulation.effet.avant_apres', { avant: avant.nombre, apres: apres.nombre }) }}</span></li>
        </ul>
        <p class="discret">
          {{ t('budget_simulation.effet.simule') }}
        </p>
      </template>
      <div class="actions">
        <button
          v-if="ajout.length > 0"
          type="button"
          class="principal"
          :disabled="ecriture"
          data-testid="simulation-garder"
          @click="garder"
        >
          {{ ecriture ? t('budget_simulation.en_cours') : t('budget_simulation.garder') }}
        </button>
        <button
          type="button"
          data-testid="simulation-annuler"
          :disabled="ecriture"
          @click="emit('ferme')"
        >
          {{ t(ajout.length > 0 ? 'budget_simulation.annuler' : 'budget_simulation.fermer') }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.simulation { display: grid; gap: 0.6rem; }
header { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
h3, h4, p { margin: 0; }
.etiquette { font-size: 0.75rem; font-weight: 600; padding: 0.1rem 0.6rem; border-radius: 999px; background: var(--surface-douce); }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.3rem 0.5rem; padding: 0.4rem 0; border-top: 1px solid var(--bordure); font-size: 0.88rem; }
.etat { font-size: 0.75rem; font-weight: 700; padding: 0.1rem 0.5rem; border-radius: 999px; background: var(--surface-douce); }
.etat.ecartee { background: var(--surface-secondaire); border: 1px solid var(--bordure-forte); }
li small { flex-basis: 100%; }
.actions { display: flex; gap: 0.6rem; flex-wrap: wrap; margin-top: 0.4rem; }
.actions button { font: inherit; font-weight: 600; padding: 0.4rem 0.9rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure-forte); background: var(--surface); color: var(--texte); cursor: pointer; }
.actions .principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); border-color: var(--couleur-accent); }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
