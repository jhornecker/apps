<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import Historique from '~/components/socle/Historique.vue'
import type { EntreeHistoriqueApi, HistoriqueObjetApi } from '~/utils/historique'
import type { NomsApi } from '~/utils/personnes'

/**
 * Historique de l'objet : chargé à l'ouverture de l'onglet (`GET /objets/:id/historique`). Chaque écriture montre ses changements
 * (champ, avant → après), sa source et son motif ; les clés budget n'y figurent que si l'extension Budget est active (le serveur filtre).
 */
const props = defineProps<{ id: string }>()
const { t } = useI18n()
const api = useApi()
const { libelle, charger: chargerParametrage } = useParametrage()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const entrees = ref<readonly EntreeHistoriqueApi[]>([])
const noms = ref<NomsApi>({})
/** Filtre « Via l'assistant seulement » (UX-E13-F03) : le serveur filtre (`?canal=assistant`), le front ne trie rien. */
const assistant = ref(false)

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    const lu = await api.lire<HistoriqueObjetApi>(`objets/${encodeURIComponent(props.id)}/historique${assistant.value ? '?canal=assistant' : ''}`)
    entrees.value = lu.entrees
    noms.value = lu.noms
    // Les lignes de tableau à code (portefeuilles) se montrent par leur libellé : le paramétrage n'est lu que si une ligne en porte un.
    if (entrees.value.some((e) => e.changements.some((c) => c.cle !== null))) await chargerParametrage()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, charger)
watch(assistant, charger)
</script>

<template>
  <label class="filtre">
    <input
      v-model="assistant"
      type="checkbox"
    >
    {{ t('historique.filtre.assistant') }}
  </label>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="charger"
  />
  <Historique
    v-else
    :entrees="entrees"
    :noms="noms"
    :libelle-cle="libelle"
  />
</template>

<style scoped>
.filtre { display: inline-flex; align-items: center; gap: 0.5rem; margin-bottom: 0.75rem; font-size: 0.875rem; cursor: pointer; }
.filtre input { accent-color: var(--couleur-accent); }
</style>
