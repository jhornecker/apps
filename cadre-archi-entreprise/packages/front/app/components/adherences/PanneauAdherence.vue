<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type StyleValue } from 'vue'
import type { PropositionAdherenceApi } from '~/api/adherences.types'
import { useApiAdherences } from '~/api/adherences'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { positionnerPopup, type AdherenceApi, type MatriceAdherencesApi, type PositionPopup } from '~/utils/adherences'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Popup d'une paire d'initiatives (ligne = `a`, colonne = `b`), ancrée sur la case cliquée (maquettes 16 et 15), sans voile.
 * Étape 1 : les deux initiatives, le score avec sa note, les signaux, le bloc « Assistant » (seulement si le serveur l'annonce actif ; il ne crée
 * rien : la dépendance proposée se crée à confirmer, avec le sens, la nature et la criticité de la proposition ; « Autre suggestion » exclut
 * ce qui a déjà été vu) et trois actions : demander à l'assistant, ignorer l'adhérence (voisinage, réversible), abandonner l'initiative de la ligne.
 * Étape 2 : l'abandon (motif obligatoire, conséquences listées ; Échap revient à l'étape 1 sans perdre le motif). Fermeture par ×, Échap ou clic hors
 * de la popup (sauf sur un contrôle marqué `data-garde-popup`, comme la pastille « à traiter ») ; le focus revient sur la case.
 * Le serveur contrôle les rôles ; le front masque.
 */
const props = defineProps<{ matrice: MatriceAdherencesApi; a: string; b: string; adherence: AdherenceApi | undefined; ancre?: HTMLElement | null }>()
const emit = defineEmits<{ ferme: []; change: [] }>()
const { t, te } = useI18n()
const api = useApiAdherences()
const { aRole } = useSession()

const titre = (id: string): string => props.matrice.initiatives.find((i) => i.id === id)?.titre ?? id
const peutQualifier = computed(() => aRole('architecte') || aRole('porteur'))
const peutAbandonner = computed(() => aRole('architecte'))
const occupe = ref(false)
const erreur = ref('')
const info = ref('')
const proposition = ref<PropositionAdherenceApi | null>(null)
/** Tout ce que l'assistant a déjà proposé pour cette paire : renvoyé en `exclure` pour obtenir « une autre suggestion ». */
const vues = ref<{ qualification: string; sens?: string }[]>([])
const raisonProposition = ref('')
const etape = ref<'detail' | 'abandon'>('detail')
const motif = ref('')
const motifManquant = ref(false)
const popup = ref<HTMLElement | null>(null)
const champMotif = ref<HTMLTextAreaElement | null>(null)

watch(() => [props.a, props.b], () => {
  erreur.value = ''
  info.value = ''
  proposition.value = null
  vues.value = []
  raisonProposition.value = ''
  etape.value = 'detail'
  motif.value = ''
  motifManquant.value = false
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
  agir(async () => { await api.qualifierAdherence({ a: props.a, b: props.b, qualification: 'voisinage' }) }, t('adherences.ignoree'))

/** Interroge l'assistant : sans `exclure` pour une première demande, avec les propositions déjà vues pour « Autre suggestion ». */
const interroger = async (autre: boolean): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    if (!autre) vues.value = []
    const corps = autre ? { a: props.a, b: props.b, exclure: vues.value } : { a: props.a, b: props.b }
    const r = await api.proposerQualificationAdherence(corps)
    if (r.proposition !== null) {
      proposition.value = r.proposition
      vues.value = [...vues.value, r.proposition.dependance === null ? { qualification: r.proposition.qualification } : { qualification: r.proposition.qualification, sens: r.proposition.dependance.sens }]
      raisonProposition.value = ''
    } else {
      if (!autre) proposition.value = null
      raisonProposition.value = t(r.raison === 'aucune_autre' ? 'adherences.proposition_aucune_autre' : r.raison === 'indisponible' ? 'adherences.proposition_indisponible' : 'adherences.proposition_inactive')
    }
  } catch (e) {
    erreur.value = messageErreur(e)
  } finally {
    occupe.value = false
  }
}
const demanderAssistant = (): Promise<void> => interroger(false)
const autreSuggestion = (): Promise<void> => interroger(true)

/** « Créer la dépendance (à confirmer) » : sens, nature et criticité sont ceux de la proposition ; les porteurs la confirment ou la modifient dans l'onglet Lots. */
const creerDependance = (): Promise<void> => {
  const d = proposition.value?.dependance
  if (d === null || d === undefined) return Promise.resolve()
  return agir(async () => {
    await api.qualifierAdherence({ a: props.a, b: props.b, qualification: 'dependance', sens: d.sens, nature: d.nature, criticite: d.criticite, aConfirmer: true, justification: proposition.value?.justification ?? null })
    proposition.value = null
    vues.value = []
  }, t('adherences.dependance_creee', { a: d.source, b: d.cible }))
}

