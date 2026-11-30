<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { base64 } from '~/utils/base64'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import Carte from '~/components/socle/Carte.vue'

/**
 * Transcription de la séance : import (Teams par défaut, Plaud MCP en option, dépôt d'un fichier), résumé, texte repéré
 * par segment, texte d'invitation avec la mention d'enregistrement. Le contenu d'une transcription est une donnée non fiable :
 * il n'est jamais rendu en HTML (interpolation seulement), et rien n'y est exécuté.
 */
type Fournisseur = 'teams' | 'plaud' | 'manuel'
type Segment = { locuteur: string; debut: string | null; texte: string }
type Vue = { transcription: { fournisseur: Fournisseur; reference: string; importeLe: string; importePar: string; intervenants: string[]; segments: Segment[] }; empreinte: string }

const props = defineProps<{ revue: string; statut: string }>()
const emit = defineEmits<{ change: [] }>()
const MAX_AFFICHES = 100
const EXTENSIONS = ['vtt', 'txt', 'md'] as const
const { t, te } = useI18n()
const { aRole } = useSession()
const api = useApi()
const format = useFormat()

const vue = ref<Vue | null>(null)
const fournisseurs = ref<Fournisseur[]>(['manuel'])
const fournisseur = ref<Fournisseur>('manuel')
const reunion = ref('')
const invitation = ref<{ sujet: string; texte: string } | null>(null)
const occupe = ref(false)
const erreur = ref('')
const info = ref('')
const texteVisible = ref(false)
/** Import de passages en commentaires (L2-E05-F03) : segments cochés, objet concerné, note. */
const MAX_SEGMENTS_COMMENTAIRE = 5
const cochesSegments = ref<number[]>([])
const objetCommentaire = ref('')
const noteCommentaire = ref('')
const basculer = (n: number): void => {
  cochesSegments.value = cochesSegments.value.includes(n) ? cochesSegments.value.filter((x) => x !== n) : [...cochesSegments.value, n]
}
const peutCommenter = computed(() => aRole('architecte') && cochesSegments.value.length > 0 && cochesSegments.value.length <= MAX_SEGMENTS_COMMENTAIRE && objetCommentaire.value !== '')
const commenter = async (): Promise<void> => {
  if (occupe.value || !peutCommenter.value) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    const r = await api.ecrire<{ ignores: unknown[] }>('commandes/importerCommentaires', 'POST', {
      revue: props.revue,
      commentaires: [{ objet: objetCommentaire.value, segments: cochesSegments.value, ...(noteCommentaire.value.trim() === '' ? {} : { note: noteCommentaire.value.trim() }) }],
    })
    info.value = r.ignores.length > 0 ? t('transcription.commentaires.doublon') : t('transcription.commentaires.ok')
    cochesSegments.value = []
    noteCommentaire.value = ''
    emit('change')
  } catch (e) {
    erreur.value = message(e)
  } finally {
    occupe.value = false
  }
}

const peutImporter = computed(() => aRole('architecte') && props.statut !== 'planifiee')
const segmentsAffiches = computed(() => vue.value?.transcription.segments.slice(0, MAX_AFFICHES) ?? [])

const message = (e: unknown): string => {
  const err = lireErreurApi(e)
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  return te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

const charger = async (): Promise<void> => {
  erreur.value = ''
  try {
    vue.value = (await api.lire<{ vue: Vue | null }>(`instances/${props.revue}/transcription`)).vue
    if (aRole('architecte')) {
      const f = await api.lire<{ fournisseurs: Fournisseur[]; defaut: Fournisseur }>('transcriptions/fournisseurs')
      fournisseurs.value = f.fournisseurs
      fournisseur.value = f.defaut
      invitation.value = await api.lire<{ sujet: string; texte: string }>(`instances/${props.revue}/invitation`)
    }
  } catch {
    erreur.value = t('transcription.erreur_chargement')
  }
}
onMounted(() => { void charger() })

const importer = async (corps: Record<string, unknown>): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    const r = await api.ecrire<{ transcription: { nombreSegments: number } }>('commandes/importerTranscription', 'POST', { revue: props.revue, fournisseur: fournisseur.value, ...corps })
    info.value = t('transcription.importee', { n: r.transcription.nombreSegments })
    await charger()
    emit('change')
  } catch (e) {
    erreur.value = message(e)
  } finally {
    occupe.value = false
  }
}
const deposer = async (fichiers: File[]): Promise<void> => {
  const f = fichiers[0]
  if (f === undefined) return
  await importer({ fichier: { nom: f.name, contenuBase64: base64(new Uint8Array(await f.arrayBuffer())) } })
}
const refuses = (): void => { erreur.value = t('transcription.fichier_refuse') }
const copier = async (): Promise<void> => {
  if (invitation.value === null) return
  try {
    await navigator.clipboard.writeText(invitation.value.texte)
    info.value = t('transcription.invitation_copie')
  } catch {
    info.value = ''
  }
}
</script>

