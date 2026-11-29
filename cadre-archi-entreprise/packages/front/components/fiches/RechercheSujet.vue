<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useReferences } from '~/composables/useReferences'
import type { Reference } from '~/utils/references'

/**
 * Écran de recherche des sujets de l'ordre du jour : un champ de recherche et, dessous, les résultats toujours visibles
 * (« ID · libellé · statut »). On ajoute autant de sujets qu'on veut sans refermer ; le serveur ne propose que ce qui est
 * inscriptible (ADR décidables, initiatives actives).
 */
const props = defineProps<{ dejaPris: readonly string[] }>()
const emit = defineEmits<{ ajoute: [sujet: Reference]; ferme: [] }>()
const { t } = useI18n()
const dialogue = ref<HTMLDialogElement | null>(null)
const champ = ref<HTMLInputElement | null>(null)
const saisie = ref('')
const ajoutes = ref<readonly string[]>([])
const { suggestions, etat, saisir, chercher, arreter } = useReferences(useApi().lire, () => ({ types: ['adr', 'initiative'], pour: 'ordre_du_jour' as const }))
const precedent = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)

onMounted(() => {
  dialogue.value?.showModal()
  void chercher('')
  champ.value?.focus()
})
onBeforeUnmount(() => {
  arreter()
  if (dialogue.value?.open) dialogue.value.close()
  precedent?.focus()
})
const pris = (id: string): boolean => props.dejaPris.includes(id) || ajoutes.value.includes(id)
const ajouter = (r: Reference): void => {
  if (pris(r.id)) return
  ajoutes.value = [...ajoutes.value, r.id]
  emit('ajoute', r)
}
</script>

<template>
  <dialog
    ref="dialogue"
    class="dialogue"
    aria-labelledby="dlg-sujet"
    @close="emit('ferme')"
    @cancel="emit('ferme')"
  >
    <h2 id="dlg-sujet">
      {{ t('seance.ajouter_sujet_titre') }}
    </h2>
    <p class="aide">
      {{ t('seance.ajouter_sujet_aide') }}
    </p>
    <label
      for="recherche-sujet"
      class="visuel-cache"
    >{{ t('seance.ajouter_sujet_champ') }}</label>
    <input
      id="recherche-sujet"
      ref="champ"
      v-model="saisie"
      type="search"
      autocomplete="off"
      :placeholder="t('seance.ajouter_sujet_champ')"
      @input="saisir(saisie)"
    >
    <p
      class="visuel-cache"
      role="status"
    >
      {{ t('reference.nb_suggestions', { n: suggestions.length }, suggestions.length) }}
    </p>
    <ul
      v-if="suggestions.length > 0"
      class="resultats"
    >
      <li
        v-for="r in suggestions"
        :key="r.id"
      >
        <IdLink
          :id="r.id"
          :titre="r.titre"
        />
        <Pill
          :type="r.type"
          :code="r.statut"
        />
        <span
          v-if="pris(r.id)"
          class="pris"
        >{{ t('seance.sujet_ajoute') }}</span>
        <button
          v-else
          type="button"
          class="ajouter"
          :aria-label="`${t('seance.sujet_ajouter')} ${r.id}`"
          @click="ajouter(r)"
        >
          {{ t('seance.sujet_ajouter') }}
        </button>
      </li>
    </ul>
    <p
      v-else-if="etat === 'repos'"
      class="aide"
    >
      {{ t('seance.sujet_aucun') }}
    </p>
    <div class="boutons">
      <button
        type="button"
        class="secondaire"
        @click="dialogue?.close()"
      >
        {{ t('seance.fermer') }}
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.dialogue { width: min(40rem, 94vw); padding: 1.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.dialogue::backdrop { background: color-mix(in srgb, var(--texte) 45%, transparent); }
h2 { margin: 0 0 0.25rem; font-size: 1.15rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
input[type='search'] { box-sizing: border-box; width: 100%; font: inherit; padding: 0.55rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input[type='search']:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.resultats { list-style: none; margin: 0.75rem 0 0; padding: 0; display: grid; max-height: 50vh; overflow-y: auto; }
.resultats li { display: flex; align-items: center; flex-wrap: wrap; gap: 0.6rem; padding: 0.5rem 0.25rem; border-bottom: 1px solid var(--bordure); }
.resultats li > :first-child { flex: 1; min-width: 0; }
.pris { color: var(--texte-secondaire); font-size: 0.875rem; }
.boutons { display: flex; justify-content: flex-end; margin-top: 1rem; }
button { font: inherit; padding: 0.3rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
