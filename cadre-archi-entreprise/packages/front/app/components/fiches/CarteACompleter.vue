<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useApiRevues } from '~/api/revues'
import type { RevuesApi } from '~/api/revues.types'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { prochaineRevue, proposerSimule, questionsManquantes, reponsesValidees, QUESTIONS_QUALIFICATION, type PropositionSimulee } from '~/utils/a-completer'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Carte « À compléter » de la Synthèse d'une initiative (UX-E23, PNG a-completer/proposition) : ce qui manque, avec un lien « Compléter » par ligne.
 * Les compteurs viennent des mêmes lectures que la tuile Qualification et la frise. « Proposer avec l'assistant » est SIMULÉ dans la maquette :
 * rien n'est écrit ni compté avant « Valider » ; valider écrit la réponse par la commande de qualification habituelle (source du document ou saisie, validée).
 */
const ETOILE = '✦'
const BAS = '▾'
const FLECHE = '→'
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: []; ouvrir: [onglet: string] }>()
declare const __MAQUETTE__: boolean | undefined
/** Mention « simulé » : seulement dans la maquette. */
const enMaquette = typeof __MAQUETTE__ === 'undefined' || __MAQUETTE__
const { t } = useI18n()
const api = useApiObjets()
const apiRevues = useApiRevues()
const { aRole } = useSession()
const { erreur, executer } = useEnvoi({ generique: 'erreur.generique' })

const revues = ref<RevuesApi | undefined>(undefined)
const charger = async (): Promise<void> => {
  try { revues.value = await apiRevues.lireRevues({ id: props.fiche.id }) } catch { revues.value = undefined }
}
onMounted(charger)
watch(() => [props.fiche.id, props.fiche.empreinte], () => void charger())

const manquantes = computed(() => questionsManquantes((props.fiche.brut['qualification'] ?? {}) as never))
const nbManquantes = computed(() => QUESTIONS_QUALIFICATION.length - reponsesValidees(props.fiche.brut))
const revue = computed(() => prochaineRevue(revues.value))
/** Les attendus de la porte passent par le bandeau « Prochaine étape » (UX-E40) : la carte ne garde que la qualification et l'assistant. */
const attendus = computed<readonly string[]>(() => [])
const nomQuestion = (q: string): string => t(`qualification.court.${q}`)
const { te } = useI18n()
const nomAttendu = (code: string): string => (te(`validation.attendu.${code}`) ? t(`validation.attendu.${code}`) : code)
const nbElements = computed(() => (nbManquantes.value > 0 ? 1 : 0) + (attendus.value.length > 0 ? 1 : 0))

const peutProposer = computed(() => aRole('architecte', 'porteur') && manquantes.value.length > 0)
const menu = ref(false)
const demandeDocument = ref(false)
const nomDocument = ref(t('a_completer.assistant.document_defaut'))
const source = ref('')
const propositions = ref<readonly (PropositionSimulee & { edition?: boolean; brouillon?: string })[]>([])
/** Sources que le serveur accepte : le document collé, ou la saisie quand Cadre propose depuis ses propres données. */
const sourceEcrite = ref<'edb' | 'saisie'>('edb')
const lancer = (depuis: 'document' | 'cadre'): void => {
  sourceEcrite.value = depuis === 'document' ? 'edb' : 'saisie'
  source.value = depuis === 'document' ? nomDocument.value.trim() || t('a_completer.assistant.document_defaut') : t('a_completer.assistant.source_cadre')
  propositions.value = proposerSimule(manquantes.value, source.value).map((p) => ({ ...p }))
  menu.value = false
  demandeDocument.value = false
}
const avecTexte = computed(() => propositions.value.filter((p) => p.reponse !== null))
const sansTexte = computed(() => propositions.value.filter((p) => p.reponse === null))
const retirer = (q: string): void => { propositions.value = propositions.value.filter((p) => p.question !== q) }
const ecrire = async (p: PropositionSimulee): Promise<void> => {
  await api.repondreQualification({ id: props.fiche.id, question: p.question, reponse: p.reponse, source: sourceEcrite.value, valide: true })
  retirer(p.question)
}
const valider = async (p: PropositionSimulee): Promise<void> => { await executer(async () => { await ecrire(p); emit('change') }) }
const toutValider = async (): Promise<void> => { await executer(async () => { for (const p of [...avecTexte.value]) await ecrire(p); emit('change') }) }
const toutEcarter = (): void => { propositions.value = [] }
const corriger = (p: { question: string; edition?: boolean; brouillon?: string; reponse: string | null }): void => { p.edition = !p.edition; p.brouillon = p.reponse ?? '' }
const validerCorrige = (p: PropositionSimulee & { brouillon?: string }): Promise<void> => valider({ ...p, reponse: (p.brouillon ?? '').trim() || p.reponse })
</script>

