<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauBudget from '~/components/budget/roadmap/BandeauBudget.vue'
import SelecteurExercice from '~/components/budget/roadmap/SelecteurExercice.vue'
import CartesBudgetPortefeuille from '~/components/budget/portefeuille/CartesBudgetPortefeuille.vue'
import TableauInitiativesBudget from '~/components/budget/portefeuille/TableauInitiativesBudget.vue'
import RoadmapSimplifiee from '~/components/roadmap/RoadmapSimplifiee.vue'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import { budgetDe, type BudgetRoadmapApi } from '~/utils/budget-roadmap'
import { partiesTrimestre } from '~/utils/planification'
import type { VueRoadmapApi } from '~/utils/roadmap'

/**
 * Budget d'un portefeuille (extension Budget, UX-E03-F03, maquette 22) : bandeau du portefeuille, cartes capex / opex / revex (non réparti)
 * avec jauge et dépassement, squads de l'enveloppe, planning du portefeuille avec ses lignes par trimestre, tableau charge et coût des
 * initiatives. Deux lectures du serveur (`GET /roadmap/vues`, `GET /budget/roadmap`) sur la roadmap en vigueur ; rien n'est calculé ici.
 * Sans l'extension, la page n'existe pas : elle renvoie au Flash.
 */
const { t } = useI18n()
const api = useApi()
const route = useRoute()
const { active, charger: chargerExtensions } = useExtensions()
const { parametrage, charger: chargerParametrage, libelle } = useParametrage()

const code = computed(() => String(route.params['code'] ?? ''))
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const vue = ref<VueRoadmapApi | undefined>(undefined)
const budget = ref<BudgetRoadmapApi | undefined>(undefined)
const exercice = ref<number | null>(null)

const libelleTrimestre = (q: string): string => t('planification.trimestre', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })

const lireBudget = async (annee: number): Promise<void> => {
  const p = new URLSearchParams({ annee: String(annee) })
  if (exercice.value !== null) p.set('exercice', String(exercice.value))
  budget.value = await api.lire<BudgetRoadmapApi>(`budget/roadmap?${p.toString()}`)
  exercice.value = budget.value.exercice
}

const charger = async (): Promise<void> => {
  await chargerExtensions()
  if (!active('budget')) {
    await navigateTo('/flash')
    return
  }
  try {
    await chargerParametrage()
    definirEcran({ titre: t('budget.portefeuille_budget.titre', { portefeuille: libelle(code.value) }) })
    vue.value = await api.lire<VueRoadmapApi>('roadmap/vues')
    await lireBudget(vue.value.fenetre.annee)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
const changerExercice = async (e: number): Promise<void> => {
  exercice.value = e
  try {
    await lireBudget(vue.value?.fenetre.annee ?? e)
  } catch {
    etat.value = 'erreur'
  }
}

/** La vue de la roadmap restreinte à ce portefeuille (une seule bande). */
const vueDuPortefeuille = computed<VueRoadmapApi | undefined>(() => (vue.value === undefined ? undefined : { ...vue.value, bandes: vue.value.bandes.filter((b) => b.portefeuille === code.value) }))
const bande = computed(() => vueDuPortefeuille.value?.bandes[0])
const connu = computed(() => bande.value !== undefined && budgetDe(budget.value, code.value) !== undefined)
const nbInitiatives = computed(() => budgetDe(budget.value, code.value)?.initiatives.length ?? 0)

onMounted(charger)
definirEcran({ titre: t('budget.portefeuille_budget.titre', { portefeuille: libelle(code.value) }) })
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="() => { etat = 'chargement'; void charger() }"
  />
  <div
    v-else-if="budget && vueDuPortefeuille"
    class="page"
  >
    <div class="entete">
      <h1>{{ t('budget.portefeuille_budget.titre', { portefeuille: libelle(code) }) }}</h1>
      <Pill
        v-if="connu"
        :libelle="`${t('budget.portefeuille_budget.initiatives', { n: nbInitiatives }, nbInitiatives)} · ${bande?.source.type === 'scenario' ? t('budget.portefeuille_budget.scenario', { id: bande.source.id }) : t('budget.portefeuille_budget.souhaite')}`"
        couleur="conforme"
      />
      <NuxtLink
        to="/roadmap"
        class="retour"
      >
        {{ t('budget.portefeuille_budget.retour') }}
      </NuxtLink>
      <SelecteurExercice
        class="selecteur"
        :exercices="budget.exercices"
        :model-value="budget.exercice"
        @update:model-value="changerExercice"
      />
    </div>
    <p
      v-if="!connu"
      class="note"
    >
      {{ t('budget.portefeuille_budget.inconnu') }}
    </p>
    <template v-else>
      <BandeauBudget
        :budget="budget"
        :portefeuille="code"
      />
      <CartesBudgetPortefeuille
        :budget="budget"
        :portefeuille="code"
      />
      <Carte :titre="t('budget.portefeuille_budget.planning')">
        <div class="defile">
          <RoadmapSimplifiee
            :vue="vueDuPortefeuille"
            :origines="parametrage.origines"
            :libelle-trimestre="libelleTrimestre"
            :libelle-portefeuille="libelle"
            :budget="budget"
            sans-entetes
            :portefeuille-pied="code"
          />
        </div>
      </Carte>
      <TableauInitiativesBudget
        :budget="budget"
        :portefeuille="code"
        :libelle="libelle(code)"
      />
    </template>
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; }
.entete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7rem; }
.entete h1 { margin: 0; font-size: 1.35rem; }
.retour { font-size: 0.875rem; }
.selecteur { margin-left: auto; }
.defile { overflow-x: auto; container-type: inline-size; }
.note { margin: 0; color: var(--texte-secondaire); }
</style>
