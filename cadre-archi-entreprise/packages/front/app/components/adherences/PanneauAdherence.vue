<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type StyleValue } from 'vue'
import type { DependanceMatriceApi } from '~/utils/adherences'
import type { PropositionAdherenceApi } from '~/api/adherences.types'
import { useApiAdherences } from '~/api/adherences'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { positionnerPopup, type AdherenceApi, type MatriceAdherencesApi, type PositionPopup } from '~/utils/adherences'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Popup d'une paire d'initiatives (ligne = `a`, colonne = `b`), ancrée sur la case cliquée (maquettes 16 et 15), sans voile.
 * Une case vide : poser une dépendance (sens, bloquante ou non, motif facultatif). Une case déjà remplie : changer le type de la dépendance ou la supprimer.
 * Un signal détecté : « Ignorer » (voisinage, réversible) ou poser la dépendance ; le bloc « Assistant » (seulement si le serveur l'annonce actif) ne crée
 * rien sans confirmation. L'abandon d'initiative n'est plus proposé ici. Fermeture par ×, Échap ou clic hors de la popup (sauf sur un contrôle marqué
 * `data-garde-popup`) ; le focus revient sur la case.
 * Le serveur contrôle les rôles ; le front masque.
 */
const props = defineProps<{ matrice: MatriceAdherencesApi; a: string; b: string; adherence: AdherenceApi | undefined; ancre?: HTMLElement | null }>()
const emit = defineEmits<{ ferme: []; change: [] }>()
const { t, te } = useI18n()
const api = useApiAdherences()
const { aRole } = useSession()

/** « P1 », « P2 »… : la priorité de l'initiative, telle que la matrice la renvoie. */
const priorite = (id: string): string => (props.matrice.initiatives.find((i) => i.id === id)?.priorite ?? '').toUpperCase()
const titre = (id: string): string => props.matrice.initiatives.find((i) => i.id === id)?.titre ?? id
const peutQualifier = computed(() => aRole('architecte') || aRole('porteur'))
const occupe = ref(false)
const erreur = ref('')
const info = ref('')
const proposition = ref<PropositionAdherenceApi | null>(null)
/** Tout ce que l'assistant a déjà proposé pour cette paire : renvoyé en `exclure` pour obtenir « une autre suggestion ». */
const vues = ref<{ qualification: string; sens?: string }[]>([])
const raisonProposition = ref('')
const sens = ref<'a_depend_de_b' | 'b_depend_de_a'>('a_depend_de_b')
const criticite = ref<'bloquante' | 'souhaitable'>('bloquante')
const motif = ref('')
const popup = ref<HTMLElement | null>(null)