<template>
  <Carte
    :titre="t('a_completer.titre')"
    class="a-completer"
    data-testid="carte-a-completer"
  >
    <template #action>
      <div
        v-if="peutProposer"
        class="assistant"
      >
        <button
          type="button"
          class="bouton principal"
          aria-haspopup="menu"
          :aria-expanded="menu"
          data-testid="proposer-assistant"
          @click="menu = !menu"
        >
          {{ ETOILE }} {{ t('a_completer.assistant.bouton') }} {{ BAS }}
        </button>
        <div
          v-if="menu"
          class="menu"
          role="menu"
        >
          <button
            type="button"
            role="menuitem"
            data-testid="depuis-document"
            @click="demandeDocument = true; menu = false"
          >
            <strong>{{ t('a_completer.assistant.depuis_document') }}</strong>
            <small>{{ t('a_completer.assistant.depuis_document_aide') }}</small>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="depuis-cadre"
            @click="lancer('cadre')"
          >
            <strong>{{ t('a_completer.assistant.depuis_cadre') }}</strong>
            <small>{{ t('a_completer.assistant.depuis_cadre_aide') }}</small>
          </button>
        </div>
      </div>
    </template>
    <p
      v-if="nbElements === 0 && propositions.length === 0"
      class="rien"
      data-testid="rien-a-completer"
    >
      {{ t('a_completer.rien') }}
    </p>
    <template v-else>
      <p class="aide">
        <span
          v-if="nbElements > 0 && propositions.length === 0"
          class="nombre"
        >{{ t('a_completer.elements', { n: nbElements }, nbElements) }}</span>
      </p>
      <form
        v-if="demandeDocument"
        class="document"
        @submit.prevent="lancer('document')"
      >
        <label>{{ t('a_completer.assistant.nom_document') }}
          <input
            v-model="nomDocument"
            type="text"
          ></label>
        <button
          type="submit"
          class="bouton principal"
          data-testid="lancer-proposition"
        >
          {{ t('a_completer.assistant.lancer') }}
        </button>
      </form>
      <MessageErreur :message="erreur" />
      <section
        v-if="propositions.length > 0"
        data-testid="propositions"
      >
        <div class="entete-props">
          <span class="nombre">{{ t('a_completer.assistant.a_valider', { n: avecTexte.length }, avecTexte.length) }}</span>
          <span
            v-if="sansTexte.length + attendus.length > 0"
            class="nombre neutre"
          >{{ t('a_completer.assistant.sans_proposition', { n: sansTexte.length + attendus.length }) }}</span>
          <span class="espace" />
          <button
            type="button"
            class="bouton"
            @click="toutEcarter"
          >
            {{ t('a_completer.assistant.tout_ecarter') }}
          </button>
          <button
            type="button"
            class="bouton principal"
            :disabled="avecTexte.length === 0"
            @click="toutValider"
          >
            {{ t('a_completer.assistant.tout_valider') }}
          </button>
        </div>
        <p class="aide">
          {{ t('a_completer.assistant.depuis', { source }) }} <em v-if="enMaquette">{{ t('a_completer.assistant.simule') }}</em>
        </p>
        <ul class="lignes">
          <li
            v-for="p in propositions"
            :key="p.question"
            class="ligne"
            :class="{ proposee: p.reponse !== null }"
          >
            <strong class="nom">{{ nomQuestion(p.question) }}</strong>
            <template v-if="p.reponse !== null">
              <span class="texte">
                <textarea
                  v-if="p.edition"
                  v-model="p.brouillon"
                  rows="2"
                  :aria-label="nomQuestion(p.question)"
                />
                <template v-else>{{ p.reponse }}</template>
              </span>
              <span class="source">
                <span
                  class="propose"
                  :title="p.source"
                >{{ t('a_completer.assistant.propose_page', { page: p.page }) }}</span>
              </span>
              <span class="gestes">
                <button
                  type="button"
                  class="bouton principal"
                  @click="p.edition ? validerCorrige(p) : valider(p)"
                >{{ t('a_completer.assistant.valider') }}</button>
                <button
                  type="button"
                  class="bouton"
                  @click="corriger(p)"
                >{{ t('a_completer.assistant.corriger') }}</button>
                <button
                  type="button"
                  class="bouton"
                  @click="retirer(p.question)"
                >{{ t('a_completer.assistant.ecarter') }}</button>
              </span>
            </template>
            <template v-else>
              <span class="texte">{{ t('a_completer.assistant.rien_trouve') }}</span>
              <span class="source" />
              <button
                type="button"
                class="lien"
                @click="emit('ouvrir', 'qualification-valeur')"
              >
                {{ t('a_completer.completer') }} {{ FLECHE }}
              </button>
            </template>
          </li>
        </ul>
      </section>
      <ul
        v-else
        class="lignes"
      >
        <li
          v-if="nbManquantes > 0"
          class="ligne"
          data-testid="ligne-qualification"
        >
          <strong class="nom">{{ t('a_completer.ligne.qualification') }}</strong>
          <span class="texte">{{ manquantes.map(nomQuestion).join(' · ') }}</span>
          <span class="source">{{ t('a_completer.compter_qualif', { n: nbManquantes }, nbManquantes) }}</span>
          <button
            type="button"
            class="lien"
            @click="emit('ouvrir', 'qualification-valeur')"
          >
            {{ t('a_completer.completer') }} {{ FLECHE }}
          </button>
        </li>
        <li
          v-if="attendus.length > 0 && revue"
          class="ligne"
          data-testid="ligne-attendus"
        >
          <strong class="nom">{{ t('a_completer.ligne.attendus') }}</strong>
          <span class="texte">{{ attendus.map(nomAttendu).join(' · ') }}</span>
          <span class="source">{{ t('a_completer.compter_attendus', revue.score) }}</span>
          <button
            type="button"
            class="lien"
            @click="emit('ouvrir', 'gouvernance')"
          >
            {{ t('a_completer.completer') }} {{ FLECHE }}
          </button>
        </li>
      </ul>
      <ul
        v-if="propositions.length > 0 && attendus.length > 0 && revue"
        class="lignes suite"
      >
        <li
          v-if="attendus.length > 0 && revue"
          class="ligne"
          data-testid="ligne-attendus"
        >
          <strong class="nom">{{ t('a_completer.ligne.attendus') }}</strong>
          <span class="texte">{{ attendus.map(nomAttendu).join(' · ') }}</span>
          <span class="source">{{ t('a_completer.compter_attendus', revue.score) }}</span>
          <button
            type="button"
            class="lien"
            @click="emit('ouvrir', 'gouvernance')"
          >
            {{ t('a_completer.completer') }} {{ FLECHE }}
          </button>
        </li>
      </ul>
    </template>
  </Carte>
