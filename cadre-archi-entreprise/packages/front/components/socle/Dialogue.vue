<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'

/**
 * Dialogue natif (focus piégé, Échap) : un titre, un corps et un pied d'actions (maquette 32). Le contenu et les boutons viennent des
 * slots `default` et `pied` ; le dialogue annonce `ferme` quand il se ferme (Échap, Annuler ou succès) et rend le focus au déclencheur.
 */
defineProps<{ titre: string }>()
const emit = defineEmits<{ ferme: [] }>()
const dialogue = ref<HTMLDialogElement | null>(null)
const idTitre = `dlg-${useId()}`
const precedent = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)
onMounted(() => dialogue.value?.showModal())
onBeforeUnmount(() => {
  if (dialogue.value?.open) dialogue.value.close()
  precedent?.focus()
})
defineExpose({ fermer: (): void => dialogue.value?.close() })
</script>

<template>
  <dialog
    ref="dialogue"
    class="dialogue"
    :aria-labelledby="idTitre"
    @close="emit('ferme')"
    @cancel="emit('ferme')"
  >
    <header>
      <h2 :id="idTitre">
        {{ titre }}
      </h2>
    </header>
    <div class="corps">
      <slot />
    </div>
    <footer v-if="$slots['pied']">
      <slot name="pied" />
    </footer>
  </dialog>
</template>

<style scoped>
.dialogue { width: min(38rem, 92vw); padding: 0; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); box-shadow: var(--ombre-panneau); }
.dialogue::backdrop { background: color-mix(in srgb, var(--texte) 45%, transparent); }
header { padding: 1rem 1.2rem; border-bottom: 1px solid var(--bordure); }
h2 { margin: 0; font-size: 1.05rem; overflow-wrap: anywhere; }
.corps { padding: 1.1rem 1.2rem; display: grid; gap: 0.8rem; }
footer { padding: 0.8rem 1.2rem; border-top: 1px solid var(--bordure); display: flex; justify-content: flex-end; gap: 0.5rem; }
</style>
