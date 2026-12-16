<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauNouvelleConversation from '~/components/chat/BandeauNouvelleConversation.vue'
import CarteCreation from '~/components/chat/CarteCreation.vue'
import CarteCommande from '~/components/chat/CarteCommande.vue'
import CarteMasse from '~/components/chat/CarteMasse.vue'
import CarteQuestionTableau from '~/components/chat/CarteQuestionTableau.vue'
import CarteCorrespondance from '~/components/chat/CarteCorrespondance.vue'
import CarteModification from '~/components/chat/CarteModification.vue'
import ResultatSaisie from '~/components/chat/ResultatSaisie.vue'
import { lienFiche } from '~/utils/ids'
import type { CorrespondanceVueApi, PropositionVueApi, QuestionTableauApi } from '~/utils/chat'
import { questionDuBloc } from '~/utils/source-tableau'

/**
 * Le fil de la conversation : messages, cartes (question, synthèse d'une création, modification proposée, mise à jour en masse, résultat d'une saisie), attente et
 * erreurs. `role="log"` annoncé poliment ; défile jusqu'au dernier ajout. Toute action passe par la session (`useChat`).
 */
const props = defineProps<{ nonConfigure: boolean }>()
const emit = defineEmits<{ envoyer: [texte: string]; corriger: [] }>()
const { t } = useI18n()
const chat = useChat()
const journal = ref<HTMLElement | null>(null)
const SUGGESTIONS = ['adr', 'initiatives', 'time'] as const
const propositionDe = (id: string): PropositionVueApi[] => chat.courante.value?.propositions.filter((p) => p.id === id) ?? []
const correspondanceDe = (id: string): CorrespondanceVueApi[] => chat.courante.value?.correspondances.filter((x) => x.id === id) ?? []
const questionDe = (lecture: string, id: string): QuestionTableauApi[] => {
  const q = questionDuBloc(chat.courante.value?.questions ?? [], lecture, id)
  return q === undefined ? [] : [q]
}
const dernier = computed(() => chat.messages.value.length - 1)

const defiler = async (): Promise<void> => {
  await nextTick()
  const j = journal.value
  if (j !== null) j.scrollTop = j.scrollHeight
}
watch([() => chat.messages.value.length, () => chat.outil.value, () => chat.enCours.value, chat.ouvert, chat.vue], defiler)
defineExpose({ journal })
</script>

<template>
  <div
    ref="journal"
    class="fil"
    role="log"
    :aria-label="t('chat.journal')"
    aria-live="polite"
    aria-relevant="additions"
    :aria-busy="chat.enCours.value"
  >
    <Chargement v-if="chat.chargement.value" />
    <template v-else-if="chat.messages.value.length === 0 && !chat.enCours.value">
      <BandeauNouvelleConversation />
      <EtatVide
        :titre="t('chat.vide_titre')"
        :texte="t('chat.vide_texte')"
      >
        <template
          v-if="!props.nonConfigure"
          #action
        >
          <ul class="suggestions">
            <li
              v-for="s in SUGGESTIONS"
              :key="s"
            >
              <button
                type="button"
                @click="emit('envoyer', t(`chat.suggestions.${s}`))"
              >
                {{ t(`chat.suggestions.${s}`) }}
              </button>
            </li>
          </ul>
        </template>
      </EtatVide>
    </template>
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
              :repondue="i < dernier"
              :desactive="chat.enCours.value || props.nonConfigure"
              @choisir="emit('envoyer', $event)"
            />
            <NuxtLink
              v-else-if="b.type === 'action'"
              class="geste"
              :to="`${lienFiche(b.objet)}?onglet=qualification`"
            >
              {{ t(`chat.action.${b.code}`) }}
            </NuxtLink>
            <template v-else-if="b.type === 'correspondance'">
              <CarteCorrespondance
                v-for="x in correspondanceDe(b.correspondance)"
                :key="x.id"
                :correspondance="x"
                :desactive="chat.enCours.value || props.nonConfigure"
                @choisir="(choix, texte) => chat.repondre(x.id, choix, texte)"
              />
            </template>
            <template v-else-if="b.type === 'question_tableau'">
              <CarteQuestionTableau
                v-for="q in questionDe(b.lecture, b.question)"
                :key="q.id"
                :question="q"
                :desactive="chat.enCours.value || props.nonConfigure"
                @choisir="(cle, texte) => chat.repondreQuestion({ lecture: q.lecture, question: q.id, choix: cle }, texte)"
              />
            </template>
            <template v-else>
              <template
                v-for="p in propositionDe(b.proposition)"
                :key="p.id"
              >
                <ResultatSaisie
                  v-if="b.type === 'resultat'"
                  :proposition="p"
                />
                <CarteCommande
                  v-else-if="p.commande !== null"
                  :proposition="p"
                  :occupe="chat.occupees.value.includes(p.id)"
                  @confirmer="chat.confirmerCommande(p.id, p.jeton ?? '')"
                  @annuler="chat.annulerProposition(p.id)"
                />
                <CarteMasse
                  v-else-if="p.masse !== null"
                  :proposition="p"
                  :conversation="chat.courante.value?.id ?? ''"
                  :occupe="chat.occupees.value.includes(p.id)"
                  @confirmer="chat.confirmerMasse(p.id, p.jeton ?? '')"
                  @reprendre="chat.reprendreMasse(p.id)"
                  @arreter="chat.arreterMasse(p.id)"
                  @corriger="emit('corriger')"
                />
                <CarteCreation
                  v-else-if="p.creation !== null"
                  :proposition="p"
                  :occupe="chat.occupees.value.includes(p.id)"
                  @confirmer="chat.confirmer(p.id, p.jeton ?? '')"
                  @corriger="emit('corriger')"
                />
                <CarteModification
                  v-else-if="p.modification !== null"
                  :proposition="p"
                  :occupe="chat.occupees.value.includes(p.id)"
                  @confirmer="chat.confirmerModification(p.id, p.jeton ?? '')"
                  @corriger="emit('corriger')"
                />
                <CarteSynthese
                  v-else
                  :proposition="p"
                  :occupe="chat.occupees.value.includes(p.id)"
                  @confirmer="chat.confirmer(p.id, p.jeton ?? '')"
                  @annuler="chat.annulerProposition(p.id)"
                />
              </template>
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
</template>

<style scoped>
.fil { flex: 1; min-height: 0; overflow-y: auto; padding: 0.9rem; display: grid; align-content: start; gap: 0.75rem; }
@media (max-width: 56.25rem) { .fil { grid-template-columns: minmax(0, 1fr); } }
.suggestions { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; }
.suggestions button { font: inherit; font-size: 0.875rem; padding: 0.4rem 0.8rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.suggestions button:hover { border-color: var(--couleur-accent); color: var(--couleur-accent); }
.geste { justify-self: start; margin-top: 0.6rem; font-size: 0.875rem; padding: 0.4rem 0.9rem; border-radius: 999px; border: 1px solid var(--couleur-accent); background: var(--surface); color: var(--couleur-accent); text-decoration: none; }
.geste:hover { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.geste:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.attente { display: flex; align-items: center; gap: 0.5rem; margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.rond { width: 0.9rem; height: 0.9rem; border-radius: 50%; border: 2px solid var(--bordure); border-top-color: var(--couleur-accent); animation: tour 0.9s linear infinite; }
@keyframes tour { to { transform: rotate(360deg); } }
.degrade-message { margin: 0; font-size: 0.875rem; color: var(--texte-secondaire); }
@media (prefers-reduced-motion: reduce) { .rond { animation: none; } }
</style>
