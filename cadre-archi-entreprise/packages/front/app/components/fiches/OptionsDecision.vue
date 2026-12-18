<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRevues } from '~/api/revues'
import type { DecisionRevueApi, EntreeOptionApi, LotRevueApi, OptionRevueApi, PerimetreSaisieApi } from '~/api/revues.types'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { PieceJointeApi } from '~/utils/fiches/types'
import ConfirmerRetraitOption from '~/components/decision/ConfirmerRetraitOption.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { codeLot, codesLots, entreesDesOptions, eurosDepuisK, listeDe } from '~/utils/revues-engagement'

/**
 * Options présentées et document unique de la décision (UX-E21, LLD § 8.1 et 8.2, branché en R6). Les options, leur demande chiffrée, leur état (recommandée, retenue, écartée), le
 * format du document et les gestes (`modifierOptions`, `definirDocument`) viennent de `lireDecisionRevue` ; le front envoie la liste entière à `definirOptionsDecision` et le
 * document à `definirDocumentDecision`, le serveur revalide tout.
 */
const props = defineProps<{ vue: DecisionRevueApi; lots: readonly LotRevueApi[]; pieces: readonly PieceJointeApi[] }>()
const emit = defineEmits<{ change: [] }>()
const { t, locale } = useI18n()
const api = useApiRevues()
const { formaterMontantK } = useFormatBudget()
const { erreur, executer, envoi } = useEnvoi()

const peutOptions = computed(() => props.vue.gestes.modifierOptions.permis)
const peutDocument = computed(() => props.vue.gestes.definirDocument.permis)
const rendue = computed(() => props.vue.decision.statut === 'acceptee' || props.vue.decision.statut === 'rejetee')

const detail = (o: OptionRevueApi): string => {
  const e = o.demande.ecart
  const montant = e.montant === null ? '' : formaterMontantK(e.montant)
  const duree = e.dureeTrimestres === null ? '' : t('revue.budget.trimestres', { n: e.dureeTrimestres }, e.dureeTrimestres)
  const chiffres = montant !== '' && duree !== '' ? t('revue.decision.chiffres', { montant, duree }) : montant || duree
  const reste = o.horsDemande.length === 0 ? '' : t('revue.decision.repasse', { lots: listeDe(codesLots(o.horsDemande), locale.value) }, o.horsDemande.length)
  return [chiffres, reste].filter((x) => x !== '').join(', ')
}
const numero = (o: OptionRevueApi): string => o.id.slice(1)
/** Titre sans le préfixe « Option 1 : » que certaines propositions portent déjà (évite « Option 2 · Option 1 : … »). */
const titreNet = (o: OptionRevueApi): string => o.titre.replace(/^\s*option\s*\d+\s*[:·\-–]\s*/i, '')

const sauvegarder = (options: readonly EntreeOptionApi[]): Promise<boolean> => executer(async () => {
  await api.definirOptionsDecision({ decision: props.vue.decision.id, options })
  emit('change')
})
/** Liste actuelle, renvoyée telle quelle (identifiants gardés) ; `O1`, la demande du projet, n'a pas de demande propre. */
const liste = (): EntreeOptionApi[] => entreesDesOptions(props.vue.options)
/** ✕ : retire le scénario (jamais « Demande du projet », `O1`) ; sur une porte on peut les retirer tous (porte sans scénario = Go ou No-go). Annulable. */
const retiree = ref<{ titre: string; avant: EntreeOptionApi[] } | null>(null)
const aConfirmer = ref<OptionRevueApi | null>(null)
const confirmerRetrait = async (): Promise<void> => {
  const o = aConfirmer.value
  aConfirmer.value = null
  if (o !== null) await retirer(o)
}
const retirer = async (o: OptionRevueApi): Promise<void> => {
  const avant = liste()
  if (await sauvegarder(avant.filter((x) => x.id !== o.id))) retiree.value = { titre: titreNet(o), avant }
}
const annulerRetrait = async (): Promise<void> => {
  const r = retiree.value
  if (r !== null && await sauvegarder(r.avant)) retiree.value = null
}
const recommander = (o: OptionRevueApi): Promise<boolean> => sauvegarder(liste().map((x) => ({ ...x, recommandee: x.id === o.id })))

