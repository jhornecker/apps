<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ResultatQualificationEdbApi as Resultat } from '~/api/import.types'
import { useApiImport } from '~/api/import'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { lireErreurApi } from '~/utils/actions'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import PastilleEtatChamp from '~/components/fiches/PastilleEtatChamp.vue'

/** Les dix questions de qualification : réponse, source (document ou saisie), validation humaine. Ne bloque aucun passage d'étape. */
type Reponse = { reponse: string | null; source?: string; valide: boolean }
const QUESTIONS = ['enjeu', 'sponsor', 'nature', 'perimetre', 'donnees', 'utilisateurs', 'realisation', 'integrations', 'contraintes', 'dureeDeVie'] as const
const props = defineProps<{ id: string; qualification: Readonly<Record<string, Reponse | undefined>>; completude: number; integre?: boolean; deduites?: Readonly<Record<string, string>>; /** État de chaque question rendu par le serveur (`etats.qualification`). */ etats?: Readonly<Record<string, { etat: 'calcule' | 'propose' | 'saisi' | 'vide'; par: string | null; le: string | null; origine: 'personne' | 'assistant' | 'import' | 'chiffrage' | null }>> | undefined }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { aRole } = useSession()
const api = useApiObjets()
const apiImport = useApiImport()
const { traduire } = useEnvoi()
const peutRepondre = computed(() => aRole('architecte', 'porteur'))
const brouillons = ref<Record<string, { reponse: string; source: string; valide: boolean }>>({})
const erreur = ref('')
const enCours = ref('')
/** Questionnaire replié par défaut quand il est intégré à l'onglet (variante A) : l'en-tête garde le compteur et ce qui reste à faire. */
const ouvert = ref(false)

// Proposition par l'assistant : le texte d'un document collé, jamais une pièce jointe (hypothèse 2 de l'epic).
const NATURES = ['edb', 'etude_opportunite'] as const
const doc = ref({ nom: '', nature: 'edb' as (typeof NATURES)[number], texte: '' })
const resultat = ref<Resultat | undefined>(undefined)
const erreurAssistant = ref('')
const proposition = ref(false)
const assistantOuvert = ref(false)
const proposer = async (): Promise<void> => {
  if (proposition.value || doc.value.texte.trim() === '') return
  proposition.value = true
  erreurAssistant.value = ''
  resultat.value = undefined
  try {
    const nom = doc.value.nom.trim() === '' ? t(`code.source.${doc.value.nature}`) : doc.value.nom.trim()
    resultat.value = await apiImport.qualifierDepuisEdb({ id: props.id, documents: [{ nom, nature: doc.value.nature, texte: doc.value.texte }] })
    if (!resultat.value.degrade) emit('change')
  } catch (e) {
    erreurAssistant.value = traduire(e)
  } finally {
    proposition.value = false
  }
}