</template>

<style scoped>
.a-completer { border-color: color-mix(in srgb, var(--couleur-accent) 35%, var(--bordure)); }
.assistant { position: relative; }
.menu { position: absolute; right: 0; top: calc(100% + 0.35rem); z-index: 5; min-width: 22rem; display: grid; gap: 0.15rem; padding: 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); box-shadow: 0 6px 24px rgb(0 0 0 / 14%); }
@media (max-width: 56.25rem) { .menu { grid-template-columns: minmax(0, 1fr); } }
.menu button { display: grid; text-align: left; gap: 0.1rem; padding: 0.55rem 0.75rem; border: 0; border-radius: var(--rayon-petit); background: none; font: inherit; color: var(--texte); cursor: pointer; }
@media (max-width: 56.25rem) { .menu button { grid-template-columns: minmax(0, 1fr); } }
.menu button:hover, .menu button:focus-visible { background: var(--surface-douce, #eef2fb); }
.menu small { color: var(--texte-secondaire); }
.rien { margin: 0; color: var(--texte-secondaire); }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.nombre { display: inline-block; padding: 0.1rem 0.6rem; border-radius: 999px; font-size: 0.8rem; font-weight: 600; background: var(--provenance-assistant-fond); color: var(--provenance-assistant-texte); margin-right: 0.5rem; }
.nombre.neutre { background: var(--surface-douce, #eef0f4); color: var(--texte-secondaire); }
.document { display: flex; gap: 0.75rem; align-items: end; margin-bottom: 0.75rem; }
.document label { display: grid; gap: 0.2rem; flex: 1; font-size: 0.85rem; }
@media (max-width: 56.25rem) { .document label { grid-template-columns: minmax(0, 1fr); } }
.entete-props { display: flex; gap: 0.5rem; align-items: center; margin-bottom: 0.5rem; }
.espace { flex: 1; }
.lignes { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .lignes { grid-template-columns: minmax(0, 1fr); } }
.ligne { display: grid; grid-template-columns: 12rem 1fr 14rem auto; gap: 0.75rem; align-items: center; padding: 0.6rem 0.85rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.ligne.proposee { border-color: var(--provenance-assistant-fond); background: color-mix(in srgb, var(--provenance-assistant-fond) 35%, var(--surface)); }
.propose { display: inline-block; white-space: nowrap; padding: 0.1rem 0.55rem; border-radius: 999px; font-size: 0.8rem; font-weight: 600; background: var(--provenance-assistant-fond); color: var(--provenance-assistant-texte); }
.source { color: var(--texte-secondaire); font-size: 0.85rem; }
.gestes { display: flex; gap: 0.4rem; }
textarea { width: 100%; font: inherit; }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; font-weight: 600; justify-self: end; }
@media (max-width: 900px) { .ligne { grid-template-columns: 1fr; } }
</style>
