<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import Carte from '~/components/socle/Carte.vue'
import IdLink from '~/components/socle/IdLink.vue'

/**
 * Issues et actions proposées par l'assistant à partir de la transcription : un brouillon. L'architecte retient ou écarte ;
 * le décideur applique les issues retenues (la décision de l'ADR garde son rôle). Les textes cités viennent d'une donnée non
 * fiable : affichés par interpolation seulement, jamais en HTML.
 */
type Issue = 'accepte' | 'refuse' | 'reporte' | 'complement_demande'
type Statut = 'propose' | 'retenue' | 'ecartee' | 'appliquee'
type Citation = { segment: number; extrait: string }
type PropIssue = { adr: string; issue: Issue; citation: Citation; motif: string; statut: Statut; issueRetenue: Issue | null; taches: { libelle: string; responsable: string; echeance: string }[]; commentaire: string }
type PropAction = { libelle: string; responsable: string; echeance: string | null; citation: Citation; statut: Statut }
type Vue = { propositions: { modele: string; versionPrompt: string; issues: PropIssue[]; actions: PropAction[] }; obsolete: boolean }

const props = defineProps<{ revue: string; statut: string }>()
const emit = defineEmits<{ change: [] }>()
const ISSUES: readonly Issue[] = ['accepte', 'refuse', 'reporte', 'complement_demande']
const { t, te } = useI18n()
const { aRole } = useSession()
const api = useApi()

const vue = ref<Vue | null>(null)
const occupe = ref(false)
const erreur = ref('')
const info = ref('')
const degrade = ref(false)
const brouillonIssue = reactive<Record<string, { issue: Issue; commentaire: string; libelle: string; responsable: string; echeance: string }>>({})
const brouillonAction = reactive<Record<number, { libelle: string; responsable: string; echeance: string }>>({})

const estArchitecte = computed(() => aRole('architecte'))
const peutVoir = computed(() => aRole('architecte', 'decideur'))
const peutAppliquer = computed(() => aRole('decideur') && props.statut === 'ordre_du_jour_valide' && !(vue.value?.obsolete ?? true) && (vue.value?.propositions.issues.some((i) => i.statut === 'retenue') ?? false))
const modifiable = computed(() => estArchitecte.value && !(vue.value?.obsolete ?? true))
const reporte = (i: Issue): boolean => i === 'reporte' || i === 'complement_demande'

const message = (e: unknown): string => {
  const err = lireErreurApi(e)
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  return te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
}
const preparer = (v: Vue | null): void => {
  for (const i of v?.propositions.issues ?? []) {
    brouillonIssue[i.adr] ??= { issue: i.issueRetenue ?? i.issue, commentaire: i.commentaire, libelle: i.taches[0]?.libelle ?? '', responsable: i.taches[0]?.responsable ?? '', echeance: i.taches[0]?.echeance ?? '' }
  }
  for (const [n, a] of (v?.propositions.actions ?? []).entries()) brouillonAction[n] ??= { libelle: a.libelle, responsable: a.responsable, echeance: a.echeance ?? '' }
}
const charger = async (): Promise<void> => {
  if (!peutVoir.value) return
  try {
    vue.value = (await api.lire<{ vue: Vue | null }>(`instances/${props.revue}/propositions`)).vue
    preparer(vue.value)
  } catch {
    erreur.value = t('transcription.erreur_chargement')
  }
}
onMounted(() => { void charger() })

const executer = async (fait: () => Promise<string>): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    info.value = await fait()
    await charger()
    emit('change')
  } catch (e) {
    erreur.value = message(e)
  } finally {
    occupe.value = false
  }
}
const proposer = (): Promise<void> => executer(async () => {
  degrade.value = false
  const r = await api.ecrire<{ degrade: boolean }>('commandes/proposerIssuesDepuisTranscription', 'POST', { revue: props.revue })
  degrade.value = r.degrade
  return ''
})
const decider = (p: PropIssue, decision: 'retenir' | 'ecarter'): Promise<void> => executer(async () => {
  const b = brouillonIssue[p.adr]
  const issue = b?.issue ?? p.issue
  const corps = decision === 'ecarter'
    ? { adr: p.adr, decision }
    : {
        adr: p.adr, decision, issue, commentaire: b?.commentaire ?? '',
        ...(reporte(issue) ? { taches: [{ libelle: b?.libelle ?? '', responsable: b?.responsable ?? '', echeance: b?.echeance ?? '' }] } : {}),
      }
  await api.ecrire('commandes/validerPropositionsRevue', 'POST', { revue: props.revue, issues: [corps], actions: [] })
  return t('transcription.propositions.retenue_ok')
})
const deciderAction = (n: number, decision: 'retenir' | 'ecarter'): Promise<void> => executer(async () => {
  const b = brouillonAction[n]
  const corps = decision === 'ecarter' ? { index: n, decision } : { index: n, decision, libelle: b?.libelle, responsable: b?.responsable, ...(b?.echeance ? { echeance: b.echeance } : {}) }
  const r = await api.ecrire<{ actionsAjoutees: number }>('commandes/validerPropositionsRevue', 'POST', { revue: props.revue, issues: [], actions: [corps] })
  return decision === 'retenir' ? t('transcription.propositions.actions_ajoutees', { n: r.actionsAjoutees }, r.actionsAjoutees) : t('transcription.propositions.retenue_ok')
})
const appliquer = (): Promise<void> => executer(async () => {
  const r = await api.ecrire<{ appliquees: string[]; refusees: { adr: string }[] }>('commandes/appliquerIssuesRetenues', 'POST', { revue: props.revue })
  const refus = r.refusees.map((x) => t('transcription.propositions.refusee', { adr: x.adr })).join(' ')
  return [t('transcription.propositions.appliquees', { n: r.appliquees.length }, r.appliquees.length), refus].filter((x) => x !== '').join(' ')
})
const commenter = (p: PropIssue): Promise<void> => executer(async () => {
  const r = await api.ecrire<{ ignores: unknown[] }>('commandes/importerCommentaires', 'POST', { revue: props.revue, commentaires: [{ objet: p.adr, segments: [p.citation.segment] }] })
  return r.ignores.length > 0 ? t('transcription.propositions.commentaire_doublon') : t('transcription.propositions.commentaire_ok')
})
</script>

