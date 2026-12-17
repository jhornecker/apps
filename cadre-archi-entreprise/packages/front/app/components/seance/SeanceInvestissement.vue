<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import Pill from '~/components/socle/Pill.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import { DEMANDES_INSCRITES_DEPART, DEMANDES_SOUMISES } from '~/utils/simule-demandes-budgetaires'

/**
 * Comité d'investissement : on n'y inscrit que des demandes budgétaires (PNG instances-formats/invest-01 et 02). SIMULÉ : la liste des demandes et leur
 * inscription sont locales à la page (rien n'est enregistré) ; le serveur des demandes budgétaires est à concevoir.
 */
defineProps<{ peutGerer: boolean; sansBouton?: boolean }>()
const { t } = useI18n()
const inscrites = ref<string[]>([...DEMANDES_INSCRITES_DEPART])
const ouvert = ref(false)
const choix = ref('')
const lignes = computed(() => DEMANDES_SOUMISES.filter((d) => inscrites.value.includes(d.id)))
const aInscrire = computed(() => DEMANDES_SOUMISES.filter((d) => !inscrites.value.includes(d.id)))
const total = computed(() => lignes.value.reduce((n, d) => n + d.montantK, 0))
const ouvrir = (): void => { choix.value = aInscrire.value[0]?.id ?? ''; ouvert.value = true }
defineExpose({ ouvrir })
const inscrire = (): void => {
  if (choix.value !== '') inscrites.value = [...inscrites.value, choix.value]
  ouvert.value = false
}
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'demande', libelle: t('comites.investissement.col_demande') },
  { cle: 'initiative', libelle: t('comites.investissement.col_initiative') },
  { cle: 'nature', libelle: t('comites.investissement.col_nature') },
  { cle: 'montant', libelle: t('comites.investissement.col_montant') },
  { cle: 'exercice', libelle: t('comites.investissement.col_exercice') },
  { cle: 'statut', libelle: t('comites.investissement.col_statut') },
  { cle: 'action', libelle: '' },
])
const retirer = (id: string): void => { inscrites.value = inscrites.value.filter((x) => x !== id) }
</script>

<template>
  <Carte
    :titre="t('comites.investissement.titre')"
    data-testid="seance-investissement"
  >
    <template #action>
      <span :title="t('comites.simule_aide')">
        <Pill
          :libelle="t('comites.simule')"
          couleur="attente"
        />
      </span>
      <button
        v-if="peutGerer && sansBouton !== true"
        type="button"
        class="bouton principal"
        data-testid="inscrire-demande"
        @click="ouvrir"
      >
        {{ t('comites.investissement.inscrire') }}
      </button>
    </template>
    <p class="aide">
      {{ t('comites.investissement.aide') }}
    </p>
    <p
      v-if="lignes.length === 0"
      class="aide"
    >
      {{ t('comites.investissement.vide') }}
    </p>
    <Tableau
      v-else
      :colonnes="colonnes"
      :lignes="lignes"
      class="compact"
      cle-ligne="id"
    >
      <template #cell-demande="{ ligne }">
        <strong>{{ ligne['id'] }}</strong> {{ t(`comites.investissement.demandes.${ligne['id']}`) }}
      </template>
      <template #cell-nature="{ ligne }">
        {{ t(`comites.investissement.nature.${ligne['nature']}`) }}
      </template>
      <template #cell-montant="{ ligne }">
        {{ t('comites.investissement.montant', { n: ligne['montantK'] }) }}
      </template>
      <template #cell-statut>
        <Pill
          :libelle="t('comites.investissement.statut_soumise')"
          couleur="brouillon"
        />
      </template>
      <template #cell-action="{ ligne }">
        <button
          v-if="peutGerer"
          type="button"
          class="bouton"
          @click="retirer(String(ligne['id']))"
        >
          {{ t('comites.investissement.retirer') }}
        </button>
      </template>
    </Tableau>
    <p class="aide">
      {{ t('comites.investissement.total', { n: lignes.length, montant: total }) }}
    </p>
    <p class="aide">
      {{ t('comites.investissement.issues') }}
    </p>
    <Dialogue
      v-if="ouvert"
      :titre="t('comites.investissement.inscrire_titre')"
      variante="simple"
      soumettre
      @ferme="ouvert = false"
      @soumet="inscrire"
    >
      <p class="aide">
        {{ t('comites.investissement.inscrire_aide') }}
      </p>
      <p
        v-if="aInscrire.length === 0"
        class="aide"
      >
        {{ t('comites.investissement.aucune_a_inscrire') }}
      </p>
      <label
        v-for="d in aInscrire"
        :key="d.id"
        class="option"
      >
        <input
          v-model="choix"
          type="radio"
          name="demande"
          :value="d.id"
        >
        <span>
          <strong>{{ d.id }}</strong> {{ t(`comites.investissement.demandes.${d.id}`) }}
          <small class="aide">{{ t('comites.investissement.detail', { initiative: d.initiative, montant: d.montantK, nature: t(`comites.investissement.nature.${d.nature}`), exercice: d.exercice }) }}</small>
        </span>
      </label>
      <p class="aide">
        {{ t('comites.investissement.creer_aide') }}
        <a
          href="/budget"
          target="_blank"
          rel="noopener"
        >{{ t('comites.investissement.lien_externe', { libelle: t('comites.investissement.creer') }) }}</a>
      </p>
      <template #pied>
        <PiedDialogue
          :valider="t('comites.investissement.inscrire_valider', { id: choix })"
          @annule="ouvert = false"
        />
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0.4rem 0; }
.option { display: flex; gap: 0.6rem; align-items: flex-start; padding: 0.6rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); margin-top: 0.5rem; }
.option small { display: block; }
.bouton { padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); font: inherit; cursor: pointer; white-space: nowrap; }
.bouton.principal { background: var(--couleur-accent); color: var(--surface); }
.compact :deep(th), .compact :deep(td) { padding: 0.4rem 0.35rem; font-size: 0.8125rem; }
.compact :deep(button) { padding: 0.2rem 0.5rem; }
</style>
