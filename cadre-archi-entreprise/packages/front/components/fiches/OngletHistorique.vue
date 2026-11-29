<script setup lang="ts">
import type { VersionApi } from '~/utils/fiches/types'

/** Historique de l'objet : chargé à l'ouverture de l'onglet (`GET /objets/:id/versions`). */
const props = defineProps<{ id: string }>()
const api = useApi()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const versions = ref<readonly VersionApi[]>([])

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    versions.value = await api.lire<VersionApi[]>(`objets/${encodeURIComponent(props.id)}/versions`)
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
    :versions="versions"
  />
</template>
