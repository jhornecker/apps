<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { cleErreurChat } from '~/utils/chat-session'
import { estRaccourciOuverture, type PropositionVueApi } from '~/utils/chat'

/**
 * Panneau de chat ancré en bas de tous les écrans : barre réduite par défaut, ouvrable au clavier (bouton, Ctrl/Cmd+J), état
 * ouvert ou réduit mémorisé. Le fil est un `role="log"` annoncé poliment ; Échap réduit et rend le focus à la barre.
 */
const { t } = useI18n()
const chat = useChat()
const brouillon = ref('')
const journal = ref<HTMLElement | null>(null)
const saisie = ref<{ focus: () => void } | null>(null)
const barre = ref<HTMLButtonElement | null>(null)
const racine = ref<HTMLElement | null>(null)

const limite = computed(() => chat.etat.value?.limites.messageCaracteres ?? 4000)
const nonConfigure = computed(() => chat.etat.value !== null && !chat.actif.value)
const titre = computed(() => (chat.courante.value === null || chat.courante.value.titre === '' ? t('chat.sans_titre') : chat.courante.value.titre))
const SUGGESTIONS = ['adr', 'initiatives', 'time'] as const
const { aRole } = useSession()
const peutDeposer = computed(() => aRole('architecte', 'decideur', 'porteur'))
const propositionDe = (id: string): PropositionVueApi[] => chat.courante.value?.propositions.filter((p) => p.id === id) ?? []
const refusDepot = (noms: string[]): void => {
  chat.erreur.value = noms.length > 0 ? 'format' : null
}

const defiler = async (): Promise<void> => {
  await nextTick()
  const j = journal.value
  if (j !== null) j.scrollTop = j.scrollHeight
}
watch([() => chat.messages.value.length, () => chat.outil.value, () => chat.enCours.value, chat.ouvert, chat.vue], defiler)

