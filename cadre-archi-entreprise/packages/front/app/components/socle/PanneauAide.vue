<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { rubriqueDeRoute } from '~/utils/menu'
import { texteAide } from '~/utils/aide'

/**
 * Aide « ? » : panneau à droite avec le mode d'emploi propre à la page (fichier texte `app/aide/<rubrique>.md`) et, en second onglet, un raccourci vers
 * l'assistant. Les définitions de chiffres restent dans le ⓘ. Échap ferme et rend le focus au bouton « ? Aide ».
 */
defineProps<{ decale?: boolean }>()
const { t } = useI18n()
const route = useRoute()
const { ouvert, fermer } = useAide()
const chat = useChat()
const ecran = useEcran()
const onglet = ref('mode_emploi')
const racine = ref<HTMLElement | null>(null)
const texte = computed(() => texteAide(rubriqueDeRoute(route.path)?.cle))
const page = computed(() => ecran.value.titre ?? '')
const onglets = computed(() => [
  { cle: 'mode_emploi', libelle: t('aide.mode_emploi') },
  { cle: 'assistant', libelle: t('aide.assistant') },
])
const rendreFocus = (): void => {
  nextTick(() => document.querySelector<HTMLElement>('.bouton-aide')?.focus()).catch(() => undefined)
}
const fermerEtRendre = (): void => {
  fermer()
  rendreFocus()
}
const surTouche = (e: KeyboardEvent): void => {
  if (e.key === 'Escape' && ouvert.value) fermerEtRendre()
}
const poser = async (): Promise<void> => {
  fermer()
  await chat.preparer(t('aide.assistant_question', { page: page.value }))
}
watch(() => route.path, () => {
  fermer()
  onglet.value = 'mode_emploi'
})
watch(ouvert, async (v) => {
  if (!v) return
  await nextTick()
  racine.value?.focus()
})
onMounted(() => document.addEventListener('keydown', surTouche))
onBeforeUnmount(() => document.removeEventListener('keydown', surTouche))
</script>

<template>
  <section
    v-if="ouvert"
    ref="racine"
    class="aide"
    :class="{ decale }"
    tabindex="-1"
    :aria-label="t('aide.region')"
  >
    <header class="entete">
      <h2>{{ t('aide.titre') }}</h2>
      <button
        type="button"
        class="fermer"
        :aria-label="t('aide.fermer')"
        @click="fermerEtRendre"
      >
        {{ t('aide.croix') }}
      </button>
    </header>
    <Onglets
      v-model="onglet"
      :onglets="onglets"
      :etiquette="t('aide.onglets')"
    >
      <div class="corps">
        <template v-if="onglet === 'mode_emploi'">
          <Markdown :source="texte" />
          <p class="note">
            {{ t('aide.definitions') }}
          </p>
        </template>
        <template v-else>
          <p>{{ t('aide.assistant_texte') }}</p>
          <button
            type="button"
            class="poser"
            @click="poser"
          >
            {{ t('aide.assistant_bouton') }}
          </button>
        </template>
      </div>
    </Onglets>
  </section>
</template>

<style scoped>
.aide { position: fixed; top: 0; right: 0; bottom: 0; z-index: 28; display: flex; flex-direction: column; width: min(26rem, 100vw); padding: 0 1.25rem 1.25rem; overflow-y: auto; background: var(--surface); border-left: 1px solid var(--bordure); box-shadow: var(--ombre-panneau); outline: none; }
.aide.decale { right: var(--chat-largeur); }
.entete { display: flex; align-items: center; justify-content: space-between; min-height: var(--barre-hauteur); }
.entete h2 { margin: 0; font-size: 1.1rem; }
.fermer { width: 2.2rem; height: 2.2rem; font: inherit; font-size: 1.4rem; line-height: 1; color: var(--texte); background: none; border: 1px solid var(--bordure); border-radius: var(--rayon); cursor: pointer; }
.corps { padding-top: 0.75rem; }
.note { margin-top: 1.25rem; font-size: 0.85rem; color: var(--texte-secondaire); }
.poser { font: inherit; padding: 0.5rem 1rem; color: var(--couleur-sur-accent); background: var(--couleur-accent); border: 0; border-radius: var(--rayon); cursor: pointer; }
@media (max-width: 900px) { .aide, .aide.decale { right: 0; width: 100vw; } }
</style>
