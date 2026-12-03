<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import type { AdherenceApi, MatriceAdherencesApi } from '~/utils/adherences'

/**
 * Popup d'une paire d'initiatives (ligne = `a`, colonne = `b`) : les deux initiatives, le score avec sa note « à quoi correspond ce
 * score ? », les signaux, la suggestion de l'assistant (qui ne crée rien) et trois actions : demander à l'assistant, ignorer l'adhérence
 * (voisinage, réversible), abandonner l'initiative de la ligne (motif obligatoire). Le serveur contrôle les rôles ; le front masque.
 */
const props = defineProps<{ matrice: MatriceAdherencesApi; a: string; b: string; adherence: AdherenceApi | undefined }>()
const emit = defineEmits<{ ferme: []; change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const { aRole } = useSession()

const titre = (id: string): string => props.matrice.initiatives.find((i) => i.id === id)?.titre ?? id
const peutQualifier = computed(() => aRole('architecte') || aRole('porteur'))
const peutAbandonner = computed(() => aRole('architecte'))
const occupe = ref(false)
const erreur = ref('')
const info = ref('')
const proposition = ref<{ qualification: string; justification: string } | null>(null)
const raisonProposition = ref('')
const abandonOuvert = ref(false)
const motif = ref('')

watch(() => [props.a, props.b], () => {
  erreur.value = ''
  info.value = ''
  proposition.value = null
  raisonProposition.value = ''
  abandonOuvert.value = false
  motif.value = ''
})

const messageErreur = (e: unknown): string => {
  const err = lireErreurApi(e)
  return te(`erreur.${err.code}`) ? t(`erreur.${err.code}`, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

/** Exécute une action serveur : un seul appel à la fois, message de réussite ou erreur, puis relecture de la matrice. */
const agir = async (appel: () => Promise<void>, reussite: string): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    await appel()
    info.value = reussite
    emit('change')
  } catch (e) {
    erreur.value = messageErreur(e)
  } finally {
    occupe.value = false
  }
}

const ignorer = (): Promise<void> =>
  agir(async () => { await api.ecrire('commandes/qualifierAdherence', 'POST', { a: props.a, b: props.b, qualification: 'voisinage' }) }, t('adherences.ignoree'))

const demanderAssistant = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    const r = await api.ecrire<{ proposition: { qualification: string; justification: string } | null; raison: string | null }>('commandes/proposerQualificationAdherence', 'POST', { a: props.a, b: props.b })
    proposition.value = r.proposition
    raisonProposition.value = r.proposition !== null ? '' : r.raison === 'indisponible' ? t('adherences.proposition_indisponible') : t('adherences.proposition_inactive')
  } catch (e) {
    erreur.value = messageErreur(e)
  } finally {
    occupe.value = false
  }
}

/** « Créer la dépendance (à confirmer) » : la ligne dépend de la colonne ; les porteurs la confirment ou la modifient dans l'onglet Lots. */
const creerDependance = (): Promise<void> =>
  agir(async () => {
    await api.ecrire('commandes/qualifierAdherence', 'POST', { a: props.a, b: props.b, qualification: 'dependance', sens: 'a_depend_de_b', aConfirmer: true, justification: proposition.value?.justification ?? null })
  }, t('adherences.dependance_creee', { a: props.a, b: props.b }))

const abandonner = (): Promise<void> => {
  if (motif.value.trim() === '') {
    erreur.value = t('adherences.abandon_motif_requis')
    return Promise.resolve()
  }
  return agir(async () => {
    await api.ecrire('commandes/abandonnerInitiative', 'POST', { initiative: props.a, autre: props.b, motif: motif.value.trim() })
    abandonOuvert.value = false
  }, t('adherences.abandonnee', { id: props.a }))
}
</script>