const envoyer = async (texte: string): Promise<void> => {
  brouillon.value = ''
  await chat.envoyer(texte)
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
onMounted(() => {
  chat.initialiser().catch(() => undefined)
  globalThis.window.addEventListener('keydown', surTouche)
})
onBeforeUnmount(() => globalThis.window.removeEventListener('keydown', surTouche))
</script>

<template>
  <div
    ref="racine"
    class="dock"
  >
    <section
      v-if="chat.ouvert.value"
      id="panneau-chat"
      class="panneau"
      :aria-label="t('chat.region')"
    >
      <header class="entete">
        <h2 class="titre-panneau">
          {{ chat.vue.value === 'historique' ? t('chat.historique') : titre }}
        </h2>
        <div class="actions">
          <button
            type="button"
            class="action"
            @click="chat.vue.value = chat.vue.value === 'historique' ? 'conversation' : 'historique'"
          >
            {{ chat.vue.value === 'historique' ? t('chat.retour') : t('chat.historique') }}
          </button>
          <button
            type="button"
            class="action"
            :disabled="chat.enCours.value || nonConfigure"
            @click="chat.nouvelle()"
          >
            {{ t('chat.nouvelle') }}
          </button>
          <button
            type="button"
            class="action reduire"
            :aria-label="t('chat.reduire')"
            :title="`${t('chat.reduire')} (${t('chat.raccourci')})`"
            @click="fermer"
          >
            <span aria-hidden="true">–</span>
          </button>
        </div>
      </header>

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
        <div
          ref="journal"
          class="corps fil"
          role="log"
          :aria-label="t('chat.journal')"
          aria-live="polite"
          aria-relevant="additions"
          :aria-busy="chat.enCours.value"
        >
          <Chargement v-if="chat.chargement.value" />
          <EtatVide
            v-else-if="chat.messages.value.length === 0 && !chat.enCours.value"
            :titre="t('chat.vide_titre')"
            :texte="t('chat.vide_texte')"
          >
            <template
              v-if="!nonConfigure"
              #action
            >
              <ul class="suggestions">
                <li
                  v-for="s in SUGGESTIONS"
                  :key="s"
                >
                  <button
                    type="button"
                    @click="envoyer(t(`chat.suggestions.${s}`))"
                  >
                    {{ t(`chat.suggestions.${s}`) }}
                  </button>
                </li>
              </ul>
            </template>
          </EtatVide>
          <template v-else>
            <MessageChat
              v-for="(m, i) in chat.messages.value"
              :key="`${i}-${m.role}-${m.date}`"
              :message="m"
            >
              <template
                v-if="m.role === 'assistant' && m.blocs.length > 0"
                #blocs
              >
                <template
                  v-for="(b, k) in m.blocs"
                  :key="k"
                >
                  <CarteQuestion
                    v-if="b.type === 'question'"
                    :bloc="b"
                    :repondue="i < chat.messages.value.length - 1"
                    :desactive="chat.enCours.value || nonConfigure"
                    @choisir="envoyer($event)"
                  />
                  <template v-else>
                    <CarteSynthese
                      v-for="p in propositionDe(b.proposition)"
                      :key="p.id"
                      :proposition="p"
                      :occupe="chat.occupees.value.includes(p.id)"
                      @confirmer="chat.confirmer(p.id, p.jeton ?? '')"
                      @annuler="chat.annulerProposition(p.id)"
                      @modifier="chat.modifierProposition(p.id, p.jeton ?? '', $event)"
                    />
                  </template>
                </template>
              </template>
            </MessageChat>
            <p
              v-if="chat.enCours.value"
              class="attente"
              role="status"
            >
              <span
                class="rond"
                aria-hidden="true"
              />
              {{ chat.outil.value === null ? t('chat.reflexion') : t('chat.outil_en_cours', { outil: t(`chat.outils.${chat.outil.value}`, chat.outil.value) }) }}
            </p>
          </template>
          <p
            v-if="chat.degrade.value"
            class="degrade-message"
            role="status"
          >
            {{ t('chat.degrade_message') }}
          </p>
        </div>

        <div
          v-if="chat.erreur.value !== null"
          class="erreur"
          role="alert"
        >
          <strong>{{ t('chat.erreur_titre') }}</strong>
          {{ t(cleErreurChat(chat.erreur.value)) }}
        </div>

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
            @refus="refusDepot($event)"
          />
          <SaisieChat
            ref="saisie"
            v-model="brouillon"
            :desactive="nonConfigure"
            :occupe="chat.enCours.value"
            :max="limite"
            @envoyer="envoyer(brouillon)"
          />
        </footer>
      </template>
    </section>

    <button
      ref="barre"
      type="button"
      class="barre"
      :aria-expanded="chat.ouvert.value"
      aria-controls="panneau-chat"
      :aria-label="chat.ouvert.value ? t('chat.reduire') : t('chat.ouvrir')"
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
      <span class="libelle">{{ chat.ouvert.value ? t('chat.titre') : t('chat.barre') }}</span>
      <span
        v-if="nonConfigure"
        class="pastille-degrade"
      >{{ t('chat.degrade_titre') }}</span>
      <kbd class="raccourci">{{ t('chat.raccourci') }}</kbd>
      <svg
        class="chevron"
        :class="{ ouvert: chat.ouvert.value }"
        viewBox="0 0 24 24"
        width="18"
        height="18"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M6 15l6-6 6 6"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.dock {
  position: fixed; bottom: 0; left: var(--menu-largeur); right: 0; z-index: 30; display: flex; flex-direction: column; align-items: center;
  padding: 0 1rem; pointer-events: none;
}
.dock > * { pointer-events: auto; width: min(58rem, 100%); }
.barre {
  display: flex; align-items: center; gap: 0.6rem; min-height: 3rem; padding: 0 0.9rem; font: inherit; color: var(--texte-secondaire); text-align: left;
  background: var(--surface); border: 1px solid var(--bordure); border-bottom: 0; border-radius: var(--rayon) var(--rayon) 0 0; box-shadow: var(--ombre-panneau); cursor: pointer;
}
.barre:hover { color: var(--texte); border-color: var(--couleur-accent); }
.icone { color: var(--couleur-accent); flex: none; }
.libelle { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pastille-degrade { font-size: 0.75rem; padding: 0.1rem 0.5rem; border-radius: 999px; border: 1px solid var(--statut-attente); color: var(--texte); }
.raccourci { font-family: var(--police-mono); font-size: 0.75rem; padding: 0.1rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface-douce); color: var(--texte-secondaire); }
.chevron { flex: none; transition: transform 0.15s; }
.chevron.ouvert { transform: rotate(180deg); }
.panneau {
  display: flex; flex-direction: column; height: min(34rem, calc(100vh - 7rem)); background: var(--fond); border: 1px solid var(--bordure); border-bottom: 0;
  border-radius: var(--rayon) var(--rayon) 0 0; box-shadow: var(--ombre-panneau); overflow: hidden; margin-bottom: -1px;
}
.entete { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.6rem 0.9rem; background: var(--surface); border-bottom: 1px solid var(--bordure); }
.titre-panneau { margin: 0; font-size: 1rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.actions { display: flex; gap: 0.4rem; flex: none; }
.action { font: inherit; font-size: 0.8125rem; padding: 0.3rem 0.7rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.action:hover:not(:disabled) { border-color: var(--couleur-accent); color: var(--couleur-accent); }
.action:disabled { opacity: 0.5; cursor: not-allowed; }
.corps { flex: 1; min-height: 0; overflow-y: auto; padding: 0.9rem; }
.fil { display: grid; align-content: start; gap: 0.75rem; }
.suggestions { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; }
.suggestions button { font: inherit; font-size: 0.875rem; padding: 0.4rem 0.8rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.suggestions button:hover { border-color: var(--couleur-accent); color: var(--couleur-accent); }
.attente { display: flex; align-items: center; gap: 0.5rem; margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.rond { width: 0.9rem; height: 0.9rem; border-radius: 50%; border: 2px solid var(--bordure); border-top-color: var(--couleur-accent); animation: tour 0.9s linear infinite; }
@keyframes tour { to { transform: rotate(360deg); } }
.degrade-message { margin: 0; font-size: 0.875rem; color: var(--texte-secondaire); }
.erreur { margin: 0 0.9rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); font-size: 0.875rem; color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 45%, var(--bordure)); }
.non-configure { margin: 0 0.9rem; padding: 0.6rem 0.8rem; border-radius: var(--rayon-petit); font-size: 0.875rem; background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 45%, var(--bordure)); }
.non-configure p { margin: 0; }
.nc-titre { font-weight: 600; margin-bottom: 0.2rem !important; }
.pied { padding: 0.7rem 0.9rem 0.9rem; background: var(--surface); border-top: 1px solid var(--bordure); }
@media (max-width: 900px) {
  .dock { left: 0; padding: 0; }
  .dock > * { width: 100%; }
  .panneau { height: calc(100vh - 4rem); }
  .raccourci { display: none; }
  .entete { flex-wrap: wrap; }
  .titre-panneau { font-size: 0.9375rem; flex: 1 1 100%; }
  .actions { flex: 1 1 100%; }
  .actions .reduire { margin-left: auto; }
}
@media (prefers-reduced-motion: reduce) { .rond { animation: none; } .chevron { transition: none; } }
</style>
