<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { lireErreurApi } from '~/utils/actions'

/**
 * Statut d'un objet, modifiable d'un clic : la pastille ouvre la liste des statuts que le serveur annonce atteignables
 * (`statutsAtteignables`) ; en choisir un appelle `changerStatut`. Sans statut atteignable (rôle, état final, flux décidé
 * ailleurs), c'est une simple pastille. Composant unique pour tous les types : rien n'y dépend d'un type.
 */
const props = defineProps<{ id: string; type: TypeObjet; statut: string; atteignables: readonly string[]; empreinte?: string | null }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { libelleStatut } = useI18nStatut()
const api = useApi()
const ouvert = ref(false)
const envoi = ref(false)
const erreur = ref('')
const racine = ref<HTMLElement | null>(null)
const declencheur = ref<HTMLButtonElement | null>(null)

const fermer = (rendreLeFocus = false): void => {
  ouvert.value = false
  if (rendreLeFocus) declencheur.value?.focus()
}
const clicDehors = (e: MouseEvent): void => {
  if (ouvert.value && !racine.value?.contains(e.target as Node | null)) fermer()
}
const clavier = (e: KeyboardEvent): void => {
  if (e.key === 'Escape' && ouvert.value) {
    e.stopPropagation()
    fermer(true)
  }
}
onMounted(() => document.addEventListener('click', clicDehors))
onBeforeUnmount(() => document.removeEventListener('click', clicDehors))

const choisir = async (vers: string): Promise<void> => {
  if (envoi.value) return
  envoi.value = true
  erreur.value = ''
  try {
    await api.ecrire('commandes/changerStatut', 'POST', { id: props.id, vers, ...(props.empreinte ? { empreinte: props.empreinte } : {}) })
    fermer()
    emit('change')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
    fermer()
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <span
    ref="racine"
    class="menu-statut"
    @keydown="clavier"
  >
    <button
      v-if="atteignables.length > 0"
      ref="declencheur"
      type="button"
      class="declencheur"
      aria-haspopup="menu"
      :aria-expanded="ouvert"
      :aria-label="`${t('socle.statut.changer')} : ${libelleStatut(type, statut)}`"
      @click="ouvert = !ouvert"
    >
      <Pill
        :type="type"
        :code="statut"
      />
    </button>
    <Pill
      v-else
      :type="type"
      :code="statut"
    />
    <ul
      v-if="ouvert"
      class="menu"
      role="menu"
      :aria-label="t('socle.statut.menu')"
    >
      <li
        v-for="s in atteignables"
        :key="s"
        role="none"
      >
        <button
          type="button"
          role="menuitem"
          :disabled="envoi"
          :aria-label="t('socle.statut.choisir', { statut: libelleStatut(type, s) })"
          @click="choisir(s)"
        >
          <Pill
            :type="type"
            :code="s"
          />
        </button>
      </li>
    </ul>
    <span
      v-if="erreur"
      class="erreur"
      role="alert"
    >{{ erreur }}</span>
  </span>
</template>

<style scoped>
.menu-statut { position: relative; display: inline-flex; align-items: center; gap: 0.5rem; }
.declencheur { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0; border: 0; background: none; cursor: pointer; font: inherit; border-radius: 999px; }
.declencheur::after { content: ''; width: 0.4rem; height: 0.4rem; margin-left: 0.1rem; border-right: 2px solid var(--texte-secondaire); border-bottom: 2px solid var(--texte-secondaire); transform: translateY(-2px) rotate(45deg); }
.declencheur:hover { outline: 2px solid var(--bordure); outline-offset: 2px; }
.declencheur:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.menu {
  position: absolute; top: calc(100% + 0.35rem); left: 0; z-index: 20; display: grid; gap: 0.25rem; min-width: 11rem; margin: 0; padding: 0.4rem; list-style: none;
  background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau);
}
.menu button { width: 100%; padding: 0.3rem 0.5rem; border: 0; border-radius: var(--rayon-petit); background: none; text-align: left; cursor: pointer; font: inherit; }
.menu button:hover:not(:disabled), .menu button:focus-visible { background: var(--surface-douce); outline: none; }
.erreur { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.8125rem; }
</style>