const courant = (q: string) => {
  const r = props.qualification[q]
  const existant = brouillons.value[q]
  if (existant !== undefined) return existant
  const cree = { reponse: props.deduites?.[q] ?? r?.reponse ?? '', source: r?.source ?? 'saisie', valide: r?.valide ?? false }
  brouillons.value[q] = cree
  return cree
}
/** Une réponse a changé quand son brouillon diffère de ce que la fiche porte. */
/** État rendu par le serveur pour une question (`vide` : aucune pastille, géré par le gabarit). */
const etatServi = (q: string): 'calcule' | 'propose' | 'saisi' => {
  const e = props.etats?.[q]?.etat
  return e === 'calcule' || e === 'propose' ? e : 'saisi'
}
const modifiee = (q: string): boolean => {
  const b = brouillons.value[q]
  const r = props.qualification[q]
  // Une réponse déduite par Cadre et laissée telle quelle n'est pas une modification.
  if (props.deduites?.[q] !== undefined && b?.reponse === props.deduites[q]) return b.source === (r?.source ?? 'saisie') && b.valide === (r?.valide ?? false) ? false : b.valide !== (r?.valide ?? false)
  return b !== undefined && (b.reponse.trim() !== (r?.reponse ?? '') || b.source !== (r?.source ?? 'saisie') || b.valide !== (r?.valide ?? false))
}
const nbModifiees = computed(() => QUESTIONS.filter(modifiee).length)
const modifieesNoms = computed(() => QUESTIONS.filter(modifiee).map((q) => t(`qualification.court.${q}`)))
/** Réponses validées par un humain, vues sur les brouillons : suit la saisie, égale la complétude du serveur tant que rien n'a bougé. */
const validee = (q: string): boolean => courant(q).valide && courant(q).reponse.trim() !== ''
const nbValidees = computed(() => QUESTIONS.filter(validee).length)
const aFaire = computed(() => QUESTIONS.filter((q) => !validee(q)).map((q) => t(`qualification.court.${q}`)))
/** Revient aux réponses lues. */
const annuler = (): void => { brouillons.value = {}; erreur.value = '' }
/** Un seul bouton pour toutes les questions : chaque réponse modifiée part, une par une, puis la fiche se relit (même si l'une d'elles échoue). */
const enregistrer = async (): Promise<void> => {
  if (enCours.value !== '') return
  erreur.value = ''
  enCours.value = 'toutes'
  try {
    for (const q of QUESTIONS.filter(modifiee)) {
      const b = courant(q)
      try {
        await api.repondreQualification({ id: props.id, question: q, reponse: b.reponse.trim() === '' ? null : b.reponse.trim(), source: b.source, valide: b.valide })
      } catch (e) {
        const cle = `erreur.${lireErreurApi(e).code}`
        erreur.value = te(cle) ? t(cle, { champ: t(`qualification.question.${q}`) }) : t('erreur.generique')
        break
      }
    }
    emit('change')
  } finally {
    enCours.value = ''
  }
}
/** Un seul bouton pour l'onglet entier (voir OngletsInitiative) : ces membres le pilotent. */
function ajuster(e: Event) {
  const el = e.target as HTMLTextAreaElement
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

defineExpose({ enregistrer, annuler, nbModifiees, modifieesNoms, nbValidees, enCours })
</script>

<template>
  <Carte
    :class="{ accordeon: integre }"
    :titre="integre ? undefined : t('qualification.titre', { n: completude })"
  >
    <header
      v-if="integre"
      class="tete-accordeon"
    >
      <button
        type="button"
        class="bascule"
        :aria-expanded="ouvert"
        aria-controls="questionnaire-qualification"
        data-testid="deplier-qualification"
        @click="ouvert = !ouvert"
      >
        <span aria-hidden="true">{{ ouvert ? '▾' : '▸' }}</span>
        {{ t('qualification.titre_court') }}
      </button>
      <span class="compteur">{{ t('qualification.reponses_sur', { n: nbValidees }) }}</span>
      <progress
        class="barre-progres"
        max="10"
        :value="nbValidees"
        :aria-label="t('qualification.reponses_sur', { n: nbValidees })"
      />
      <span
        class="a-faire-liste"
        data-testid="aide-validation"
      >{{ t('qualification.validation_aide') }}</span>
      <span
        v-if="aFaire.length > 0"
        class="a-faire-liste"
      >{{ t('qualification.a_faire_liste', { liste: aFaire.join(', ') }) }}</span>
      <button
        v-if="peutRepondre"
        type="button"
        class="bouton assistant-bouton"
        :aria-expanded="assistantOuvert"
        data-testid="proposer-depuis-document"
        @click="assistantOuvert = !assistantOuvert; ouvert = true"
      >
        {{ t('qualification.assistant.ouvrir') }}
      </button>
    </header>
    <div
      v-show="!integre || ouvert"
      id="questionnaire-qualification"
    >
      <p
        v-if="!integre"
        class="aide"
      >
        {{ t('qualification.aide') }}
      </p>
      <MessageErreur
        :message="erreur"
      />
      <p
        v-if="peutRepondre && !integre"
        class="barre-assistant"
      >
        <button
          type="button"
          class="bouton"
          :aria-expanded="assistantOuvert"
          data-testid="proposer-depuis-document"
          @click="assistantOuvert = !assistantOuvert"
        >
          {{ t('qualification.assistant.ouvrir') }}
        </button>
      </p>
      <section
        v-if="peutRepondre && assistantOuvert"
        class="assistant"
        :aria-label="t('qualification.assistant.titre')"
      >
        <h3>{{ t('qualification.assistant.titre') }}</h3>
        <p class="aide">
          {{ t('qualification.assistant.aide') }}
        </p>
        <div class="ligne">
          <label>
            {{ t('qualification.assistant.nature') }}
            <select
              v-model="doc.nature"
              class="selecteur"
            >
              <option
                v-for="n in NATURES"
                :key="n"
                :value="n"
              >
                {{ t(`code.source.${n}`) }}
              </option>
            </select>
          </label>
          <label>
            {{ t('qualification.assistant.nom') }}
            <input
              v-model="doc.nom"
              class="champ"
              type="text"
              maxlength="255"
            >
          </label>
        </div>
        <label>
          <span class="visuel-cache">{{ t('qualification.assistant.texte') }}</span>
          <textarea
            v-model="doc.texte"
            rows="6"
            maxlength="200000"
            :placeholder="t('qualification.assistant.texte')"
          />
        </label>
        <button
          type="button"
          class="bouton principal proposer"
          :disabled="proposition || doc.texte.trim() === ''"
          @click="proposer"
        >
          {{ proposition ? t('action.envoi') : t('qualification.assistant.proposer') }}
        </button>
        <MessageErreur
          :message="erreurAssistant"
        />
        <div
          v-if="resultat"
          role="status"
        >
          <p v-if="resultat.degrade">
            {{ t('qualification.assistant.degrade') }}
          </p>
          <template v-else>
            <p>{{ t('qualification.assistant.resultat', { n: resultat.appliquees.length }) }}</p>
            <ul>
              <li
                v-for="a in resultat.appliquees"
                :key="a.question"
              >
                <strong>{{ t(`qualification.question.${a.question}`) }}</strong>
                — {{ t('qualification.assistant.extrait', { source: t(`code.source.${a.source}`), extrait: a.extrait }) }}
              </li>
            </ul>
            <p v-if="resultat.ignorees.length > 0">
              {{ t('qualification.assistant.ignorees', { n: resultat.ignorees.length }) }}
            </p>
            <template v-if="resultat.contradictions.length > 0">
              <p>{{ t('qualification.assistant.contradictions') }}</p>
              <ul>
                <li
                  v-for="c in resultat.contradictions"
                  :key="c.question"
                >
                  <strong>{{ t(`qualification.question.${c.question}`) }}</strong> — {{ c.detail }}
                </li>
              </ul>
            </template>
          </template>
        </div>
      </section>
      <ul class="questions">
        <li class="question question--entete">
          <span>{{ t('qualification.col.question') }}</span>
          <span>{{ t('qualification.reponse') }}</span>
          <span>{{ t('qualification.col.etat') }}</span>
        </li>
        <li
          v-for="q in QUESTIONS"
          :key="q"
          class="question"
          :class="{ 'question--validee': qualification[q]?.valide }"
        >
          <span
            class="question-titre"
            :title="t(`qualification.question.${q}`)"
          >{{ t(`qualification.court.${q}`) }}<small
            v-if="peutRepondre && modifiee(q)"
            class="modifie"
          >{{ t('qualification.modifie') }}</small></span>
          <template v-if="peutRepondre">
            <label class="reponse">
              <span class="visuel-cache">{{ t('qualification.reponse') }}</span>
              <textarea
                v-model="courant(q).reponse"
                rows="1"
                class="champ-ligne champ-multi"
                :placeholder="t('qualification.a_completer')"
                @input="ajuster"
              />
              <PastilleEtatChamp
                v-if="!modifiee(q) && etats?.[q] !== undefined && etats[q]?.etat !== 'vide'"
                :class="{ deduit: etats[q]?.etat === 'calcule' }"
                :etat="etatServi(q)"
                :par="etats?.[q]?.par"
                :le="etats?.[q]?.le"
                :origine="etats?.[q]?.origine"
              />
              <PastilleEtatChamp
                v-else-if="modifiee(q) && courant(q).reponse.trim() !== ''"
                etat="saisi"
              />
            </label>
            <label class="valide">
              <input
                v-model="courant(q).valide"
                type="checkbox"
                class="visuel-cache"
                :aria-label="t('qualification.valide')"
              >
              <Pill
                :libelle="courant(q).valide ? t('qualification.valide') : t('qualification.a_faire')"
                :couleur="courant(q).valide ? 'conforme' : 'brouillon'"
              />
            </label>
          </template>
          <template v-else>
            <span class="lecture">{{ qualification[q]?.reponse ?? t('qualification.sans_reponse') }}</span>
            <Pill
              :libelle="qualification[q]?.valide ? t('qualification.valide') : t('qualification.a_faire')"
              :couleur="qualification[q]?.valide ? 'conforme' : 'brouillon'"
            />
          </template>
        </li>
      </ul>
    </div>
    <div
      v-if="peutRepondre && !integre"
      class="enregistrer-tout"
    >
      <button
        type="button"
        class="bouton principal"
        data-testid="enregistrer-qualification"
        :disabled="enCours !== '' || nbModifiees === 0"
        @click="enregistrer"
      >
        {{ t('qualification.enregistrer') }}
      </button>
      <span
        v-if="nbModifiees > 0"
        class="aide"
      >{{ t('qualification.modifiees', { n: nbModifiees }, nbModifiees) }}</span>
    </div>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 1.25rem; color: var(--texte-secondaire); }