// --- Nouvelle option ---
const ajout = ref(false)
const titre = ref('')
const resume = ref('')
const montantK = ref('')
const duree = ref('')
const choisis = ref<string[]>([])
const editee = ref<string | null>(null)
const modifier = (o: OptionRevueApi): void => {
  editee.value = o.id
  titre.value = o.titre
  resume.value = o.resume ?? ''
  montantK.value = o.demande.ecart.montant === null ? '' : String(o.demande.ecart.montant / 1000)
  duree.value = o.demande.ecart.dureeTrimestres === null ? '' : String(o.demande.ecart.dureeTrimestres)
  choisis.value = o.demande.perimetre.portee === 'lots' ? o.demande.perimetre.lots.map((l) => l.id) : []
  ajout.value = true
}
const fermer = (): void => { ajout.value = false; editee.value = null; titre.value = ''; resume.value = ''; montantK.value = ''; duree.value = ''; choisis.value = [] }
const erreurDuree = ref('')
watch(duree, () => { erreurDuree.value = '' })
const ajouter = async (): Promise<void> => {
  if (titre.value.trim() === '') return
  const n = Number(duree.value)
  // Porte B : une option porte toujours sa durée ; on le dit à côté du champ, sans aller-retour au serveur.
  if (editee.value !== 'O1' && props.vue.revue.type === 'b' && !(Number.isInteger(n) && n > 0)) { erreurDuree.value = t('revue.decision.duree_requise'); return }
  const demande = {
    perimetre: (choisis.value.length === 0 ? { portee: 'initiative' } : { portee: 'lots', lots: choisis.value }) as PerimetreSaisieApi,
    ecart: { montant: eurosDepuisK(montantK.value), dureeTrimestres: Number.isInteger(n) && n > 0 ? n : null },
  }
  const base = { titre: titre.value.trim(), ...(resume.value.trim() === '' ? {} : { resume: resume.value.trim() }) }
  const ok = editee.value === null
    ? await sauvegarder([...liste(), { ...base, demande }])
    : await sauvegarder(liste().map((x) => (x.id === editee.value ? { ...x, titre: base.titre, resume: base.resume, ...(x.id === 'O1' ? {} : { demande }) } : x)))
  if (ok) fermer()
}

// --- Document ---
const doc = computed(() => props.vue.document)
const nomDoc = computed(() => (doc.value === null ? '' : doc.value.nature === 'lien' ? doc.value.libelle : (doc.value.chemin.split('/').at(-1) ?? doc.value.chemin)))
const hrefDoc = computed(() => (doc.value === null ? '' : doc.value.nature === 'lien' ? doc.value.url : doc.value.chemin))
const formulaire = ref<'' | 'lien' | 'fichier'>('')
const url = ref('')
const libelle = ref('')
const piece = ref('')
const poserDocument = async (): Promise<void> => {
  const document = formulaire.value === 'lien' ? { nature: 'lien' as const, url: url.value.trim(), libelle: libelle.value.trim() } : { nature: 'fichier' as const, chemin: piece.value }
  const ok = await executer(async () => { await api.definirDocumentDecision({ decision: props.vue.decision.id, document }); emit('change') })
  if (ok) { formulaire.value = ''; url.value = ''; libelle.value = ''; piece.value = '' }
}
const retirerDocument = (): Promise<boolean> => executer(async () => { await api.definirDocumentDecision({ decision: props.vue.decision.id, document: null }); emit('change') })
</script>

