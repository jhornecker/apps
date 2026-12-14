<script setup lang="ts">
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Éditeur de description commun (UX-E27-F03) : un seul éditeur mis en forme (gras, italique, titres, listes, liens) pour tous les objets, à la place du
 * markdown brut. Le stockage reste en markdown : la valeur du champ est le texte markdown, rien ne change côté écriture.
 */
const props = defineProps<{ id: string; modelValue: string; decrit?: string | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [valeur: string] }>()
const { t } = useI18n()
const editeur = shallowRef<Editor | null>(null)
const actif = ref(0)
onMounted(() => {
  editeur.value = new Editor({
    extensions: [StarterKit.configure({ link: { openOnClick: false } }), Markdown],
    content: props.modelValue,
    contentType: 'markdown',
    editorProps: { attributes: { id: props.id, role: 'textbox', 'aria-multiline': 'true', 'aria-label': t('editeur.etiquette'), ...(props.decrit === undefined ? {} : { 'aria-describedby': props.decrit }) } },
    onUpdate: ({ editor }) => emit('update:modelValue', editor.getMarkdown()),
    onTransaction: () => { actif.value++ },
  })
})
onBeforeUnmount(() => editeur.value?.destroy())
const est = (nom: string, attrs?: Record<string, unknown>): boolean => (actif.value >= 0 && editeur.value?.isActive(nom, attrs)) === true
const lien = (): void => {
  const e = editeur.value
  if (e === null) return
  const actuel = (e.getAttributes('link')['href'] as string | undefined) ?? ''
  const url = window.prompt(t('editeur.lien_invite'), actuel)
  if (url === null) return
  if (url.trim() === '') e.chain().focus().extendMarkRange('link').unsetLink().run()
  else e.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run()
}
const gestes = [
  { cle: 'gras', actif: () => est('bold'), agir: () => editeur.value?.chain().focus().toggleBold().run() },
  { cle: 'italique', actif: () => est('italic'), agir: () => editeur.value?.chain().focus().toggleItalic().run() },
  { cle: 'titre', actif: () => est('heading', { level: 3 }), agir: () => editeur.value?.chain().focus().toggleHeading({ level: 3 }).run() },
  { cle: 'liste', actif: () => est('bulletList'), agir: () => editeur.value?.chain().focus().toggleBulletList().run() },
  { cle: 'liste_numerotee', actif: () => est('orderedList'), agir: () => editeur.value?.chain().focus().toggleOrderedList().run() },
  { cle: 'lien', actif: () => est('link'), agir: lien },
] as const
</script>

<template>
  <div class="editeur">
    <div
      class="barre"
      role="toolbar"
      :aria-label="t('editeur.barre')"
    >
      <button
        v-for="g in gestes"
        :key="g.cle"
        type="button"
        :class="{ actif: g.actif() }"
        :aria-pressed="g.actif()"
        @mousedown.prevent
        @click="g.agir()"
      >
        {{ t(`editeur.geste.${g.cle}`) }}
      </button>
    </div>
    <EditorContent
      v-if="editeur"
      :editor="editeur"
      class="contenu"
    />
  </div>
</template>

<style scoped>
.editeur { border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); }
.barre { display: flex; flex-wrap: wrap; gap: 0.25rem; padding: 0.35rem; border-bottom: 1px solid var(--bordure); }
.barre button { font: inherit; font-size: 0.85rem; padding: 0.15rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.barre button.actif { background: var(--surface-douce); border-color: var(--couleur-accent); color: var(--couleur-accent); }
.contenu :deep(.tiptap) { min-height: 9rem; padding: 0.6rem 0.8rem; outline: none; }
.contenu :deep(.tiptap:focus-visible) { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
.contenu :deep(.tiptap p) { margin: 0 0 0.5rem; }
.contenu :deep(.tiptap h3) { margin: 0.5rem 0 0.35rem; font-size: 1.05rem; }
</style>