<template>
  <div
    class="voile"
    @click.self="emit('ferme')"
    @keydown.esc="emit('ferme')"
  >
    <section
      class="popup"
      role="dialog"
      :aria-label="t('adherences.panneau_titre', { a, b })"
    >
      <header class="tete">
        <h2>{{ t('adherences.panneau_titre', { a, b }) }}</h2>
        <button
          type="button"
          class="lien"
          :aria-label="t('adherences.panneau_fermer')"
          @click="emit('ferme')"
        >
          {{ t('adherences.croix') }}
        </button>
      </header>
      <p class="initiatives">
        <IdLink
          :id="a"
          :titre="titre(a)"
        /><br>
        <IdLink
          :id="b"
          :titre="titre(b)"
        />
      </p>
      <template v-if="adherence">
        <p class="score">
          {{ t('adherences.panneau_score', { score: adherence.score, seuil: matrice.seuil }) }}
          <Pill
            :libelle="t(`adherences.etat.${adherence.etat}`)"
            :couleur="adherence.etat === 'qualifiee' ? 'conforme' : 'attente'"
          />
        </p>
        <details class="note">
          <summary>{{ t('adherences.score_titre') }}</summary>
          <p>{{ t('adherences.score_texte', { seuil: matrice.seuil }) }}</p>
        </details>
        <h3>{{ t('adherences.panneau_signaux') }}</h3>
        <ul
          v-if="adherence.signaux.length > 0"
          class="signaux"
        >
          <li
            v-for="s in adherence.signaux"
            :key="s.code"
          >
            <strong>{{ t(`adherences.signal.${s.code}`) }}</strong> <span class="discret">({{ t('adherences.poids', { n: s.poids }) }})</span>
            <span class="elements"> {{ s.elements.join(', ') }}</span>
          </li>
        </ul>
        <p
          v-else
          class="discret"
        >
          {{ t('adherences.panneau_aucun_signal') }}
        </p>
      </template>
      <p
        v-else
        class="discret"
      >
        {{ t('adherences.panneau_aucun_signal') }}
      </p>

      <section
        v-if="proposition"
        class="proposition"
      >
        <h3>{{ t('adherences.proposition_titre') }}</h3>
        <p>
          <strong>{{ t(`adherences.qualification.${proposition.qualification}`) }}</strong> · {{ proposition.justification }}
        </p>
        <button
          v-if="peutQualifier && proposition.qualification === 'dependance'"
          type="button"
          class="principale"
          :disabled="occupe"
          @click="creerDependance"
        >
          {{ t('adherences.action_dependance_confirmer') }}
        </button>
      </section>
      <p
        v-if="raisonProposition"
        role="status"
        class="discret"
      >
        {{ raisonProposition }}
      </p>

      <p
        v-if="!peutQualifier"
        class="discret"
      >
        {{ t('adherences.lecture_seule') }}
      </p>
      <div
        v-else
        class="actions"
      >
        <button
          type="button"
          :disabled="occupe"
          @click="demanderAssistant"
        >
          {{ t('adherences.action_assistant') }}
        </button>
        <button
          type="button"
          :disabled="occupe"
          @click="ignorer"
        >
          {{ t('adherences.action_ignorer') }}
        </button>
        <button
          v-if="peutAbandonner"
          type="button"
          class="danger"
          :disabled="occupe"
          @click="abandonOuvert = !abandonOuvert"
        >
          {{ t('adherences.action_abandonner', { id: a }) }}
        </button>
      </div>
      <form
        v-if="abandonOuvert"
        class="abandon"
        @submit.prevent="abandonner"
      >
        <label>{{ t('adherences.abandon_motif') }}
          <textarea
            v-model="motif"
            rows="3"
            maxlength="1000"
          /></label>
        <p class="discret">
          {{ t('adherences.abandon_effets', { id: a, autre: b }) }}
        </p>
        <div class="actions">
          <button
            type="submit"
            class="danger"
            :disabled="occupe"
          >
            {{ occupe ? t('adherences.occupe') : t('adherences.abandon_valider', { id: a }) }}
          </button>
          <button
            type="button"
            @click="abandonOuvert = false"
          >
            {{ t('adherences.annuler') }}
          </button>
        </div>
      </form>

      <p
        v-if="info"
        role="status"
      >
        {{ info }}
      </p>
      <p
        v-if="erreur"
        role="alert"
        class="erreur"
      >
        {{ erreur }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.voile { position: fixed; inset: 0; z-index: 40; background: color-mix(in srgb, var(--texte) 25%, transparent); display: flex; align-items: center; justify-content: center; padding: 1rem; }
.popup { width: min(34rem, 100%); max-height: 100%; overflow-y: auto; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-popup, 0 10px 30px rgb(0 0 0 / 25%)); padding: 1rem 1.25rem; }
.tete { display: flex; justify-content: space-between; align-items: center; }
.tete h2 { margin: 0; font-size: 1.05rem; }
h3 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--texte-secondaire); margin: 1rem 0 0.4rem; }
.initiatives { line-height: 1.7; margin: 0.5rem 0; }
.score { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; font-weight: 600; margin: 0.25rem 0; }
.note { font-size: 0.85rem; color: var(--texte-secondaire); }
.note summary { cursor: pointer; }
.discret { color: var(--texte-secondaire); font-size: 0.875rem; }
.signaux { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.3rem; }
.elements { margin-left: 0.4rem; font-family: var(--police-mono); font-size: 0.8rem; color: var(--texte-secondaire); }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem; }
.actions button, .proposition button { padding: 0.4rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.proposition button.principale { background: var(--couleur-accent); color: var(--couleur-sur-accent); border-color: var(--couleur-accent); }
.actions button.danger { color: var(--statut-ecart); border-color: var(--statut-ecart); }
.actions button:disabled, .proposition button:disabled { opacity: 0.6; cursor: default; }
.abandon { display: grid; gap: 0.5rem; margin-top: 0.75rem; }
.abandon label { display: grid; gap: 0.2rem; font-size: 0.85rem; }
.abandon textarea { padding: 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); font: inherit; }
.proposition { background: var(--surface-douce); border-radius: var(--rayon); padding: 0.6rem 0.9rem; margin-top: 0.75rem; }
.lien { text-decoration: none; background: none; border: 0; cursor: pointer; font-size: 1.2rem; color: var(--texte-secondaire); }
.erreur { color: var(--statut-ecart); }
</style>
