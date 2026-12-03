<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { corpsDepuis, DEBUTS_EXERCICE, periodeExercice, saisieDepuis, type CorpsBudget, type ParametrageBudgetApi, type SaisieBudget } from '~/utils/budget'
import EnveloppesSaisie from './EnveloppesSaisie.vue'

/**
 * Paramétrage du budget (UX-E03-F01) : exercice fiscal, coût moyen du j·h, enveloppes capex / opex par portefeuille et par exercice,
 * enveloppes globales (avec le revex, qui n'existe qu'ici) et seuils de la vue capacitaire. Modifiable par l'architecte seulement ;
 * le serveur valide et écrit `parametrage/portefeuilles.yaml`, ce composant ne fait que saisir et émettre.
 */
const props = defineProps<{ donnees: ParametrageBudgetApi; modifiable: boolean; occupe?: boolean; erreur?: string }>()
const emit = defineEmits<{ enregistrer: [corps: CorpsBudget] }>()
const { t, n } = useI18n()

const saisie = ref<SaisieBudget>(saisieDepuis(props.donnees))
const invalides = ref<readonly string[]>([])
watch(() => props.donnees, (d) => {
  saisie.value = saisieDepuis(d)
  invalides.value = []
})

const exemple = computed(() => {
  const debut = Number(saisie.value.debut)
  const annee = 2027
  const p = periodeExercice(debut, annee)
  return t('budget.exercice.exemple', { annee: String(annee), debut: t(`budget.mois.${String(p.debut)}`), fin: t(`budget.mois.${String(p.fin)}`), anneeFin: String(p.anneeFin) })
})

const envoyer = (): void => {
  if (!props.modifiable || props.occupe === true) return
  const r = corpsDepuis(saisie.value)
  invalides.value = r.erreurs
  if (r.corps !== null) emit('enregistrer', r.corps)
}
</script>

<template>
  <form
    class="budget"
    :aria-label="t('budget.titre')"
    novalidate
    @submit.prevent="envoyer"
  >
    <p
      v-if="donnees.erreur !== null"
      class="alerte"
      role="alert"
    >
      {{ t('budget.fichier_invalide', { erreur: donnees.erreur }) }}
    </p>
    <p
      v-if="!modifiable"
      class="aide"
    >
      {{ t('budget.lecture_seule') }}
    </p>

    <Carte :titre="t('budget.exercice.titre')">
      <p class="aide">
        {{ t('budget.exercice.aide') }}
      </p>
      <div class="champs">
        <label>
          {{ t('budget.exercice.debut') }}
          <select
            v-model="saisie.debut"
            class="selecteur"
            :disabled="!modifiable"
          >
            <option
              v-for="m in DEBUTS_EXERCICE"
              :key="m"
              :value="String(m)"
            >
              {{ t(`budget.mois.${String(m)}`) }}
            </option>
          </select>
        </label>
        <p class="exemple">
          {{ exemple }}
        </p>
      </div>
    </Carte>

    <Carte :titre="t('budget.cout.titre')">
      <p class="aide">
        {{ t('budget.cout.aide') }}
      </p>
      <label>
        {{ t('budget.cout.global') }}
        <input
          v-model="saisie.coutJourSquad"
          type="text"
          inputmode="numeric"
          :disabled="!modifiable"
          :aria-invalid="invalides.includes('coutJourSquad')"
        >
      </label>
      <label>
        {{ t('budget.cout.coefficient') }}
        <input
          v-model="saisie.coefficientProjet"
          type="text"
          inputmode="decimal"
          :disabled="!modifiable"
          :aria-invalid="invalides.includes('coefficientProjet')"
        >
      </label>
      <p class="aide">
        {{ t('budget.cout.coefficient_aide') }}
      </p>
    </Carte>

    <Carte :titre="t('budget.globales.titre')">
      <p class="aide">
        {{ t('budget.globales.aide') }}
      </p>
      <EnveloppesSaisie
        v-if="modifiable"
        v-model:lignes="saisie.globales"
        identifiant="globale"
        :avec-revex="true"
        :libelle="t('budget.globales.titre')"
      />
      <ul
        v-else
        class="lecture"
      >
        <li
          v-for="e in donnees.budget.enveloppesGlobales"
          :key="e.exercice"
        >
          {{ t('budget.globales.ligne', { exercice: e.exercice, capex: e.capex === null ? '–' : n(e.capex, 'montant'), opex: e.opex === null ? '–' : n(e.opex, 'montant'), revex: e.revex === null ? '–' : n(e.revex, 'montant') }) }}
        </li>
      </ul>
    </Carte>

    <Carte
      v-for="(p, k) in saisie.portefeuilles"
      :key="p.code"
      :titre="t('budget.portefeuille.titre', { portefeuille: p.libelle })"
    >
      <p class="aide">
        {{ t('budget.portefeuille.aide') }}
      </p>
      <label>
        {{ t('budget.portefeuille.cout') }}
        <input
          v-model="p.coutJourSquad"
          type="text"
          inputmode="numeric"
          :placeholder="t('budget.portefeuille.cout_defaut', { cout: saisie.coutJourSquad })"
          :disabled="!modifiable"
          :aria-invalid="invalides.includes(`portefeuilles.${String(k)}.coutJourSquad`)"
        >
      </label>
      <EnveloppesSaisie
        v-if="modifiable"
        v-model:lignes="p.enveloppes"
        :identifiant="`pf-${p.code}`"
        :avec-revex="false"
        :libelle="t('budget.portefeuille.titre', { portefeuille: p.libelle })"
      />
    </Carte>
    <EtatVide
      v-if="saisie.portefeuilles.length === 0"
      :texte="t('budget.portefeuille.aucun')"
    />

    <Carte :titre="t('budget.seuils.titre')">
      <p class="aide">
        {{ t('budget.seuils.aide') }}
      </p>
      <div class="champs">
        <label>
          {{ t('budget.seuils.allonger') }}
          <input
            v-model="saisie.seuilAllonger"
            type="text"
            inputmode="numeric"
            :disabled="!modifiable"
            :aria-invalid="invalides.includes('seuilAllonger')"
          >
        </label>
        <label>
          {{ t('budget.seuils.staffer') }}
          <input
            v-model="saisie.seuilStaffer"
            type="text"
            inputmode="numeric"
            :disabled="!modifiable"
            :aria-invalid="invalides.includes('seuilStaffer')"
          >
        </label>
      </div>
    </Carte>

    <p
      v-if="invalides.length > 0"
      class="alerte"
      role="alert"
    >
      {{ t('budget.valeurs_invalides') }}
    </p>
    <p
      v-if="erreur"
      class="alerte"
      role="alert"
    >
      {{ erreur }}
    </p>
    <div
      v-if="modifiable"
      class="actions"
    >
      <button
        type="submit"
        class="bouton principal"
        :disabled="occupe"
      >
        {{ occupe ? t('budget.enregistrement') : t('budget.enregistrer') }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.budget { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.exemple { margin: 0; color: var(--texte-secondaire); align-self: end; }
.alerte { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); background: var(--surface-douce); border: 1px solid var(--statut-attente); }
.champs { display: flex; flex-wrap: wrap; gap: 1rem 2rem; align-items: flex-end; }
label { display: grid; gap: 0.3rem; font-weight: 500; max-width: 24rem; }
input { font: inherit; padding: 0.4rem 0.55rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
input:disabled { opacity: 0.7; }
.lecture { margin: 0; padding-left: 1.2rem; }
.actions { display: flex; justify-content: flex-end; }
</style>
