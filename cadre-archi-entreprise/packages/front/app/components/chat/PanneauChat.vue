<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauContexte from '~/components/chat/BandeauContexte.vue'
import EnteteChat from '~/components/chat/EnteteChat.vue'
import FilChat from '~/components/chat/FilChat.vue'
import { cleErreurChat } from '~/utils/chat-session'
import { estRaccourciOuverture } from '~/utils/chat'

/**
 * Panneau de l'assistant, **à droite** de tous les écrans (décision du porteur, UX-E13) : réduit par défaut en un bouton flottant, ouvrable au
 * clavier (bouton, Ctrl/Cmd+J), état ouvert ou réduit mémorisé. Il connaît la page affichée (bandeau « Contexte utilisé »). Échap réduit
 * et rend le focus au bouton. Le fil (`FilChat`) est un `role="log"` annoncé poliment ; à 390 px le panneau prend tout l'écran.
 */
const { t, n } = useI18n()
const chat = useChat()
const brouillon = chat.brouillon
const saisie = ref<{ focus: () => void } | null>(null)
const barre = ref<HTMLButtonElement | null>(null)
const racine = ref<HTMLElement | null>(null)

const limite = computed(() => chat.etat.value?.limites.messageCaracteres ?? 4000)
const nonConfigure = computed(() => chat.etat.value !== null && !chat.actif.value)
const titre = computed(() => {
  // Maquette : le panneau s'intitule « Assistant » (le titre de la conversation est dans la liste des conversations).
  return chat.vue.value === 'historique' ? t('chat.historique') : t('chat.titre')
})
const { aRole } = useSession()
const peutDeposer = computed(() => aRole('architecte', 'decideur', 'porteur'))
/** Le message de l'erreur du flux cite des nombres du serveur (« 340 lignes, au-delà de 300 ») : mis en forme par `Intl`, jamais recalculés. */
const parametresErreur = computed(() => Object.fromEntries(Object.entries(chat.parametresErreur.value).map(([k, v]) => [k, typeof v === 'number' ? n(v, 'entier') : v])))
const refusDepot = (noms: string[]): void => {
  chat.erreur.value = noms.length > 0 ? 'format' : null
}

const envoyer = async (texte: string): Promise<void> => {
  brouillon.value = ''
  chat.preparee.value = false
  await chat.envoyer(texte)
}
// Une demande préparée par un bouton de page : le panneau s'ouvre, le focus va à la saisie (rien n'est envoyé).
watch(chat.demandeFocus, async () => {
  await nextTick()
  saisie.value?.focus()
})
watch(brouillon, (v) => {
  if (v === '') chat.preparee.value = false
})
const basculer = async (): Promise<void> => {
  const etaitOuvert = chat.ouvert.value
  await chat.basculer()
  await nextTick()
  if (etaitOuvert) barre.value?.focus()
  else saisie.value?.focus()
}
const fermer = (): void => {
  chat.fermer()
  nextTick(() => barre.value?.focus()).catch(() => undefined)
}
const surTouche = (e: KeyboardEvent): void => {
  if (estRaccourciOuverture(e)) {
    e.preventDefault()
    void basculer()
    return
  }
  if (e.key === 'Escape' && chat.ouvert.value && racine.value?.contains(e.target as Node) === true) {
    e.preventDefault()
    fermer()
  }
}
onMounted(() => {
  chat.initialiser().catch(() => undefined)
  globalThis.window.addEventListener('keydown', surTouche)
})
onBeforeUnmount(() => globalThis.window.removeEventListener('keydown', surTouche))
</script>