<template>
  <Carte
    v-if="peutVoir"
    :titre="t('transcription.propositions.titre')"
  >
    <p class="aide">
      {{ t('transcription.propositions.aide') }}
    </p>
    <button
      v-if="estArchitecte && statut !== 'planifiee'"
      type="button"
      :disabled="occupe"
      @click="proposer"
    >
      {{ occupe ? t('transcription.propositions.en_cours') : t('transcription.propositions.proposer') }}
    </button>
    <p
      v-if="degrade"
      role="status"
      class="info"
    >
      {{ t('transcription.propositions.degrade') }}
    </p>
    <p
      v-if="vue?.obsolete"
      role="alert"
      class="erreur"
    >
      {{ t('transcription.propositions.obsolete') }}
    </p>

    <div
      v-if="!vue && !degrade"
      class="vide"
    >
      <strong>{{ t('transcription.propositions.vide') }}</strong>
      <p class="aide">
        {{ t('transcription.propositions.vide_texte') }}
      </p>
    </div>

    <template v-if="vue">
      <p class="aide">
        {{ t('transcription.propositions.generees', { modele: vue.propositions.modele, version: vue.propositions.versionPrompt }) }}
      </p>
      <h3>{{ t('transcription.propositions.issues') }}</h3>
      <p
        v-if="vue.propositions.issues.length === 0"
        class="aide"
      >
        {{ t('transcription.propositions.aucune_issue') }}
      </p>
      <table
        v-else
        class="tableau"
      >
        <thead>
          <tr>
            <th>{{ t('transcription.propositions.col_adr') }}</th>
            <th>{{ t('transcription.propositions.col_issue') }}</th>
            <th>{{ t('transcription.propositions.col_passage') }}</th>
            <th>{{ t('transcription.propositions.col_statut') }}</th>
            <th v-if="modifiable">
              {{ t('transcription.propositions.col_gestes') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="p in vue.propositions.issues"
            :key="p.adr"
          >
            <td><IdLink :id="p.adr" /></td>
            <td>
              <strong>{{ t(`code.lien_issue.${p.issueRetenue ?? p.issue}`) }}</strong>
              <p class="motif">
                {{ p.motif }}
              </p>
            </td>
            <td class="passage">
              {{ t('transcription.propositions.passage', { n: p.citation.segment, extrait: p.citation.extrait }) }}
            </td>
            <td>{{ t(`transcription.propositions.statut.${p.statut}`) }}</td>
            <td
              v-if="modifiable"
              class="gestes"
            >
              <template v-if="p.statut !== 'appliquee' && brouillonIssue[p.adr]">
                <label>
                  {{ t('transcription.propositions.issue_retenue') }}
                  <select v-model="brouillonIssue[p.adr]!.issue">
                    <option
                      v-for="i in ISSUES"
                      :key="i"
                      :value="i"
                    >{{ t(`code.lien_issue.${i}`) }}</option>
                  </select>
                </label>
                <label>
                  {{ t('transcription.propositions.commentaire') }}
                  <input
                    v-model="brouillonIssue[p.adr]!.commentaire"
                    type="text"
                    maxlength="1000"
                  >
                </label>
                <template v-if="reporte(brouillonIssue[p.adr]!.issue)">
                  <label>
                    {{ t('transcription.propositions.tache_libelle') }}
                    <input
                      v-model="brouillonIssue[p.adr]!.libelle"
                      type="text"
                    >
                  </label>
                  <label>
                    {{ t('transcription.propositions.tache_responsable') }}
                    <input
                      v-model="brouillonIssue[p.adr]!.responsable"
                      type="text"
                    >
                  </label>
                  <label>
                    {{ t('transcription.propositions.tache_echeance') }}
                    <input
                      v-model="brouillonIssue[p.adr]!.echeance"
                      type="date"
                    >
                  </label>
                </template>
                <span class="boutons">
                  <button
                    type="button"
                    :disabled="occupe"
                    @click="decider(p, 'retenir')"
                  >{{ t('transcription.propositions.retenir') }}</button>
                  <button
                    type="button"
                    class="discret"
                    :disabled="occupe"
                    @click="decider(p, 'ecarter')"
                  >{{ t('transcription.propositions.ecarter') }}</button>
                </span>
              </template>
              <button
                type="button"
                class="discret"
                :disabled="occupe"
                @click="commenter(p)"
              >
                {{ t('transcription.propositions.commenter') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <h3>{{ t('transcription.propositions.actions') }}</h3>
      <p
        v-if="vue.propositions.actions.length === 0"
        class="aide"
      >
        {{ t('transcription.propositions.aucune_action') }}
      </p>
      <table
        v-else
        class="tableau"
      >
        <thead>
          <tr>
            <th>{{ t('transcription.propositions.col_libelle') }}</th>
            <th>{{ t('transcription.propositions.col_responsable') }}</th>
            <th>{{ t('transcription.propositions.col_echeance') }}</th>
            <th>{{ t('transcription.propositions.col_statut') }}</th>
            <th v-if="modifiable">
              {{ t('transcription.propositions.col_gestes') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(a, n) in vue.propositions.actions"
            :key="n"
          >
            <td>
              <input
                v-if="modifiable && a.statut !== 'appliquee' && brouillonAction[n]"
                v-model="brouillonAction[n]!.libelle"
                type="text"
                :aria-label="t('transcription.propositions.col_libelle')"
              >
              <template v-else>
                {{ a.libelle }}
              </template>
              <p class="motif">
                {{ t('transcription.propositions.passage', { n: a.citation.segment, extrait: a.citation.extrait }) }}
              </p>
            </td>
            <td>
              <input
                v-if="modifiable && a.statut !== 'appliquee' && brouillonAction[n]"
                v-model="brouillonAction[n]!.responsable"
                type="text"
                :aria-label="t('transcription.propositions.col_responsable')"
              >
              <template v-else>
                {{ a.responsable }}
              </template>
            </td>
            <td>
              <input
                v-if="modifiable && a.statut !== 'appliquee' && brouillonAction[n]"
                v-model="brouillonAction[n]!.echeance"
                type="date"
                :aria-label="t('transcription.propositions.col_echeance')"
              >
              <template v-else>
                {{ a.echeance ?? '' }}
              </template>
            </td>
            <td>{{ t(`transcription.propositions.statut.${a.statut}`) }}</td>
            <td
              v-if="modifiable"
              class="gestes"
            >
              <span
                v-if="a.statut !== 'appliquee'"
                class="boutons"
              >
                <button
                  type="button"
                  :disabled="occupe"
                  @click="deciderAction(n, 'retenir')"
                >{{ t('transcription.propositions.retenir') }}</button>
                <button
                  type="button"
                  class="discret"
                  :disabled="occupe"
                  @click="deciderAction(n, 'ecarter')"
                >{{ t('transcription.propositions.ecarter') }}</button>
              </span>
            </td>
          </tr>
        </tbody>
      </table>

      <div
        v-if="peutAppliquer"
        class="appliquer"
      >
        <p class="aide">
          {{ t('transcription.propositions.appliquer_aide') }}
        </p>
        <button
          type="button"
          :disabled="occupe"
          @click="appliquer"
        >
          {{ t('transcription.propositions.appliquer') }}
        </button>
      </div>
    </template>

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
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
h3 { margin: 1rem 0 0.4rem; font-size: 0.95rem; }
.tableau { width: 100%; border-collapse: collapse; }
.tableau th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); padding: 0.35rem 0.5rem; }
.tableau td { padding: 0.55rem 0.5rem; border-top: 1px solid var(--bordure); vertical-align: top; overflow-wrap: anywhere; }
.motif { margin: 0.25rem 0 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.passage { font-style: italic; }
.gestes { display: grid; gap: 0.4rem; min-width: 14rem; }
.gestes label { display: grid; gap: 0.15rem; font-size: 0.8125rem; }
.boutons { display: flex; gap: 0.5rem; }
.appliquer { margin-top: 1rem; }
.erreur { margin: 0.75rem 0 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.info { margin: 0.75rem 0 0; }
input, select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); max-width: 100%; }
button { font: inherit; padding: 0.4rem 1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.discret { background: var(--surface); color: var(--couleur-accent); padding: 0.2rem 0.7rem; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