.assistant { display: grid; gap: 0.9rem; margin: 0 0 2rem; padding: 1.25rem 1.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
@media (max-width: 56.25rem) { .assistant { grid-template-columns: minmax(0, 1fr); } }
.assistant h3 { margin: 0; font-size: 1rem; }
.assistant .aide { margin: 0; }
.assistant .ligne { align-items: end; margin: 0; }
.assistant .ligne > label { display: grid; gap: 0.3rem; font-size: 0.8125rem; font-weight: 600; color: var(--texte-secondaire); }
@media (max-width: 56.25rem) { .assistant .ligne > label { grid-template-columns: minmax(0, 1fr); } }
.proposer { justify-self: start; }
.champ { font: inherit; font-size: 0.9375rem; padding: 0.45rem 0.65rem; min-width: 16rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.barre-assistant { margin: 0 0 1rem; }
.accordeon :deep(.carte-entete) { display: none; }
.tete-accordeon { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; }
.bascule { font: inherit; font-size: 1.05rem; font-weight: 700; background: none; border: 0; padding: 0; color: var(--texte); cursor: pointer; }
.compteur, .a-faire-liste { color: var(--texte-secondaire); font-size: 0.875rem; }
.barre-progres { width: 7rem; height: 0.5rem; accent-color: var(--couleur-accent); }
.assistant-bouton { margin-left: auto; }
.accordeon .questions { margin-top: 1rem; }
.accordeon .question { grid-template-columns: minmax(0, 11rem) minmax(0, 1fr) auto; align-items: start; }
.accordeon .champ-multi { min-height: 3.2rem; resize: vertical; overflow: auto; }
.modifie { margin-left: 0.4rem; font-size: 0.72rem; font-weight: 600; color: var(--statut-attente, #9a6700); }
.questions { margin: 0; padding: 0; list-style: none; display: grid; }
@media (max-width: 56.25rem) { .questions { grid-template-columns: minmax(0, 1fr); } }
.question { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2.2fr) auto; gap: 0.75rem; align-items: center; padding: 0.5rem 0; border-top: 1px solid var(--bordure); }
.question--entete { border-top: 0; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.question-titre { font-size: 0.92rem; font-weight: 600; }
.champ-multi { resize: none; overflow: hidden; field-sizing: content; min-height: 2rem; line-height: 1.35; }
.champ-ligne { font: inherit; font-size: 0.9rem; width: 100%; box-sizing: border-box; padding: 0.35rem 0.55rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.reponse { display: flex; align-items: center; gap: 0.4rem; }
.valide { cursor: pointer; display: inline-flex; align-items: center; gap: 0.4rem; }
.lecture { margin: 0; }
.ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
textarea { font: inherit; font-size: 0.9375rem; width: 100%; padding: 0.6rem 0.75rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon); background: var(--surface); color: var(--texte); resize: vertical; }
.enregistrer-tout { display: flex; align-items: center; gap: 1rem; margin-top: 1.25rem; }
.enregistrer-tout .aide { margin: 0; }
.legende { font-size: 0.8125rem; font-weight: 600; color: var(--texte-secondaire); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