<template>
  <section
    v-if="chat.ouvert.value"
    id="panneau-chat"
    ref="racine"
    class="panneau"
    :aria-label="t('chat.region')"
  >
    <EnteteChat
      :titre="titre"
      :historique="chat.vue.value === 'historique'"
      :desactive-nouvelle="chat.enCours.value || nonConfigure"
      @basculer="chat.vue.value = chat.vue.value === 'historique' ? 'conversation' : 'historique'"
      @nouvelle="chat.nouvelle()"
      @reduire="fermer"
    />
    <div
      v-if="chat.vue.value === 'historique'"
      class="corps"
    >
      <HistoriqueChat
        :conversations="chat.conversations.value"
        :courante="chat.courante.value?.id ?? null"
        @ouvrir="chat.choisir($event)"
        @supprimer="chat.supprimer($event)"
      />
    </div>
    <template v-else>
      <BandeauContexte />
      <FilChat
        :non-configure="nonConfigure"
        @envoyer="envoyer"
        @corriger="saisie?.focus()"
      />
      <p
        v-if="chat.erreur.value !== null"
        class="erreur"
        role="alert"
      >
        <strong>{{ t('chat.erreur_titre') }}</strong>
        {{ t(cleErreurChat(chat.erreur.value), parametresErreur) }}
      </p>
      <div
        v-if="nonConfigure"
        class="non-configure"
        role="note"
      >
        <p class="nc-titre">
          {{ t('chat.degrade_titre') }}
        </p>
        <p>{{ t('chat.degrade_texte') }}</p>
      </div>
      <footer class="pied">
        <FichiersChat
          v-if="peutDeposer && !nonConfigure"
          :fichiers="chat.courante.value?.fichiers ?? []"
          :occupe="chat.deposant.value"
          :max="chat.etat.value?.limites.fichiers ?? 3"
          @deposer="chat.deposer($event)"
          @retirer="chat.retirer($event)"
          @refus="refusDepot($event)"
        />
        <SaisieChat
          ref="saisie"
          v-model="brouillon"
          :desactive="nonConfigure"
          :occupe="chat.enCours.value"
          :max="limite"
          :peut-deposer="peutDeposer"
          @envoyer="envoyer(brouillon)"
          @deposer="chat.deposer([$event])"
        />
        <p
          v-if="chat.preparee.value"
          class="preparee"
        >
          {{ t('chat.saisie_preparee') }}
        </p>
      </footer>
    </template>
  </section>

  <button
    ref="barre"
    type="button"
    class="barre"
    :class="{ ouvert: chat.ouvert.value }"
    :aria-expanded="chat.ouvert.value"
    aria-controls="panneau-chat"
    :aria-label="chat.ouvert.value ? t('chat.reduire') : t('chat.ouvrir')"
    :title="`${t('chat.barre')} ${t('chat.raccourci')}${nonConfigure ? ` · ${t('chat.degrade_titre')}` : ''}`"
    @click="basculer"
  >
    <svg
      class="icone"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
    </svg>
    <span class="libelle">{{ t('chat.barre') }}</span>
    <span
      v-if="nonConfigure"
      class="pastille-degrade"
    >{{ t('chat.degrade_titre') }}</span>
    <kbd class="raccourci">{{ t('chat.raccourci') }}</kbd>
  </button>
</template>

<style scoped>
/* Colonne de droite de la coque (layout) : toute la hauteur de la fenêtre, le contenu défile dans le fil. */
.panneau {
  position: sticky; top: 0; z-index: var(--couche-panneau); height: 100vh; display: flex; flex-direction: column; min-width: 0; background: var(--fond);
  border-left: 1px solid var(--bordure); box-shadow: var(--ombre-panneau); overflow: hidden;
}
.corps { flex: 1; min-height: 0; overflow-y: auto; padding: 0.9rem; }
.erreur { margin: 0 0.9rem 0.5rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); font-size: 0.875rem; color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 45%, var(--bordure)); }
.non-configure { margin: 0 0.9rem 0.5rem; padding: 0.6rem 0.8rem; border-radius: var(--rayon-petit); font-size: 0.875rem; background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 45%, var(--bordure)); }
.non-configure p { margin: 0; }
.nc-titre { font-weight: 600; margin-bottom: 0.2rem !important; }
.preparee { margin: 0.4rem 0 0; font-size: 0.78rem; color: var(--texte); }
.pied { padding: 0.7rem 0.9rem 0.9rem; background: var(--surface); border-top: 1px solid var(--bordure); }
/* Bouton flottant (panneau réduit) : en bas à droite, jamais sur le contenu au point de le masquer (la page garde son défilement). */
.barre {
  position: fixed; right: 1rem; bottom: 1rem; z-index: 30; display: flex; align-items: center; gap: 0.6rem; width: 2.75rem; height: 2.75rem; justify-content: center; padding: 0;
  font: inherit; color: var(--texte-secondaire); text-align: left; background: var(--surface); border: 1px solid var(--bordure); border-radius: 999px; box-shadow: var(--ombre-panneau); cursor: pointer;
}
.barre.ouvert { display: none; }
/* Bouton discret : l'assistant s'ouvre par-dessus la page à la demande (décision T3), le libellé et le raccourci sont dans l'infobulle. */
.barre .libelle, .barre .pastille-degrade, .barre .raccourci { display: none; }
.barre:hover { color: var(--texte); border-color: var(--couleur-accent); }
.barre:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.icone { color: var(--couleur-accent); flex: none; }
.libelle { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pastille-degrade { font-size: 0.75rem; padding: 0.1rem 0.5rem; border-radius: 999px; border: 1px solid var(--statut-attente); color: var(--texte); }
.raccourci { font-family: var(--police-mono); font-size: 0.75rem; padding: 0.1rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface-douce); color: var(--texte-secondaire); }
/* Écran étroit (390 px) : le panneau prend tout l'écran par-dessus la page. */
@media (max-width: 900px) {
  .panneau { position: fixed; inset: 0; z-index: 40; height: 100dvh; border-left: 0; }
  .raccourci { display: none; }
}
</style>
