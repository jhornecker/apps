<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import { couleurEtatRoadmap, couleurStatutScenario } from '~/utils/scenarios'
import type { LigneScenarioApi } from '~/utils/scenarios'

/**
 * En-tête de l'écran de planification : portefeuille, scénario et statut (toujours affichés), état de la roadmap, fenêtre de 24 mois,
 * puis les actions Dupliquer, Comparer, Figer un cliché, Soumettre à décision. « Proposer un placement » (lissage) est de l'extension
 * Capacité : il n'existe pas ici. Le composant n'écrit rien ; l'écran décide, le serveur revalide.
 */
const props = defineProps<{
  portefeuilles: readonly { code: string; libelle: string }[]
  scenarios: readonly LigneScenarioApi[]
  statut: string | null
  etatRoadmap: 'officielle' | 'simulee' | 'non_arbitree' | null
  annees: readonly number[]
  peutDupliquer: boolean
  peutFiger: boolean
  peutSoumettre: boolean
  occupe: boolean
}>()
const portefeuille = defineModel<string>('portefeuille', { required: true })
const scenario = defineModel<string>('scenario', { required: true })
const annee = defineModel<number | null>('annee', { required: true })
const emit = defineEmits<{ dupliquer: []; comparer: []; figer: []; soumettre: []; nouveau: [] }>()
const { t } = useI18n()
const titreScenario = (s: LigneScenarioApi): string => `${s.id} · ${s.titre}`
const anneeAffichee = computed(() => annee.value ?? props.annees[0] ?? null)
const fin = (a: number): number => a + 1
</script>

<template>
  <div class="entete">
    <div class="groupe">
      <label class="champ">
        <span class="sr-only">{{ t('planification.en_tete.portefeuille') }}</span>
        <select
          v-model="portefeuille"
          class="selecteur"
        >
          <option
            v-for="p in portefeuilles"
            :key="p.code"
            :value="p.code"
          >{{ t('planification.en_tete.portefeuille') }} {{ p.libelle }}</option>
        </select>
      </label>
      <label class="champ">
        <span class="sr-only">{{ t('planification.en_tete.scenario') }}</span>
        <select
          v-model="scenario"
          class="selecteur"
        >
          <option
            v-for="s in scenarios"
            :key="s.id"
            :value="s.id"
          >{{ t('planification.en_tete.scenario') }} {{ titreScenario(s) }}</option>
        </select>
      </label>
      <Pill
        v-if="statut"
        :couleur="couleurStatutScenario(statut)"
        :libelle="t(`statut.scenario.${statut}`)"
      />
      <Pill
        v-if="etatRoadmap"
        :couleur="couleurEtatRoadmap(etatRoadmap)"
        :libelle="t('planification.en_tete.etat_roadmap', { etat: t(`scenarios.etat.${etatRoadmap}`) })"
      />
      <label
        v-if="anneeAffichee !== null"
        class="champ"
      >
        <span class="sr-only">{{ t('planification.en_tete.annee') }}</span>
        <select
          v-model="annee"
          class="selecteur"
        >
          <option
            v-for="a in annees"
            :key="a"
            :value="a"
          >{{ t('planification.en_tete.annee_valeur', { debut: a, fin: fin(a) }) }}</option>
        </select>
      </label>
    </div>
    <div class="groupe actions">
      <button
        v-if="peutDupliquer"
        type="button"
        class="bouton"
        :disabled="occupe"
        @click="emit('dupliquer')"
      >
        {{ t('planification.en_tete.dupliquer') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="emit('comparer')"
      >
        {{ t('planification.en_tete.comparer') }}
      </button>
      <button
        v-if="peutFiger"
        type="button"
        class="bouton"
        :disabled="occupe"
        @click="emit('figer')"
      >
        {{ t('planification.en_tete.figer') }}
      </button>
      <button
        v-if="peutSoumettre"
        type="button"
        class="bouton principal"
        :disabled="occupe"
        @click="emit('soumettre')"
      >
        {{ t('planification.en_tete.soumettre') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.entete { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem 2rem; }
/* Deux groupes : ce que l'on regarde (portefeuille, scénario, état, année) et ce que l'on peut en faire (actions). */
.groupe { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.groupe.actions { margin-left: auto; }
.selecteur, .bouton {
  font: inherit; font-size: 0.9375rem; padding: 0.45rem 0.75rem; color: var(--texte); background: var(--surface);
  border: 1px solid var(--bordure); border-radius: var(--rayon);
}
.bouton { cursor: pointer; font-weight: 500; }
.bouton:disabled { opacity: 0.55; cursor: default; }
.bouton.principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); border-color: var(--couleur-accent); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
