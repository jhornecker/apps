<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import Pill from '~/components/socle/Pill.vue'
import { couleurStatutScenario, type LigneScenarioApi } from '~/utils/scenarios'
import FormulaireScenario from './FormulaireScenario.vue'

/** Liste des scénarios, filtrable par portefeuille : brouillons compris, visibles de tout rôle reconnu. */
const emit = defineEmits<{ ouvrir: [id: string] }>()
const { t } = useI18n()
const api = useApi()
const session = useSession()
const { parametrage, charger: chargerParametrage, libelle } = useParametrage()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const lignes = ref<readonly LigneScenarioApi[]>([])
const filtre = ref('')
const creation = ref(false)

const charger = async (): Promise<void> => {
  try {
    lignes.value = await api.lire<LigneScenarioApi[]>(filtre.value === '' ? 'scenarios' : `scenarios?portefeuille=${encodeURIComponent(filtre.value)}`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(async () => {
  await chargerParametrage()
  await charger()
})
watch(filtre, () => void charger())
const peutCreer = computed(() => session.aRole('architecte', 'porteur'))
const fait = async (id: string): Promise<void> => {
  creation.value = false
  await charger()
  emit('ouvrir', id)
}
defineExpose({ charger })
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="charger"
  />
  <Carte
    v-else
    :titre="t('scenarios.liste.titre')"
  >
    <template #action>
      <BoutonPlus
        v-if="peutCreer"
        :libelle="t('scenarios.creer.ouvrir')"
        @click="creation = true"
      />
    </template>
    <FormulaireScenario
      v-if="creation"
      :portefeuille="filtre === '' ? undefined : filtre"
      @fait="fait"
      @annule="creation = false"
    />
    <label class="filtre">
      {{ t('scenarios.liste.filtre_portefeuille') }}
      <select v-model="filtre">
        <option value="">{{ t('scenarios.liste.tous') }}</option>
        <option
          v-for="p in parametrage.portefeuilles"
          :key="p.code"
          :value="p.code"
        >{{ p.libelle }}</option>
      </select>
    </label>
    <EtatVide
      v-if="lignes.length === 0"
      :titre="t('scenarios.titre')"
      :texte="t('scenarios.liste.vide')"
    />
    <div
      v-else
      class="defile"
    >
      <table>
        <thead>
          <tr>
            <th scope="col">
              {{ t('scenarios.liste.colonne.id') }}
            </th>
            <th scope="col">
              {{ t('scenarios.liste.colonne.titre') }}
            </th>
            <th scope="col">
              {{ t('scenarios.liste.colonne.portefeuille') }}
            </th>
            <th scope="col">
              {{ t('scenarios.liste.colonne.statut') }}
            </th>
            <th scope="col">
              {{ t('scenarios.liste.colonne.placements') }}
            </th>
            <th scope="col">
              {{ t('scenarios.liste.colonne.elu_par') }}
            </th>
            <th scope="col">
              {{ t('scenarios.liste.colonne.alertes') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in lignes"
            :key="l.id"
          >
            <th scope="row">
              <button
                type="button"
                class="lien"
                :aria-label="`${t('scenarios.liste.ouvrir')} : ${l.id}`"
                @click="emit('ouvrir', l.id)"
              >
                {{ l.id }}
              </button>
            </th>
            <td>{{ l.titre }}</td>
            <td>{{ libelle(l.portefeuille) }}</td>
            <td>
              <Pill
                :couleur="couleurStatutScenario(l.statut)"
                :libelle="t(`statut.scenario.${l.statut}`)"
              />
            </td>
            <td>{{ l.placements }}</td>
            <td>
              <IdLink
                v-if="l.eluPar"
                :id="l.eluPar"
              />
            </td>
            <td>
              <Pill
                v-if="l.alertes > 0"
                couleur="attente"
                :libelle="t('scenarios.liste.alertes', { n: l.alertes })"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </Carte>
</template>

<style scoped>
.filtre { display: inline-grid; gap: 0.25rem; margin-bottom: 0.75rem; color: var(--texte-secondaire); }
select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.defile { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--bordure); vertical-align: top; }
thead th { color: var(--texte-secondaire); font-weight: 600; }
tbody th { font-weight: 400; }
.lien { font: inherit; background: none; border: none; padding: 0; color: var(--couleur-accent); cursor: pointer; text-decoration: underline; }
</style>
