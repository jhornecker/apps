<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { porteBrut } from '#porte'
import { cheminDocumentIdee } from '~/utils/ideation'
import { initiales } from '~/utils/personnes'

/**
 * Visuel d'une idée : l'image déposée (octets lus auprès du serveur, jamais une adresse externe) ou, à défaut, une tuile aux initiales du titre.
 * L'alternative textuelle est donnée par l'appelant (déjà traduite).
 */
const props = defineProps<{ id: string; visuel: string | null; titre: string; alternative: string; grand?: boolean }>()
const adresse = ref<string | null>(null)
const liberer = (): void => {
  if (adresse.value !== null) URL.revokeObjectURL(adresse.value)
  adresse.value = null
}
const charger = async (): Promise<void> => {
  liberer()
  if (props.visuel === null) return
  try {
    const r = await porteBrut(cheminDocumentIdee(props.id, props.visuel), { method: 'GET', headers: {} } as never)
    if (r.ok) adresse.value = URL.createObjectURL(await r.blob())
  } catch {
    adresse.value = null
  }
}
onMounted(charger)
watch(() => [props.id, props.visuel], charger)
onBeforeUnmount(liberer)
</script>

<template>
  <img
    v-if="adresse !== null"
    class="visuel"
    :class="{ grand }"
    :src="adresse"
    :alt="alternative"
  >
  <span
    v-else
    class="visuel tuile"
    :class="{ grand }"
    role="img"
    :aria-label="alternative"
  >{{ initiales(titre) }}</span>
</template>

<style scoped>
.visuel { display: block; flex: none; width: 3rem; height: 3rem; border-radius: var(--rayon); object-fit: cover; }
.visuel.grand { width: 100%; height: 11rem; }
.tuile {
  display: grid; place-items: center; font-weight: 700; font-size: 1.1rem; color: var(--couleur-accent);
  background: color-mix(in srgb, var(--couleur-accent) 14%, var(--surface));
}
.tuile.grand { font-size: 3rem; }
</style>
