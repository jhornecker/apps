<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { couleurVerdict, type LigneComparaisonApi } from '~/utils/capacite'

/** Comparaison côte à côte de 2 ou 3 scénarios (L5-E01-F03) : verdict, pics, recrutement, coût, confiance. Chiffres rendus par le serveur. */
const props = defineProps<{ lignes: readonly LigneComparaisonApi[]; choix: readonly { id: string; libelle: string }[]; selection: readonly string[] }>()
const emit = defineEmits<{ choisir: [ids: readonly string[]] }>()
const { t, n } = useI18n()

const autres = (id: string): readonly { id: string; libelle: string }[] => props.choix.filter((c) => c.id !== id)
const changer = (indice: number, valeur: string): void => {
  const liste = [...props.selection]
  if (valeur === '') liste.splice(indice, 1)
  else liste[indice] = valeur
  emit('choisir', liste.filter((x) => x !== ''))
}
</script>

<template>
  <Carte :titre="t('capacite.comparaison.titre')">
    <p class="aide">
      {{ t('capacite.comparaison.aide') }}
    </p>
    <div class="choix">
      <label
        v-for="i in [1, 2]"
        :key="i"
      >
        {{ t('capacite.comparaison.autre') }}
        <select
          :value="selection[i] ?? ''"
          @change="changer(i, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">{{ t('capacite.comparaison.aucun') }}</option>
          <option
            v-for="c in autres(selection[0] ?? '')"
            :key="c.id"
            :value="c.id"
          >{{ c.libelle }}</option>
        </select>
      </label>
    </div>
    <div
      v-if="lignes.length > 1"
      class="defilement"
    >
      <table class="tableau">
        <thead>
          <tr>
            <th scope="col" />
            <th
              v-for="l in lignes"
              :key="l.scenario"
              scope="col"
            >
              <IdLink
                :id="l.scenario"
                :titre="l.titre"
              />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">
              {{ t('capacite.comparaison.verdict') }}
            </th>
            <td
              v-for="l in lignes"
              :key="l.scenario"
            >
              <Pill
                :libelle="t(`capacite.verdict.etat.${l.verdict}`)"
                :couleur="couleurVerdict(l.verdict)"
              />
            </td>
          </tr>
          <tr>
            <th scope="row">
              {{ t('capacite.comparaison.ne_rentre_pas') }}
            </th>
            <td
              v-for="l in lignes"
              :key="l.scenario"
            >
              {{ n(l.trimestresNeRentrentPas) }}
            </td>
          </tr>
          <tr>
            <th scope="row">
              {{ t('capacite.comparaison.etendus') }}
            </th>
            <td
              v-for="l in lignes"
              :key="l.scenario"
            >
              {{ n(l.trimestresEtendus) }}
            </td>
          </tr>
          <tr>
            <th scope="row">
              {{ t('capacite.comparaison.pic') }}
            </th>
            <td
              v-for="l in lignes"
              :key="l.scenario"
            >
              {{ n(l.picBesoin, 'decimal') }}
            </td>
          </tr>
          <tr>
            <th scope="row">
              {{ t('capacite.comparaison.squads') }}
            </th>
            <td
              v-for="l in lignes"
              :key="l.scenario"
            >
              {{ n(l.squadsProposees) }}
            </td>
          </tr>
          <tr>
            <th scope="row">
              {{ t('capacite.comparaison.renforts') }}
            </th>
            <td
              v-for="l in lignes"
              :key="l.scenario"
            >
              {{ n(l.recrutement.picRenforts) }}
            </td>
          </tr>
          <tr>
            <th scope="row">
              {{ t('capacite.comparaison.cout') }}
            </th>
            <td
              v-for="l in lignes"
              :key="l.scenario"
            >
              {{ n(l.coutTotal, 'montant') }}
            </td>
          </tr>
          <tr>
            <th scope="row">
              {{ t('capacite.comparaison.confiance') }}
            </th>
            <td
              v-for="l in lignes"
              :key="l.scenario"
            >
              {{ l.confiance.niveau === null ? t('capacite.tailles.aucune') : t(`code.confiance.${l.confiance.niveau}`) }}
            </td>
          </tr>
          <tr>
            <th scope="row">
              {{ t('capacite.comparaison.propositions') }}
            </th>
            <td
              v-for="l in lignes"
              :key="l.scenario"
            >
              {{ l.propositions.length === 0 ? t('capacite.tailles.aucune') : l.propositions.map((p) => t(`capacite.comparaison.proposition.${p}`)).join(', ') }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.choix { display: flex; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.75rem; }
.choix label { display: grid; gap: 0.25rem; font-size: 0.875rem; }
select { font: inherit; padding: 0.3rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); max-width: 24rem; }
.defilement { overflow-x: auto; }
.tableau { width: 100%; border-collapse: collapse; }
.tableau th, .tableau td { text-align: left; padding: 0.45rem 0.6rem; border-bottom: 1px solid var(--bordure); }
.tableau thead th { font-size: 0.8125rem; }
.tableau tbody th { color: var(--texte-secondaire); font-weight: 400; }
</style>