<template>
  <Carte :titre="t('transcription.titre')">
    <p class="aide">
      {{ t('transcription.aide') }}
    </p>
    <div
      v-if="vue"
      class="resume"
    >
      <p>{{ t('transcription.resume', { fournisseur: t(`transcription.fournisseurs.${vue.transcription.fournisseur}`), date: format.date(vue.transcription.importeLe), par: vue.transcription.importePar }) }}</p>
      <p>
        {{ vue.transcription.intervenants.length > 0 ? t('transcription.intervenants', { liste: vue.transcription.intervenants.join(', ') }) : t('transcription.aucun_intervenant') }}
        · {{ t('transcription.segments', { n: vue.transcription.segments.length }) }}
      </p>
      <button
        type="button"
        class="discret"
        :aria-expanded="texteVisible"
        @click="texteVisible = !texteVisible"
      >
        {{ texteVisible ? t('transcription.masquer') : t('transcription.voir') }}
      </button>
      <table
        v-if="texteVisible"
        class="segments"
      >
        <thead>
          <tr>
            <th v-if="peutImporter" />
            <th>{{ t('transcription.col_numero') }}</th>
            <th>{{ t('transcription.col_debut') }}</th>
            <th>{{ t('transcription.col_locuteur') }}</th>
            <th>{{ t('transcription.col_texte') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(s, i) in segmentsAffiches"
            :key="i"
          >
            <td v-if="peutImporter">
              <input
                type="checkbox"
                :checked="cochesSegments.includes(i + 1)"
                :disabled="occupe || (!cochesSegments.includes(i + 1) && cochesSegments.length >= MAX_SEGMENTS_COMMENTAIRE)"
                :aria-label="t('transcription.commentaires.choisir', { n: i + 1 })"
                @change="basculer(i + 1)"
              >
            </td>
            <td>{{ i + 1 }}</td>
            <td>{{ s.debut ?? '' }}</td>
            <td>{{ s.locuteur }}</td>
            <td>{{ s.texte }}</td>
          </tr>
        </tbody>
      </table>
      <form
        v-if="texteVisible && peutImporter"
        class="import"
        @submit.prevent="commenter"
      >
        <h3>{{ t('transcription.commentaires.titre') }}</h3>
        <p class="aide">
          {{ t('transcription.commentaires.aide') }}
        </p>
        <label for="commentaire-objet">{{ t('transcription.commentaires.objet') }}</label>
        <ReferenceRecherche
          id="commentaire-objet"
          v-model="objetCommentaire"
          :types="['decision', 'initiative']"
        />
        <label>
          {{ t('transcription.commentaires.note') }}
          <input
            v-model="noteCommentaire"
            type="text"
            maxlength="500"
          >
        </label>
        <button
          type="submit"
          :disabled="occupe || !peutCommenter"
        >
          {{ t('transcription.commentaires.importer') }}
        </button>
      </form>
      <p
        v-if="texteVisible && vue.transcription.segments.length > MAX_AFFICHES"
        class="aide"
      >
        {{ t('transcription.segments_tronques', { max: MAX_AFFICHES }) }}
      </p>
    </div>
    <div
      v-else-if="!erreur"
      class="vide"
    >
      <strong>{{ t('transcription.vide') }}</strong>
      <p class="aide">
        {{ t('transcription.vide_texte') }}
      </p>
    </div>

    <form
      v-if="peutImporter"
      class="import"
      @submit.prevent="importer({ reunion })"
    >
      <label>
        {{ t('transcription.fournisseur') }}
        <select
          v-model="fournisseur"
          :disabled="occupe"
        >
          <option
            v-for="f in fournisseurs"
            :key="f"
            :value="f"
          >
            {{ t(`transcription.fournisseurs.${f}`) }}
          </option>
        </select>
      </label>
      <template v-if="fournisseur !== 'manuel'">
        <label>
          {{ t(`transcription.reunion_${fournisseur}`) }}
          <input
            v-model="reunion"
            type="text"
            maxlength="2048"
            autocomplete="off"
          >
        </label>
        <button
          type="submit"
          :disabled="occupe || reunion.trim() === ''"
        >
          {{ occupe ? t('transcription.en_cours') : t('transcription.importer') }}
        </button>
      </template>
      <template v-else>
        <ZoneDepot
          :acceptees="EXTENSIONS"
          :occupe="occupe"
          @fichiers="deposer"
          @refus="refuses"
        />
        <p class="aide">
          {{ occupe ? t('transcription.en_cours') : t('transcription.fichier_aide') }}
        </p>
      </template>
    </form>

    <p
      v-if="erreur"
      role="alert"
      class="erreur"
    >
      {{ erreur }}
    </p>
    <p
      v-if="info"
      role="status"
      class="info"
    >
      {{ info }}
    </p>

    <section
      v-if="invitation"
      class="invitation"
    >
      <h3>{{ t('transcription.invitation') }}</h3>
      <p class="aide">
        {{ t('transcription.invitation_aide') }}
      </p>
      <pre>{{ invitation.texte }}</pre>
      <button
        type="button"
        class="discret"
        @click="copier"
      >
        {{ t('transcription.invitation_copier') }}
      </button>
    </section>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.resume p { margin: 0 0 0.4rem; }
.vide { margin-bottom: 0.75rem; }
.import { display: grid; gap: 0.6rem; margin-top: 0.75rem; max-width: 36rem; }
.import label { display: grid; gap: 0.25rem; font-size: 0.875rem; }
input, select { font: inherit; padding: 0.35rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.segments { width: 100%; border-collapse: collapse; margin-top: 0.6rem; }
.segments th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); padding: 0.35rem 0.5rem; }
.segments td { padding: 0.4rem 0.5rem; border-top: 1px solid var(--bordure); vertical-align: top; overflow-wrap: anywhere; }
.erreur { margin: 0.75rem 0 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.info { margin: 0.75rem 0 0; }
.invitation { margin-top: 1.25rem; }
h3 { margin: 1rem 0 0.4rem; font-size: 0.95rem; }
.invitation h3 { margin: 0 0 0.4rem; font-size: 0.95rem; }
pre { white-space: pre-wrap; margin: 0 0 0.6rem; padding: 0.6rem 0.75rem; background: var(--surface-secondaire, var(--surface)); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); font: inherit; }
button { font: inherit; padding: 0.4rem 1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.discret { background: var(--surface); color: var(--couleur-accent); padding: 0.2rem 0.7rem; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