watch(() => [props.a, props.b], () => {
  erreur.value = ''
  info.value = ''
  proposition.value = null
  vues.value = []
  raisonProposition.value = ''
  sens.value = 'a_depend_de_b'
  criticite.value = 'bloquante'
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

/** Dépendances déjà posées entre les deux initiatives (dans un sens ou dans l'autre, au niveau de l'initiative ou d'un de ses lots). */
const liens = computed(() => props.matrice.dependances.filter((d) => (d.sourceInitiative === props.a && d.cibleInitiative === props.b) || (d.sourceInitiative === props.b && d.cibleInitiative === props.a)))
const aDependance = computed(() => liens.value.length > 0)

/** « Poser » : dépendance de la case (sens et type choisis, motif facultatif), créée sans attente de confirmation. */
const poser = (): Promise<void> =>
  agir(async () => {
    await api.qualifierAdherence({ a: props.a, b: props.b, qualification: 'dependance', sens: sens.value, nature: 'fin_debut', criticite: criticite.value, aConfirmer: false, justification: motif.value.trim() === '' ? null : motif.value.trim() })
    motif.value = ''
  }, t('adherences.dependance_posee', { a: sens.value === 'a_depend_de_b' ? props.a : props.b, b: sens.value === 'a_depend_de_b' ? props.b : props.a }))
/** Change le type d'une dépendance existante (même source, cible et nature). */
const rendre = (d: DependanceMatriceApi, valeur: 'bloquante' | 'souhaitable'): Promise<void> =>
  agir(async () => { await api.declarerDependance({ source: d.source, cible: d.cible, nature: d.nature, criticite: valeur, justification: d.justification, livrableAttendu: d.livrableAttendu, aConfirmer: d.aConfirmer }) }, t('adherences.dependance_modifiee'))
const supprimer = (d: DependanceMatriceApi): Promise<void> =>
  agir(async () => { await api.retirerDependance({ source: d.source, cible: d.cible }) }, t('adherences.dependance_supprimee'))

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
watch([proposition, raisonProposition, info, erreur, () => props.adherence], () => { void nextTick(positionner) })

const dehors = (e: Event): void => {
  const cible = e.target
  if (!(cible instanceof Node)) return
  // Un contrôle de navigation (pastille « à traiter ») garde la popup ouverte : il la repositionne lui-même au `click`.
  if (cible instanceof Element && cible.closest('[data-garde-popup]') !== null) return
  if (popup.value?.contains(cible) === true || props.ancre?.contains(cible) === true) return
  emit('ferme')
}
/** Échap ferme. Ignoré si un autre contrôle l'a déjà pris (liste « Classement »). */
const echap = (e: KeyboardEvent): void => {
  if (e.key !== 'Escape' || e.defaultPrevented) return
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
      <section
        v-for="d in liens"
        :key="`${d.source}>${d.cible}`"
        class="existante"
        data-test="dependance-posee"
      >
        <h3>{{ t('adherences.dependance_posee_titre') }}</h3>
        <p>
          <IdLink :id="d.sourceInitiative" /> {{ t('adherences.depend_de') }} <IdLink :id="d.cibleInitiative" />
          <span
            class="type"
            :class="d.criticite === 'bloquante' ? 'plein' : 'contour'"
          >{{ t(`adherences.type.${d.criticite}`) }}</span>
        </p>
        <p
          v-if="d.conflitPriorite"
          class="a-traiter"
          data-test="explication-conflit"
        >
          <b>{{ t('adherences.conflit_titre') }}</b> {{ t('adherences.conflit_texte', { a: d.sourceInitiative, b: d.cibleInitiative, pa: priorite(d.sourceInitiative), pb: priorite(d.cibleInitiative) }) }}
          <small>{{ t('adherences.conflit_action') }}</small>
        </p>
        <p
          v-if="d.nonTenue"
          class="a-traiter"
          data-test="explication-non-tenue"
        >
          <b>{{ t('adherences.non_tenue_titre') }}</b> {{ t('adherences.non_tenue_texte', { a: d.sourceInitiative, b: d.cibleInitiative }) }}
          <small>{{ t('adherences.non_tenue_action') }}</small>
        </p>
        <div
          v-if="peutQualifier"
          class="boutons"
        >
          <button
            type="button"
            :disabled="occupe"
            @click="rendre(d, d.criticite === 'bloquante' ? 'souhaitable' : 'bloquante')"
          >
            {{ t(d.criticite === 'bloquante' ? 'adherences.rendre_non_bloquante' : 'adherences.rendre_bloquante') }}
          </button>
          <button
            type="button"
            class="danger"
            :disabled="occupe"
            @click="supprimer(d)"
          >
            {{ t('adherences.supprimer_dependance') }}
          </button>
        </div>
      </section>
      <form
        v-if="peutQualifier && !aDependance"
        class="poser"
        data-test="poser"
        @submit.prevent="poser"
      >
        <h3>{{ t('adherences.poser_titre') }}</h3>
        <fieldset class="seg">
          <legend>{{ t('adherences.poser_sens') }}</legend>
          <label><input
            v-model="sens"
            type="radio"
            value="a_depend_de_b"
          > {{ a }} {{ t('adherences.depend_de') }} {{ b }}</label>
          <label><input
            v-model="sens"
            type="radio"
            value="b_depend_de_a"
          > {{ b }} {{ t('adherences.depend_de') }} {{ a }}</label>
        </fieldset>
        <fieldset class="seg">
          <legend>{{ t('adherences.poser_type') }}</legend>
          <label><input
            v-model="criticite"
            type="radio"
            value="bloquante"
          > {{ t('adherences.type.bloquante') }}</label>
          <label><input
            v-model="criticite"
            type="radio"
            value="souhaitable"
          > {{ t('adherences.type.souhaitable') }}</label>
        </fieldset>
        <label class="motif">{{ t('adherences.poser_motif') }}
          <input
            v-model="motif"
            type="text"
            maxlength="500"
          ></label>
        <div class="actions">
          <span class="espace" />
          <button
            type="submit"
            class="principale"
            :disabled="occupe"
          >
            {{ t('adherences.poser_valider') }}
          </button>
        </div>
      </form>
      <div
        v-if="peutQualifier && adherence && adherence.etat !== 'qualifiee'"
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
          {{ t('adherences.action_ignorer_signal') }}
        </button>
      </div>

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
.proposition { background: color-mix(in srgb, var(--statut-nuance) 9%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-nuance) 30%, var(--surface)); border-radius: var(--rayon); padding: 0.6rem 0.9rem; margin-top: 0.8rem; }
.proposition h3 { margin-top: 0; color: color-mix(in srgb, var(--statut-nuance) 75%, var(--texte)); }
.proposition p { margin: 0.25rem 0 0.5rem; font-size: 0.88rem; }
.proposition .sens { display: block; margin-top: 0.15rem; color: var(--texte-secondaire); font-size: 0.78rem; }
.proposition .sens :deep(.id-link) { font-size: inherit; padding: 0; background: none; }
.boutons { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.lien { position: absolute; right: 0.7rem; top: 0.5rem; background: none; border: 0; cursor: pointer; font-size: 1.3rem; line-height: 1; color: var(--texte-secondaire); }
.existante { margin-top: 0.6rem; }
.existante .a-traiter { display: block; padding: 0.4rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); }
.existante .a-traiter small { display: block; color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.existante p { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; margin: 0.2rem 0 0.5rem; font-size: 0.9rem; }
.existante .boutons button, .poser .actions button { padding: 0.4rem 0.6rem; font: inherit; font-size: 0.85rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.existante .boutons button.danger { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); border-color: color-mix(in srgb, var(--statut-ecart) 45%, var(--surface)); }
.type { padding: 0.05rem 0.5rem; border-radius: 999px; font-size: 0.78rem; font-weight: 700; border: 2px solid var(--couleur-accent); }
.type.plein { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.type.contour { color: var(--couleur-accent); background: transparent; }
.poser { margin-top: 0.4rem; }
.seg { border: 0; padding: 0; margin: 0.3rem 0; display: flex; flex-wrap: wrap; gap: 0.3rem 1rem; font-size: 0.88rem; }
.seg legend { font-size: 0.8rem; color: var(--texte-secondaire); padding: 0; margin-bottom: 0.2rem; }
.motif { display: grid; gap: 0.2rem; font-size: 0.8rem; color: var(--texte-secondaire); margin-top: 0.3rem; }
.motif input { padding: 0.4rem 0.6rem; font: inherit; font-size: 0.88rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.poser .actions { margin-top: 0.5rem; padding-top: 0; border-top: 0; }
.poser .actions button.principale { background: var(--couleur-accent); color: var(--couleur-sur-accent); border-color: var(--couleur-accent); }
.erreur { color: var(--texte-ecart); }
</style>
