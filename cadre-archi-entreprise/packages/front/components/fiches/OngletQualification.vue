<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'

/** Les dix questions de qualification : réponse, source (document ou saisie), validation humaine. Ne bloque aucun passage d'étape. */
type Reponse = { reponse: string | null; source?: string; valide: boolean }
const QUESTIONS = ['enjeu', 'sponsor', 'nature', 'perimetre', 'donnees', 'utilisateurs', 'realisation', 'integrations', 'contraintes', 'dureeDeVie'] as const
const SOURCES = ['edb', 'etude_opportunite', 'saisie'] as const
const props = defineProps<{ id: string; qualification: Readonly<Record<string, Reponse | undefined>>; completude: number }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { aRole } = useSession()
const api = useApi()
const peutRepondre = computed(() => aRole('architecte', 'porteur'))
const brouillons = ref<Record<string, { reponse: string; source: string; valide: boolean }>>({})
const erreur = ref('')
const enCours = ref('')

// Proposition par l'assistant : le texte d'un document collé, jamais une pièce jointe (hypothèse 2 de l'epic).
type Resultat = { degrade: boolean; appliquees: { question: string; source: string; extrait: string }[]; ignorees: string[]; contradictions: { question: string; detail: string }[] }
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
    resultat.value = await api.ecrire<Resultat>('commandes/qualifierDepuisEdb', 'POST', { id: props.id, documents: [{ nom, nature: doc.value.nature, texte: doc.value.texte }] })
    if (!resultat.value.degrade) emit('change')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreurAssistant.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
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
const enregistrer = async (q: string): Promise<void> => {
  const b = courant(q)
  enCours.value = q
  erreur.value = ''
  try {
    await api.ecrire('commandes/repondreQualification', 'POST', { id: props.id, question: q, reponse: b.reponse.trim() === '' ? null : b.reponse.trim(), source: b.source, valide: b.valide })
    emit('change')
  } catch (e) {
    const cle = `erreur.${lireErreurApi(e).code}`
    erreur.value = te(cle) ? t(cle, { champ: q }) : t('erreur.generique')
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
    <p
      v-if="erreur"
      role="alert"
      class="erreur"
    >
      {{ erreur }}
    </p>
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
          <select v-model="doc.nature">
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
        :disabled="proposition || doc.texte.trim() === ''"
        @click="proposer"
      >
        {{ proposition ? t('action.envoi') : t('qualification.assistant.proposer') }}
      </button>
      <p
        v-if="erreurAssistant"
        role="alert"
        class="erreur"
      >
        {{ erreurAssistant }}
      </p>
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
        v-for="q in QUESTIONS"
        :key="q"
      >
        <h3>{{ t(`qualification.question.${q}`) }}</h3>
        <template v-if="peutRepondre">
          <label>
            <span class="visuel-cache">{{ t('qualification.reponse') }}</span>
            <textarea
              v-model="courant(q).reponse"
              rows="2"
            />
          </label>
          <div class="ligne">
            <label>
              {{ t('qualification.source') }}
              <select v-model="courant(q).source">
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
            <button
              type="button"
              :disabled="enCours === q"
              @click="enregistrer(q)"
            >
              {{ t('qualification.enregistrer') }}
            </button>
          </div>
        </template>
        <template v-else>
          <p>{{ qualification[q]?.reponse ?? t('qualification.sans_reponse') }}</p>
          <Pill
            v-if="qualification[q]?.valide"
            :libelle="t('qualification.valide')"
            couleur="conforme"
          />
        </template>
      </li>
    </ol>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 1rem; color: var(--texte-secondaire); }
.erreur { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.assistant { display: grid; gap: 0.6rem; margin: 0 0 1.5rem; padding: 1rem; border: 1px dashed var(--bordure); border-radius: var(--rayon-petit); }
.assistant h3 { margin: 0; }
input[type='text'] { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.questions { margin: 0; padding-left: 1.2rem; display: grid; gap: 1.1rem; }
h3 { margin: 0 0 0.4rem; font-size: 0.95rem; }
textarea { font: inherit; width: 100%; padding: 0.45rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; margin-top: 0.4rem; }
select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { font: inherit; padding: 0.35rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
