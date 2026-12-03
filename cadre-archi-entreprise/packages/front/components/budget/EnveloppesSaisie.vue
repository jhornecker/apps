<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { ligneVide, type LigneSaisie } from '~/utils/budget'

/**
 * Enveloppes par exercice (capex, opex, et revex seulement au niveau global) : une ligne par exercice, chaque montant est facultatif.
 * Le composant n'est qu'un tableau de champs ; le serveur valide (exercice unique, montants positifs).
 */
const props = defineProps<{ identifiant: string; avecRevex: boolean; libelle: string }>()
const lignes = defineModel<LigneSaisie[]>('lignes', { required: true })
const { t } = useI18n()

const ajouter = (): void => {
  lignes.value = [...lignes.value, ligneVide()]
}
const retirer = (i: number): void => {
  lignes.value = lignes.value.filter((_, k) => k !== i)
}
const nom = (i: number, champ: string): string => `${props.identifiant}-${String(i)}-${champ}`
</script>

<template>
  <div class="enveloppes">
    <p
      v-if="lignes.length === 0"
      class="aide"
    >
      {{ t('budget.enveloppes.aucune') }}
    </p>
    <table
      v-else
      class="tableau-lisible"
      :aria-label="libelle"
    >
      <thead>
        <tr>
          <th scope="col">
            {{ t('budget.enveloppes.exercice') }}
          </th>
          <th scope="col">
            {{ t('budget.enveloppes.capex') }}
          </th>
          <th scope="col">
            {{ t('budget.enveloppes.opex') }}
          </th>
          <th
            v-if="avecRevex"
            scope="col"
          >
            {{ t('budget.enveloppes.revex') }}
          </th>
          <th scope="col">
            <span class="sr-only">{{ t('budget.enveloppes.actions') }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(l, i) in lignes"
          :key="i"
        >
          <td>
            <input
              :id="nom(i, 'exercice')"
              v-model="l.exercice"
              type="text"
              inputmode="numeric"
              :aria-label="t('budget.enveloppes.exercice')"
            >
          </td>
          <td>
            <input
              :id="nom(i, 'capex')"
              v-model="l.capex"
              type="text"
              inputmode="numeric"
              :aria-label="t('budget.enveloppes.capex')"
              :placeholder="t('budget.enveloppes.facultatif')"
            >
          </td>
          <td>
            <input
              :id="nom(i, 'opex')"
              v-model="l.opex"
              type="text"
              inputmode="numeric"
              :aria-label="t('budget.enveloppes.opex')"
              :placeholder="t('budget.enveloppes.facultatif')"
            >
          </td>
          <td v-if="avecRevex">
            <input
              :id="nom(i, 'revex')"
              v-model="l.revex"
              type="text"
              inputmode="numeric"
              :aria-label="t('budget.enveloppes.revex')"
              :placeholder="t('budget.enveloppes.facultatif')"
            >
          </td>
          <td>
            <button
              type="button"
              class="bouton petit"
              @click="retirer(i)"
            >
              {{ t('budget.enveloppes.retirer') }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <button
      type="button"
      class="bouton petit ajout"
      @click="ajouter"
    >
      {{ t('budget.enveloppes.ajouter') }}
    </button>
  </div>
</template>

<style scoped>
.aide { margin: 0 0 0.5rem; color: var(--texte-secondaire); }
.ajout { margin-top: 0.6rem; }
input { width: 100%; min-width: 6rem; font: inherit; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