<template>
  <section
    class="bloc"
    data-testid="options-decision"
  >
    <h2>
      {{ t('revue.decision.options_titre') }}
      <span class="aide">· {{ t('revue.decision.options_aide') }}</span>
    </h2>
    <p
      v-if="vue.options.length === 0"
      class="detail"
    >
      {{ t('revue.decision.aucune_option') }}
    </p>
    <ul
      v-else
      class="options"
    >
      <li
        v-for="o in vue.options"
        :key="o.id"
        class="option"
        :class="{ 'option--reco': o.recommandee && !rendue, 'option--retenue': o.etat === 'retenue', 'option--ecartee': o.etat === 'ecartee' }"
        :data-testid="`option-${o.id}`"
      >
        <span
          v-if="peutOptions"
          class="actions-option"
        >
          <button
            v-if="peutOptions"
            type="button"
            class="petit stylo"
            :aria-label="t('revue.decision.modifier_option')"
            :title="t('revue.decision.modifier_option')"
            @click="modifier(o)"
          >
            <span
              aria-hidden="true"
              class="crayon"
            />
          </button>
          <button
            v-if="peutOptions && o.id !== 'O1'"
            type="button"
            class="petit croix"
            :disabled="envoi"
            :aria-label="t('revue.decision.retirer_option', { option: titreNet(o) })"
            :title="t('revue.decision.retirer_option', { option: titreNet(o) })"
            :data-testid="`retirer-${o.id}`"
            @click="aConfirmer = o"
          >
            {{ t('geste_decision.symbole.croix') }}
          </button>
        </span>
        <strong>{{ t('revue.decision.option', { n: numero(o), titre: titreNet(o) }) }}</strong>
        <span
          v-if="o.etat === 'proposee' && o.recommandee"
          class="pastille-verte"
        >{{ t('revue.decision.recommandee') }}</span>
        <span
          v-if="o.etat === 'retenue'"
          class="pastille-verte"
        >{{ t('revue.decision.retenue') }}</span>
        <span
          v-if="o.etat === 'ecartee'"
          class="pastille-grise"
        >{{ t('revue.decision.ecartee') }}</span>
        <br>
        <span class="detail">{{ detail(o) }}<template v-if="o.resume && detail(o)"> · </template>{{ o.resume }}</span>
        <br>
        <button
          v-if="peutOptions && !o.recommandee && o.etat === 'proposee'"
          type="button"
          class="petit"
          :disabled="envoi"
          @click="recommander(o)"
        >
          {{ t('revue.decision.recommander') }}
        </button>
      </li>
    </ul>
    <ConfirmerRetraitOption
      v-if="aConfirmer"
      :option="titreNet(aConfirmer)"
      @confirme="confirmerRetrait"
      @annule="aConfirmer = null"
    />
    <p
      v-if="retiree"
      class="detail"
      role="status"
      data-testid="option-retiree"
    >
      {{ t('revue.decision.option_retiree', { option: retiree.titre }) }}
      <button
        type="button"
        class="petit"
        @click="annulerRetrait"
      >
        {{ t('action.annuler') }}
      </button>
    </p>
    <template v-if="peutOptions">
      <p class="ajout">
        <button
          v-if="!ajout"
          type="button"
          @click="fermer(); ajout = true"
        >
          {{ t('revue.decision.ajouter_option') }}
        </button>
        <span
          v-if="!ajout"
          class="detail"
        >{{ t('revue.decision.ajouter_aide') }}</span>
      </p>
      <form
        v-if="ajout"
        class="formulaire"
        @submit.prevent="ajouter"
      >
        <label>{{ t('revue.decision.nom_option') }}
          <input
            v-model="titre"
            type="text"
            maxlength="120"
          >
        </label>
        <label>{{ t('revue.decision.resume_option') }}
          <textarea
            v-model="resume"
            rows="3"
            maxlength="1000"
          />
        </label>
        <p
          v-if="editee === 'O1'"
          class="detail"
          data-testid="demande-du-projet"
        >
          {{ t('revue.decision.option_demande_projet') }}
        </p>
        <label v-if="editee !== 'O1'">{{ t('revue.budget.montant') }}
          <input
            v-model="montantK"
            type="text"
            inputmode="numeric"
            class="court"
          >
        </label>
        <label v-if="editee !== 'O1'">{{ t('revue.decision.duree_trimestres') }}
          <input
            v-model="duree"
            type="text"
            inputmode="numeric"
            class="court"
            :aria-invalid="erreurDuree !== ''"
          >
          <span
            v-if="erreurDuree !== ''"
            class="erreur-champ"
            role="alert"
            data-testid="erreur-duree"
          >{{ erreurDuree }}</span>
        </label>
        <fieldset v-if="lots.length > 0 && editee !== 'O1'">
          <legend>{{ t('revue.budget.perimetre') }}</legend>
          <label
            v-for="l in lots"
            :key="l.id"
            class="ligne"
          >
            <input
              v-model="choisis"
              type="checkbox"
              :value="l.id"
            > {{ codeLot(l.id) }} · {{ l.titre }}
          </label>
          <span class="detail">{{ t('revue.decision.perimetre_aide') }}</span>
        </fieldset>
        <span class="actions">
          <button
            type="submit"
            class="principal"
            :disabled="envoi || titre.trim() === ''"
          >{{ t('revue.decision.valider_option') }}</button>
          <button
            type="button"
            @click="fermer"
          >{{ t('action.annuler') }}</button>
        </span>
      </form>
    </template>

    <p class="document">
      <span class="detail">{{ t('revue.decision.document') }}</span>
      <template v-if="doc">
        <a
          :href="hrefDoc"
          class="doc-lien"
          rel="noopener noreferrer"
        ><span class="pastille-bleue">{{ doc.format }}</span> {{ nomDoc }}</a>
        <span class="detail">{{ t('revue.decision.document_aide') }}</span>
      </template>
      <span
        v-else
        class="detail"
      >{{ t('revue.decision.aucun_document') }} · {{ t('revue.decision.document_aide') }}</span>
      <template v-if="peutDocument">
        <button
          type="button"
          class="petit"
          @click="formulaire = 'lien'"
        >
          {{ doc ? t('revue.decision.remplacer') : t('revue.decision.poser_lien') }}
        </button>
        <button
          v-if="pieces.length > 0"
          type="button"
          class="petit"
          @click="formulaire = 'fichier'"
        >
          {{ t('revue.decision.poser_piece') }}
        </button>
        <button
          v-if="doc"
          type="button"
          class="petit"
          :disabled="envoi"
          @click="retirerDocument"
        >
          {{ t('revue.decision.retirer_document') }}
        </button>
      </template>
    </p>
    <form
      v-if="formulaire !== ''"
      class="formulaire"
      @submit.prevent="poserDocument"
    >
      <template v-if="formulaire === 'lien'">
        <label>{{ t('revue.decision.document_url') }}
          <input
            v-model="url"
            type="url"
            :placeholder="t('revue.decision.document_url_ph')"
          >
        </label>
        <label>{{ t('revue.decision.document_libelle') }}
          <input
            v-model="libelle"
            type="text"
            maxlength="200"
          >
        </label>
      </template>
      <label v-else>{{ t('revue.decision.document_piece') }}
        <select v-model="piece">
          <option
            value=""
            disabled
          >{{ t('revue.decision.document_piece_choisir') }}</option>
          <option
            v-for="p in pieces"
            :key="p.chemin"
            :value="p.chemin"
          >{{ p.nom }}</option>
        </select>
      </label>
      <span class="actions">
        <button
          type="submit"
          class="principal"
          :disabled="envoi || (formulaire === 'lien' ? url.trim() === '' || libelle.trim() === '' : piece === '')"
        >{{ t('revue.decision.valider_option') }}</button>
        <button
          type="button"
          @click="formulaire = ''"
        >{{ t('action.annuler') }}</button>
      </span>
    </form>
    <MessageErreur :message="erreur" />
  </section>
