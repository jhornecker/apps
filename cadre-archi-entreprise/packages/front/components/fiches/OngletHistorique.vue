<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import Historique from '~/components/socle/Historique.vue'
import type { EntreeHistoriqueApi } from '~/utils/historique'

/**
 * Historique de l'objet : chargé à l'ouverture de l'onglet (`GET /objets/:id/historique`). Chaque écriture montre ses changements
 * (champ, avant → après), sa source et son motif ; les clés budget n'y figurent que si l'extension Budget est active (le serveur filtre).
 */
const props = defineProps<{ id: string }>()
const api = useApi()
const { libelle, charger: chargerParametrage } = useParametrage()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const entrees = ref<readonly EntreeHistoriqueApi[]>([])

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    entrees.value = await api.lire<EntreeHistoriqueApi[]>(`objets/${encodeURIComponent(props.id)}/historique`)
    // Les lignes de tableau à code (portefeuilles) se montrent par leur libellé : le paramétrage n'est lu que si une ligne en porte un.
    if (entrees.value.some((e) => e.changements.some((c) => c.cle !== null))) await chargerParametrage()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, charger)
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="charger"
  />
  <Historique
    v-else
    :entrees="entrees"
    :libelle-cle="libelle"
  />
</template>
