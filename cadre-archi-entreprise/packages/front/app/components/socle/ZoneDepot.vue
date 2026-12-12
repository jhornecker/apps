<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { trierFichiers } from '~/utils/depot'

/**
 * Zone de dépôt de fichiers : glisser-déposer ou « parcourir », sans l'`<input type="file">` natif brut. L'`input` reste dans
 * le DOM (masqué visuellement) : le clic, la touche Entrée ou Espace ouvrent le sélecteur du système, et le focus se voit sur
 * toute la zone. Le type est vérifié tout de suite (extension) ; le serveur reste l'autorité sur le type et la taille.
 */
const props = defineProps<{ acceptees: readonly string[]; occupe?: boolean; multiple?: boolean }>()
const emit = defineEmits<{ fichiers: [fichiers: File[]]; refus: [noms: string[]] }>()
const { t } = useI18n()
const champ = ref<HTMLInputElement | null>(null)
/** Compteur d'entrées/sorties : survoler un enfant déclenche `dragleave` sur le parent, sans le compteur la zone clignoterait. */
const profondeur = ref(0)
const survol = computed(() => profondeur.value > 0)
const attribut = computed(() => props.acceptees.map((e) => `.${e}`).join(','))
const formats = computed(() => props.acceptees.map((e) => e.toUpperCase()).join(', '))

const recevoir = (liste: FileList | readonly File[] | null | undefined): void => {
  const fichiers = [...(liste ?? [])]
  if (fichiers.length === 0 || props.occupe === true) return
  const { acceptes, refuses } = trierFichiers(props.multiple === true ? fichiers : fichiers.slice(0, 1), props.acceptees)
  // Les fichiers d'abord : le dépôt réinitialise les messages précédents, le refus de CE dépôt doit venir après et rester affiché.
  if (acceptes.length > 0) emit('fichiers', acceptes)
  if (refuses.length > 0) emit('refus', refuses)
}
const choisir = (e: Event): void => {
  const c = e.target as HTMLInputElement
  recevoir(c.files)
  // Redéposer le même fichier doit redéclencher `change`.
  c.value = ''
}
const deposer = (e: DragEvent): void => {
  profondeur.value = 0
  recevoir(e.dataTransfer?.files)
}
</script>

<template>
  <label
    class="depot"
    :class="{ survol, occupe }"
    @dragenter.prevent="profondeur++"
    @dragover.prevent
    @dragleave="profondeur = Math.max(0, profondeur - 1)"
    @drop.prevent="deposer"
  >
    <input
      ref="champ"
      class="visuel-cache"
      type="file"
      :accept="attribut"
      :multiple="multiple"
      :disabled="occupe"
      @change="choisir"
    >
    <svg
      class="icone"
      viewBox="0 0 24 24"
      width="28"
      height="28"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
    <span class="titre">{{ survol ? t('depot.lacher') : t('depot.titre') }}</span>
    <span class="ou">{{ t('depot.ou') }} <span class="parcourir">{{ t('depot.parcourir') }}</span></span>
    <span class="aide">{{ t('depot.formats', { formats }) }}</span>
  </label>
</template>

<style scoped>
.depot {
  display: grid;
  justify-items: center;
  gap: 0.25rem;
  padding: 1.5rem 1rem;
  border: 2px dashed var(--bordure);
  border-radius: var(--rayon);
  background: var(--surface);
  color: var(--texte-secondaire);
  text-align: center;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s, color 0.15s;
}
.depot:hover,
.depot.survol { border-color: var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 6%, var(--surface)); color: var(--texte); }
.depot:focus-within { outline: 2px solid var(--couleur-accent); outline-offset: 2px; border-color: var(--couleur-accent); }
.depot.occupe { opacity: 0.6; cursor: progress; }
.icone { color: var(--couleur-accent); }
.titre { color: var(--texte); font-weight: 600; }
.parcourir { color: var(--couleur-accent); text-decoration: underline; text-underline-offset: 2px; }
.aide { font-size: 0.8125rem; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (prefers-reduced-motion: reduce) { .depot { transition: none; } }
</style>
