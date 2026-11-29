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

const courant = (q: string) => {
  const r = props.qualification[q]
  return (brouillons.value[q] ??= { reponse: r?.reponse ?? '', source: r?.source ?? 'saisie', valide: r?.valide ?? false })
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
.questions { margin: 0; padding-left: 1.2rem; display: grid; gap: 1.1rem; }
h3 { margin: 0 0 0.4rem; font-size: 0.95rem; }
textarea { font: inherit; width: 100%; padding: 0.45rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; margin-top: 0.4rem; }
select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { font: inherit; padding: 0.35rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