const ouvrirAbandon = async (): Promise<void> => {
  erreur.value = ''
  info.value = ''
  etape.value = 'abandon'
  await nextTick()
  champMotif.value?.focus({ preventScroll: true })
}
const annulerAbandon = (): void => {
  etape.value = 'detail'
  motifManquant.value = false
  erreur.value = ''
}
const abandonner = (): Promise<void> => {
  if (motif.value.trim() === '') {
    motifManquant.value = true
    erreur.value = t('adherences.abandon_motif_requis')
    return Promise.resolve()
  }
  motifManquant.value = false
  return agir(async () => {
    await api.abandonnerInitiative({ initiative: props.a, autre: props.b, motif: motif.value.trim() })
    etape.value = 'detail'
  }, t('adherences.abandonnee', { id: props.a }))
}

/* Ancrage : à gauche de la case, rabattue à droite ou dessous si elle sort de l'écran ; recalculée au défilement, au redimensionnement et quand le contenu change. */
const position = ref<PositionPopup | null>(null)
const positionner = (): void => {
  const el = popup.value
  if (el === null) return
  const rect = props.ancre?.isConnected === true ? props.ancre.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 3, right: window.innerWidth / 2, bottom: window.innerHeight / 3 }
  position.value = positionnerPopup(rect, { largeur: el.offsetWidth, hauteur: el.offsetHeight }, { largeur: window.innerWidth, hauteur: window.innerHeight })
}
const styleBoite = computed<StyleValue>(() => (position.value === null ? { visibility: 'hidden' } : { left: `${String(position.value.left)}px`, top: `${String(position.value.top)}px` }))
const styleFleche = computed<StyleValue>(() => {
  if (position.value === null) return {}
  return position.value.cote === 'gauche' || position.value.cote === 'droite' ? { top: `${String(position.value.fleche)}px` } : { left: `${String(position.value.fleche)}px` }
})
watch([etape, proposition, raisonProposition, info, erreur, () => props.adherence], () => { void nextTick(positionner) })