</template>

<style scoped>
.bloc { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.bloc p { margin: 0; }
h2 { margin: 0 0 0.5rem; font-size: 1rem; }
.detail, .aide { color: var(--texte-secondaire); font-size: 0.875rem; font-weight: 400; }
.erreur-champ { display: block; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.85em; }
.options { list-style: none; margin: 0 0 0.6rem; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: 0.6rem; }
.option { min-width: 0; overflow-wrap: anywhere; padding: 0.6rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.option--reco { background: color-mix(in srgb, var(--statut-conforme) 9%, var(--surface)); }
.option--retenue { border-color: var(--couleur-accent); }
.actions-option { float: right; display: flex; gap: 0.35rem; margin-left: 0.5rem; }
.crayon::before { content: "\270E"; }
.detail { white-space: pre-line; }
.formulaire textarea { font: inherit; width: 100%; box-sizing: border-box; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); resize: vertical; }
.formulaire input[type='text'] { width: 100%; box-sizing: border-box; }
.formulaire input.court { width: 8rem; }
.formulaire fieldset { margin: 0; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); display: grid; gap: 0.25rem; }
@media (max-width: 56.25rem) { .formulaire fieldset { grid-template-columns: minmax(0, 1fr); } }
.formulaire legend { padding: 0 0.3rem; font-size: 0.875rem; color: var(--texte-secondaire); }
.formulaire textarea:focus, .formulaire input:focus { outline: 2px solid var(--couleur-accent); outline-offset: 0; }
.option--ecartee { opacity: 0.7; }
.pastille-bleue, .pastille-verte, .pastille-grise { font-size: 0.75rem; font-weight: 600; padding: 0.05rem 0.5rem; border-radius: 999px; margin-left: 0.4rem; }
.pastille-bleue { background: color-mix(in srgb, var(--couleur-accent) 12%, var(--surface)); color: var(--couleur-accent); }
.pastille-verte { background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); color: var(--statut-conforme); }
.pastille-grise { background: color-mix(in srgb, var(--texte-secondaire) 12%, var(--surface)); color: var(--texte-secondaire); }
.ajout, .document { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
.document { margin-top: 0.5rem !important; }
.doc-lien { text-decoration: none; }
.formulaire { display: grid; gap: 0.5rem; margin-top: 0.5rem; padding: 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
@media (max-width: 56.25rem) { .formulaire { grid-template-columns: minmax(0, 1fr); } }
.formulaire label { display: grid; gap: 0.2rem; font-size: 0.875rem; color: var(--texte-secondaire); }
@media (max-width: 56.25rem) { .formulaire label { grid-template-columns: minmax(0, 1fr); } }
.formulaire .ligne { display: flex; gap: 0.4rem; align-items: center; color: var(--texte); }
.actions { display: flex; gap: 0.5rem; }
button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
button.petit { padding: 0.1rem 0.5rem; font-size: 0.8125rem; }
button.croix { color: var(--texte-secondaire); }
button.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
input[type='text'], input[type='url'], select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input.court { width: 8rem; }
</style>
