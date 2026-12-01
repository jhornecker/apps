<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import LigneDependance from './LigneDependance.vue'
import type { DependancesNonTenuesApi } from '~/utils/dependances'

/**
 * Bloc « dépendances non tenues » du Flash : alertes non classées par une dérogation, rouges d'abord puis par début de la source (tri du
 * serveur), filtrables par portefeuille et origine de la source. Un état vide s'affiche quand rien n'est à signaler.
 */
const { t } = useI18n()
const api = useApi()
const { parametrage, charger: chargerParametrage, libelle } = useParametrage()
const portefeuille = ref('')
const origine = ref('')
const donnees = ref<DependancesNonTenuesApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')

const charger = async (): Promise<void> => {
  const q = new URLSearchParams()
  if (portefeuille.value !== '') q.set('portefeuille', portefeuille.value)
  if (origine.value !== '') q.set('origine', origine.value)
  try {
    const requete = q.size > 0 ? `?${q.toString()}` : ''
    donnees.value = await api.lire<DependancesNonTenuesApi>(`dependances/non-tenues${requete}`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(async () => {
  await chargerParametrage()
  await charger()
})
watch([portefeuille, origine], () => { void charger() })
const portefeuilles = computed(() => parametrage.value.portefeuilles)
const origines = computed(() => parametrage.value.origines)
</script>

<template>
  <Carte :titre="t('dependances.flash.titre')">
    <template #action>
      <span
        v-if="donnees"
        class="compte"
      >{{ t('dependances.flash.compte', { rouges: donnees.rouges, oranges: donnees.oranges }) }}</span>
    </template>
    <div class="filtres">
      <label>
        {{ t('dependances.flash.portefeuille') }}
        <select v-model="portefeuille">
          <option value="">{{ t('dependances.flash.tous') }}</option>
          <option
            v-for="p in portefeuilles"
            :key="p.code"
            :value="p.code"
          >{{ libelle(p.code) }}</option>
        </select>
      </label>
      <label>
        {{ t('dependances.flash.origine') }}
        <select v-model="origine">
          <option value="">{{ t('dependances.flash.toutes') }}</option>
          <option
            v-for="o in origines"
            :key="o"
            :value="o"
          >{{ o }}</option>
        </select>
      </label>
    </div>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur' || !donnees"
      @reessayer="charger"
    />
    <EtatVide
      v-else-if="donnees.dependances.length === 0"
      :titre="t('dependances.flash.aucune')"
      :texte="''"
    />
    <ul
      v-else
      class="liste"
    >
      <LigneDependance
        v-for="d in donnees.dependances"
        :key="d.id"
        :dependance="d"
        sens="depend_de"
        avec-source
      />
    </ul>
    <p
      v-if="donnees && donnees.classees > 0"
      class="note"
    >
      {{ t('dependances.flash.classees', { n: donnees.classees }) }}
    </p>
  </Carte>
</template>

<style scoped>
.filtres { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.5rem; }
.filtres label { display: grid; gap: 0.15rem; font-size: 0.85rem; color: var(--texte-secondaire); }
select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.liste { list-style: none; margin: 0; padding: 0; }
.compte, .note { color: var(--texte-secondaire); font-size: 0.85rem; margin: 0; }
</style>