const dehors = (e: Event): void => {
  const cible = e.target
  if (!(cible instanceof Node)) return
  // Un contrôle de navigation (pastille « à traiter ») garde la popup ouverte : il la repositionne lui-même au `click`.
  if (cible instanceof Element && cible.closest('[data-garde-popup]') !== null) return
  if (popup.value?.contains(cible) === true || props.ancre?.contains(cible) === true) return
  emit('ferme')
}
/** Échap : à l'étape d'abandon, revient d'abord au détail (le motif saisi est gardé) ; sinon ferme. Ignoré si un autre contrôle l'a déjà pris (liste « Classement »). */
const echap = (e: KeyboardEvent): void => {
  if (e.key !== 'Escape' || e.defaultPrevented) return
  if (etape.value === 'abandon') {
    e.preventDefault()
    annulerAbandon()
    popup.value?.focus({ preventScroll: true })
    return
  }
  emit('ferme')
}
onMounted(() => {
  positionner()
  popup.value?.focus({ preventScroll: true })
  document.addEventListener('pointerdown', dehors)
  document.addEventListener('keydown', echap)
  window.addEventListener('resize', positionner)
  window.addEventListener('scroll', positionner, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', dehors)
  document.removeEventListener('keydown', echap)
  window.removeEventListener('resize', positionner)
  window.removeEventListener('scroll', positionner, true)
  if (props.ancre?.isConnected === true) props.ancre.focus({ preventScroll: true })
})
</script>

<template>
  <section
    ref="popup"
    class="popup"
    :class="position ? `cote-${position.cote}` : undefined"
    :style="styleBoite"
    role="dialog"
    tabindex="-1"
    :aria-label="t('adherences.panneau_titre', { a, b })"
  >
    <span
      class="fleche"
      :style="styleFleche"
      aria-hidden="true"
    />
    <button
      type="button"
      class="lien"
      :aria-label="t('adherences.panneau_fermer')"
      @click="emit('ferme')"
    >
      {{ t('adherences.croix') }}
    </button>
    <div class="contenu">
      <header class="tete">
        <h2>
          <i18n-t
            keypath="adherences.panneau_titre"
            tag="span"
          >
            <template #a>
              <IdLink :id="a" />
            </template>
            <template #b>
              <IdLink :id="b" />
            </template>
          </i18n-t>
        </h2>
      </header>
      <ul class="initiatives">
        <li><IdLink :id="a" /> {{ titre(a) }}</li>
        <li><IdLink :id="b" /> {{ titre(b) }}</li>
      </ul>
      <p
        v-if="adherence"
        class="score"
      >
        {{ t('adherences.panneau_score', { score: adherence.score, seuil: matrice.seuil }) }}
        <Pill
          :libelle="t(`adherences.etat.${adherence.etat}`)"
          :couleur="adherence.etat === 'qualifiee' ? 'conforme' : 'attente'"
        />
      </p>

      <template v-if="etape === 'detail'">
        <template v-if="adherence">
          <details
            class="info"
            open
          >
            <summary>{{ t('adherences.score_titre') }}</summary>
            <div class="note">
              <p><b>{{ t('adherences.score_texte_1_titre') }}</b> {{ t('adherences.score_texte_1') }}</p>
              <p>{{ t('adherences.score_texte_2', { seuil: matrice.seuil }) }}</p>
            </div>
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
              <code class="elements">{{ s.elements.join(', ') }}</code>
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
          v-if="matrice.assistantActif && proposition"
          class="proposition"
          data-test="assistant"
        >
          <h3>{{ t('adherences.assistant_titre') }}</h3>
          <p>
            <strong>{{ t('adherences.suggestion', { qualification: t(`adherences.qualification_minuscule.${proposition.qualification}`) }) }}</strong> {{ proposition.justification }}
            <small
              v-if="proposition.dependance"
              class="sens"
            >
              <i18n-t
                keypath="adherences.sens"
                tag="span"
              >
                <template #source>
                  <IdLink :id="proposition.dependance.source" />
                </template>
                <template #cible>
                  <IdLink :id="proposition.dependance.cible" />
                </template>
                <template #nature>
                  {{ t(`lots.nature.${proposition.dependance.nature}`) }}
                </template>
                <template #criticite>
                  {{ t(`lots.criticite.${proposition.dependance.criticite}`) }}
                </template>
              </i18n-t>
            </small>
          </p>
          <div
            v-if="peutQualifier"
            class="boutons"
          >
            <button
              v-if="proposition.dependance"
              type="button"
              class="principale"
              :disabled="occupe"
              @click="creerDependance"
            >
              {{ t('adherences.action_dependance_confirmer') }}
            </button>
            <button
              type="button"
              :disabled="occupe"
              @click="autreSuggestion"
            >
              {{ t('adherences.action_autre_suggestion') }}
            </button>
          </div>
        </section>
        <p
          v-if="matrice.assistantActif && raisonProposition"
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
            v-if="matrice.assistantActif"
            type="button"
            :disabled="occupe"
            @click="demanderAssistant"
          >
            {{ t('adherences.action_assistant') }}
          </button>
          <span class="espace" />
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
            @click="ouvrirAbandon"
          >
            {{ t('adherences.action_abandonner', { id: a }) }}
          </button>
        </div>
      </template>

      <form
        v-else
        class="abandon"
        @submit.prevent="abandonner"
      >
        <h3>{{ t('adherences.abandon_titre', { id: a, titre: titre(a) }) }}</h3>
        <label>{{ t('adherences.abandon_motif') }}
          <textarea
            ref="champMotif"
            v-model="motif"
            rows="3"
            maxlength="1000"
            aria-required="true"
            :aria-invalid="motifManquant"
          /></label>
        <div class="consequences">
          <p>{{ t('adherences.abandon_effets_intro') }}</p>
          <ul>
            <li>{{ t('adherences.abandon_effet_1', { id: a }) }}</li>
            <li>{{ t('adherences.abandon_effet_2', { id: a, autre: b }) }}</li>
            <li>{{ t('adherences.abandon_effet_3') }}</li>
          </ul>
        </div>
        <div class="actions">
          <span class="espace" />
          <button
            type="button"
            class="annuler"
            @click="annulerAbandon"
          >
            {{ t('adherences.annuler') }}
          </button>
          <button
            type="submit"
            class="danger"
            :disabled="occupe"
          >
            {{ occupe ? t('adherences.occupe') : t('adherences.abandon_valider', { id: a }) }}
          </button>
        </div>
      </form>

      <p
        v-if="info"
        role="status"
      >
        {{ info }}
      </p>
      <MessageErreur
        :message="erreur"
      />
    </div>
  </section>
</template>

<style scoped>
.popup { position: fixed; z-index: 40; box-sizing: border-box; width: min(26rem, calc(100vw - 1.5rem)); text-align: left; background: var(--surface); color: var(--texte); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau); }
.contenu { box-sizing: border-box; max-height: calc(100vh - 1.5rem); overflow-y: auto; padding: 0.9rem 1.1rem; border-radius: var(--rayon); }
.popup:focus { outline: none; }
.popup:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
.fleche { position: absolute; width: 12px; height: 12px; background: var(--surface); border: 1px solid var(--bordure); transform: rotate(45deg); }
.cote-gauche .fleche { right: -7px; border-left: 0; border-bottom: 0; }
.cote-droite .fleche { left: -7px; border-right: 0; border-top: 0; }
.cote-dessous .fleche { top: -7px; border-right: 0; border-bottom: 0; }
.cote-dessus .fleche { bottom: -7px; border-left: 0; border-top: 0; }
.tete h2 { margin: 0 2rem 0.3rem 0; font-size: 1rem; }
.initiatives { list-style: none; margin: 0.2rem 0 0.8rem; padding: 0; display: grid; gap: 0.25rem; font-size: 0.9rem; }
@media (max-width: 56.25rem) { .initiatives { grid-template-columns: minmax(0, 1fr); } }
.score { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; font-weight: 700; margin: 0.2rem 0 0.4rem; }
.info { margin: 0.2rem 0 0.6rem; font-size: 0.84rem; }
.info summary { color: var(--couleur-accent); cursor: pointer; margin-bottom: 0.4rem; }
.note { background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); border: 1px solid color-mix(in srgb, var(--couleur-accent) 25%, var(--surface)); border-radius: var(--rayon-petit); padding: 0.6rem 0.8rem; color: var(--texte); }
.note p { margin: 0.2rem 0; }
.discret { color: var(--texte-secondaire); font-size: 0.875rem; }
h3 { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--texte-secondaire); margin: 0.8rem 0 0.3rem; }
.signaux { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.25rem; font-size: 0.9rem; }
@media (max-width: 56.25rem) { .signaux { grid-template-columns: minmax(0, 1fr); } }
.elements { margin-left: 0.3rem; font-family: var(--police-mono); font-size: 0.78rem; color: var(--texte-secondaire); }
.actions { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.9rem; padding-top: 0.8rem; border-top: 1px solid var(--bordure); }
.espace { flex: 1; }
.actions button, .proposition button { padding: 0.4rem 0.6rem; font: inherit; font-size: 0.85rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.proposition button.principale { background: var(--couleur-accent); color: var(--couleur-sur-accent); border-color: var(--couleur-accent); }
.actions button.danger { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); border-color: color-mix(in srgb, var(--statut-ecart) 45%, var(--surface)); }
.actions button:disabled, .proposition button:disabled { opacity: 0.6; cursor: default; }
.abandon label { display: grid; gap: 0.25rem; font-size: 0.85rem; color: var(--texte-secondaire); margin-top: 0.4rem; }
@media (max-width: 56.25rem) { .abandon label { grid-template-columns: minmax(0, 1fr); } }
.abandon textarea { width: 100%; box-sizing: border-box; padding: 0.5rem 0.65rem; font: inherit; font-size: 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); box-shadow: 0 0 0 3px color-mix(in srgb, var(--couleur-accent) 20%, var(--surface)); resize: vertical; }
.consequences { margin-top: 0.7rem; padding: 0.55rem 0.75rem; font-size: 0.84rem; color: var(--texte-secondaire); border-radius: var(--rayon-petit); border: 1px solid color-mix(in srgb, var(--statut-ecart) 30%, var(--surface)); background: color-mix(in srgb, var(--statut-ecart) 6%, var(--surface)); }
.consequences p { margin: 0; }
.consequences ul { margin: 0.25rem 0 0; padding-left: 1.1rem; }
.proposition { background: color-mix(in srgb, var(--statut-nuance) 9%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-nuance) 30%, var(--surface)); border-radius: var(--rayon); padding: 0.6rem 0.9rem; margin-top: 0.8rem; }
.proposition h3 { margin-top: 0; color: color-mix(in srgb, var(--statut-nuance) 75%, var(--texte)); }
.proposition p { margin: 0.25rem 0 0.5rem; font-size: 0.88rem; }
.proposition .sens { display: block; margin-top: 0.15rem; color: var(--texte-secondaire); font-size: 0.78rem; }
.proposition .sens :deep(.id-link) { font-size: inherit; padding: 0; background: none; }
.boutons { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.lien { position: absolute; right: 0.7rem; top: 0.5rem; background: none; border: 0; cursor: pointer; font-size: 1.3rem; line-height: 1; color: var(--texte-secondaire); }
.erreur { color: var(--texte-ecart); }
</style>
