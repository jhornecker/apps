<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ResultatQualificationEdbApi as Resultat } from '~/api/import.types'
import { useApiImport } from '~/api/import'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { lireErreurApi } from '~/utils/actions'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/** Les dix questions de qualification : réponse, source (document ou saisie), validation humaine. Ne bloque aucun passage d'étape. */
type Reponse = { reponse: string | null; source?: string; valide: boolean }
const QUESTIONS = ['enjeu', 'sponsor', 'nature', 'perimetre', 'donnees', 'utilisateurs', 'realisation', 'integrations', 'contraintes', 'dureeDeVie'] as const
const SOURCES = ['edb', 'etude_opportunite', 'saisie'] as const
const props = defineProps<{ id: string; qualification: Readonly<Record<string, Reponse | undefined>>; completude: number }>()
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

// Proposition par l'assistant : le texte d'un document collé, jamais une pièce jointe (hypothèse 2 de l'epic).
const NATURES = ['edb', 'etude_opportunite'] as const
const doc = ref({ nom: '', nature: 'edb' as (typeof NATURES)[number], texte: '' })
const resultat = ref<Resultat | undefined>(undefined)
const erreurAssistant = ref('')
const proposition = ref(false)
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
  const cree = { reponse: r?.reponse ?? '', source: r?.source ?? 'saisie', valide: r?.valide ?? false }
  brouillons.value[q] = cree
  return cree
}
/** Une réponse a changé quand son brouillon diffère de ce que la fiche porte. */
const modifiee = (q: string): boolean => {
  const b = brouillons.value[q]
  const r = props.qualification[q]
  return b !== undefined && (b.reponse.trim() !== (r?.reponse ?? '') || b.source !== (r?.source ?? 'saisie') || b.valide !== (r?.valide ?? false))
}
const nbModifiees = computed(() => QUESTIONS.filter(modifiee).length)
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
</script>

<template>
  <Carte :titre="t('qualification.titre', { n: completude })">
    <p class="aide">
      {{ t('qualification.aide') }}
    </p>
    <MessageErreur
      :message="erreur"
    />
    <section
      v-if="peutRepondre"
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
    <ol class="questions">
      <li
        v-for="(q, i) in QUESTIONS"
        :key="q"
        class="question"
        :class="{ 'question--validee': qualification[q]?.valide }"
      >
        <header class="question-tete">
          <span class="numero">{{ i + 1 }}</span>
          <h3>{{ t(`qualification.question.${q}`) }}</h3>
          <Pill
            v-if="qualification[q]?.valide"
            :libelle="t('qualification.valide')"
            couleur="conforme"
          />
        </header>
        <template v-if="peutRepondre">
          <label>
            <span class="visuel-cache">{{ t('qualification.reponse') }}</span>
            <textarea
              v-model="courant(q).reponse"
              rows="2"
            />
          </label>
          <div class="ligne pied">
            <label>
              <span class="legende">{{ t('qualification.source') }}</span>
              <select
                v-model="courant(q).source"
                class="selecteur"
              >
                <option
                  v-for="s in SOURCES"
                  :key="s"
                  :value="s"
                >
                  {{ t(`code.source.${s}`) }}
                </option>
              </select>
            </label>
            <label class="valide">
              <input
                v-model="courant(q).valide"
                type="checkbox"
              >
              {{ t('qualification.valide') }}
            </label>
          </div>
        </template>
        <template v-else>
          <p class="lecture">
            {{ qualification[q]?.reponse ?? t('qualification.sans_reponse') }}
          </p>
        </template>
      </li>
    </ol>
    <div
      v-if="peutRepondre"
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
.assistant h3 { margin: 0; font-size: 1rem; }
.assistant .aide { margin: 0; }
.assistant .ligne { align-items: end; margin: 0; }
.assistant .ligne > label { display: grid; gap: 0.3rem; font-size: 0.8125rem; font-weight: 600; color: var(--texte-secondaire); }
.proposer { justify-self: start; }
.champ { font: inherit; font-size: 0.9375rem; padding: 0.45rem 0.65rem; min-width: 16rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.questions { margin: 0; padding: 0; list-style: none; display: grid; gap: 1rem; }
.question { padding: 1rem 1.25rem 1.1rem; border: 1px solid var(--bordure); border-left: 4px solid var(--bordure-forte); border-radius: var(--rayon); background: var(--surface); display: grid; gap: 0.7rem; }
.question--validee { border-left-color: var(--statut-conforme); }
.question-tete { display: flex; align-items: center; gap: 0.75rem; }
.question-tete h3 { margin: 0; flex: 1; font-size: 1rem; }
.numero { display: inline-grid; place-items: center; width: 1.75rem; height: 1.75rem; border-radius: 999px; background: var(--surface-douce); border: 1px solid var(--bordure-controle); font-size: 0.8125rem; font-weight: 700; color: var(--texte-secondaire); }
.lecture { margin: 0; }
textarea { font: inherit; font-size: 0.9375rem; width: 100%; padding: 0.6rem 0.75rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon); background: var(--surface); color: var(--texte); resize: vertical; }
.ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
.pied { padding-top: 0.7rem; border-top: 1px solid var(--bordure); }
.pied label { display: flex; align-items: center; gap: 0.5rem; }
.pied .valide { margin-left: auto; }
.pied .bouton { margin-left: 0; }
.enregistrer-tout { display: flex; align-items: center; gap: 1rem; margin-top: 1.25rem; }
.enregistrer-tout .aide { margin: 0; }
.legende { font-size: 0.8125rem; font-weight: 600; color: var(--texte-secondaire); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
