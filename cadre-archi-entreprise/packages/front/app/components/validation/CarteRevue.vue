<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DetailValeurDeclaree from '~/components/validation/DetailValeurDeclaree.vue'
import type { DemandeProposeeApi } from '~/api/revues.types'
import VoletBudgetRevue, { type ModificationDemande } from '~/components/validation/VoletBudgetRevue.vue'
import ProposerDecisionRevue from '~/components/validation/ProposerDecisionRevue.vue'
import DossierDecisionPorte from '~/components/validation/DossierDecisionPorte.vue'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import type { AttenduRevueApi, IssueRevueApi, LotRevueApi, MaturiteApi, RevueApi } from '~/api/revues.types'
import { couleurEtatRevue, estTranchee, listeDe, codesLots, lotsDuPerimetre } from '~/utils/revues-engagement'
import { libellePersonne, nomAffiche, type NomsApi } from '~/utils/personnes'
import type { ValeurDeclareeApi } from '~/utils/valeur'

/**
 * Carte d'une revue d'engagement (onglet « Gouvernance », UX-E20 et UX-E21, branchée sur `lireRevues` en R6) : une revue tranchée est repliée sur une ligne (instantané figé), une
 * revue ouverte est dépliée. Séance choisie parmi `seancesPossibles` (jamais saisie), avis préalable nommé, attendus (cochés tout seuls quand Cadre les constate), volet
 * budgétaire, gestes. Aucune règle ici : tout vient du serveur.
 */
const props = defineProps<{
  revue: RevueApi; occupe: boolean; deplie?: boolean; lots: readonly LotRevueApi[]; maturite?: MaturiteApi; complexite?: string | null
  valeurDeclaree?: ValeurDeclareeApi | null; budgetVisible: boolean; noms?: NomsApi
  /** Demande reprise du chiffrage (SIMULÉE, UX-E32-F04), seulement tant que la demande n'est pas enregistrée. */
  proposee?: DemandeProposeeApi | null
}>()
const emit = defineEmits<{
  planifier: [seance: string | null]
  attendu: [code: string, statut: string]
  proposer: [issue: IssueRevueApi | null, montant: number | null, duree: number | null]
  demanderAvis: []
  modifier: [modification: ModificationDemande]
  forcer: [code: string, motif: string]
}>()
const { t, te, locale } = useI18n()
const { date: formaterDate } = useFormat()

const tranchee = computed(() => estTranchee(props.revue))
/** Parcours porte B (PNG du 15 déc.) : date en gros, recueil à gauche, dossier de décision à droite. */
/** Même parcours pour les portes A et B (dossier de décision, avancement, séance, clôture) ; seul le budget validé à la clôture est propre à la porte B. */
const porteB = computed(() => props.revue.type === 'a' || props.revue.type === 'b')
const budgetPorte = computed(() => props.revue.type === 'b')
const dateGrosse = computed(() => (props.revue.seance === null ? t('revue.porte_b.date_non_choisie') : formaterDate(props.revue.seance.date)))
const reouverture = ref(false)
const ouvrirDossier = (): void => emit('proposer', null, null, null)
const editable = computed(() => props.revue.gestes.modifier.permis)
const peutAgir = computed(() => props.revue.gestes.changerSeance.permis)
const instance = (code: string): string => (te(`validation.porte.instance.${code}`) ? t(`validation.porte.instance.${code}`) : code)
const titre = computed(() => (props.revue.type === 'intermediaire' ? t('revue.titre.intermediaire') : props.revue.libelle))
const titreAttendu = (code: string): string => (te(`validation.attendu.${code}`) ? t(`validation.attendu.${code}`) : code)
const lotsTexte = computed(() => lotsDuPerimetre(props.revue.perimetre, locale.value))
const perimetreCourt = computed(() => (props.revue.perimetre.portee === 'initiative' ? t('revue.budget.toute') : listeDe(codesLots(props.revue.perimetre.lots), locale.value)))
const libelleSeance = (s: { typeInstance: string; date: string }): string => t('validation.onglet.seance_option', { instance: instance(s.typeInstance), date: formaterDate(s.date) })
const seanceChoisie = computed(() => props.revue.seance?.id ?? '')
const choisirSeance = (e: Event): void => { const id = (e.target as HTMLSelectElement).value; emit('planifier', id === '' ? null : id) }
const options = computed(() => {
  const l = [...props.revue.seancesPossibles]
  const s = props.revue.seance
  return s !== null && !l.some((x) => x.id === s.id) ? [s, ...l] : l
})
const cocher = (a: AttenduRevueApi, e: Event): void => emit('attendu', a.code, (e.target as HTMLInputElement).checked ? 'fourni' : 'non_demarre')
const attendus = computed(() => props.revue.attendus)
const libelleComplexite = (c: string): string => (te(`validation.complexite.niveau.${c}`) ? t(`validation.complexite.niveau.${c}`) : c)

/** Ce que Cadre dit à côté d'un attendu qu'il constate (indication du serveur). */
const indication = (a: AttenduRevueApi): string => {
  const i = a.indication
  if (i === null) return ''
  if (i.code === 'maturite') return t('revue.indication.maturite', { valeur: t(`validation.confiance.${i.maturite}`) })
  if (i.code === 'avis') return i.avis === null ? '' : t('revue.indication.avis', { avis: t(`validation.avis.${i.avis}`) })
  if (i.code === 'inchange') return t('revue.indication.inchange')
  return i.dureeTrimestres === null ? '' : t('revue.indication.ecart', { duree: t('revue.budget.trimestres', { n: i.dureeTrimestres }, i.dureeTrimestres) })
}

// --- Avis préalable ---
const avis = computed(() => props.revue.avisPrealable)
const etatAvis = computed(() => t(`revue.avis.${avis.value.etat}`))

// --- Forçage d'un attendu (architecte, RG-REV-23) ---
const forcage = ref<string | null>(null)
const motif = ref('')
const forcer = (code: string): void => {
  if (motif.value.trim() === '') return
  emit('forcer', code, motif.value.trim())
  forcage.value = null
  motif.value = ''
}

const motifLibelle = computed(() => (props.revue.motif === null ? '' : t(`revue.motif.${props.revue.motif}`)))
const pastilleEtat = computed(() => (props.revue.type === 'intermediaire' ? motifLibelle.value : t('revue.porte.prochaine')))
const voletEntete = computed(() => (props.maturite === undefined || props.revue.type !== 'b' ? undefined : t('revue.budget.maturite', { valeur: t(`validation.confiance.${props.maturite}`) })))
const issuesVolet = computed(() => props.revue.gestes.issuesProposables.map((i) => i.issue))
const decideur = computed(() => { const d = props.revue.instantane?.decideur; if (d === null || d === undefined) return undefined; const nom = typeof d === 'string' ? nomAffiche(props.noms, d) : libellePersonne(d, props.noms); return nom === '' ? undefined : nom })
const dossierLibelle = computed(() => t(props.revue.type === 'intermediaire' ? 'revue.dossier.intermediaire' : 'validation.onglet.dossier', { porte: props.revue.type.toUpperCase() }))
</script>

<template>
  <details
    v-if="tranchee"
    class="porte porte--repliee"
    :data-testid="`revue-${revue.id}`"
  >
    <summary>
      <strong>{{ titre }}</strong>
      <span
        class="issue"
        :class="`issue--${couleurEtatRevue(revue.etat)}`"
      >{{ revue.trancheeLe ? t('validation.onglet.issue_le', { issue: t(`revue.issue.${revue.issue}`), date: formaterDate(revue.trancheeLe) }) : t(`revue.issue.${revue.issue}`) }}</span>
      <span class="resume">
        {{ instance(revue.instance) }}<template v-if="revue.decision">
          · {{ t('revue.porte.decision') }} <IdLink :id="revue.decision.id" />
        </template><template v-if="lotsTexte">
          · {{ t(revue.perimetre.lots.length === 1 ? 'revue.budget.lot' : 'revue.budget.lots', { liste: lotsTexte }) }}
        </template><template v-if="revue.voletBudget?.demande.ecart.dureeTrimestres != null">
          · {{ t('revue.budget.trimestres', { n: revue.voletBudget.demande.ecart.dureeTrimestres }, revue.voletBudget.demande.ecart.dureeTrimestres) }}
        </template>
      </span>
      <Pill
        :libelle="t('revue.budget.figee')"
        couleur="brouillon"
      />
    </summary>
    <div
      v-if="porteB && revue.decision"
      class="cloture"
      data-testid="porte-b-cloturee"
    >
      <section v-if="budgetPorte">
        <h3>
          <span
            class="coche"
            aria-hidden="true"
          />{{ t('revue.porte_b.budget_valide') }}
        </h3>
        <p class="note">
          {{ t('revue.porte_b.budget_valide_aide') }}
        </p>
      </section>
      <section>
        <h3>{{ t('revue.dossier_decision.titre') }}</h3>
        <p class="avance">
          <NuxtLink
            class="completer"
            :to="`/fiches/${revue.decision.id}`"
          >
            {{ revue.decision.id }}
          </NuxtLink>
          {{ t('revue.porte_b.rendue', { issue: t(`revue.issue.${revue.issue}`) }) }}
        </p>
        <p class="actions-cloture">
          <NuxtLink
            class="completer"
            :to="`/fiches/${revue.decision.id}`"
          >
            {{ t('revue.dossier_decision.aller') }}
          </NuxtLink>
          <BoutonGeste
            :geste="revue.gestes.preparerDossier"
            :libelle="t('revue.dossier_decision.telecharger')"
            :occupe="occupe"
          />
          <button
            type="button"
            class="completer"
            @click="reouverture = !reouverture"
          >
            {{ t('revue.porte_b.rouvrir') }}
          </button>
        </p>
        <p
          v-if="reouverture"
          class="note"
          role="status"
        >
          {{ t('revue.porte_b.rouvrir_aide', { id: revue.decision.id }) }}
        </p>
      </section>
    </div>
    <VoletBudgetRevue
      v-if="revue.instantane?.volet"
      figee
      :volet="revue.instantane.volet"
      :perimetre="revue.perimetre"
      :maturite="revue.instantane.maturite"
      :decideur="decideur"
    />
    <p
      v-else
      class="note"
      data-testid="porte-sans-volet"
    >
      {{ t('revue.porte.sans_volet') }}
    </p>
  </details>

  <section
    v-else
    class="porte porte--ouverte"
    :data-testid="`revue-${revue.id}`"
    :aria-label="titre"
  >
    <header class="tete">
      <h2>{{ titre }}</h2>
      <span
        v-if="pastilleEtat"
        class="pastille pastille--verte"
      >{{ pastilleEtat }}</span>
      <span
        v-if="lotsTexte"
        class="pastille"
      >{{ t('revue.porte.perimetre', { lots: perimetreCourt }) }}</span>
      <span
        v-if="revue.type === 'intermediaire' && revue.seance"
        class="note"
      >{{ libelleSeance(revue.seance) }}</span>
      <div
        v-if="porteB"
        class="date-gros"
        :class="{ 'date-gros--choisie': revue.seance !== null }"
        data-testid="date-porte"
      >
        <span class="note">{{ t('revue.porte_b.seance_du') }}</span>
        <strong>{{ dateGrosse }}</strong>
        <select
          v-if="peutAgir"
          :value="seanceChoisie"
          :disabled="occupe"
          :aria-label="t('validation.onglet.seance')"
          @change="choisirSeance"
        >
          <option value="">
            {{ options.length === 0 ? t('validation.onglet.seance_aucune') : t('validation.onglet.seance_choisir') }}
          </option>
          <option
            v-for="s in options"
            :key="s.id"
            :value="s.id"
          >
            {{ libelleSeance(s) }}
          </option>
        </select>
      </div>
    </header>
    <div
      class="corps"
      :class="{ 'corps--b': porteB }"
    >
      <div class="gauche">
        <DossierDecisionPorte
          v-if="porteB"
          :revue="revue"
          :occupe="occupe"
          @ouvrir="ouvrirDossier"
        />
        <dl
          v-else
          class="faits"
        >
          <dt>{{ t('validation.onglet.seance') }}</dt>
          <dd>
            <select
              v-if="peutAgir"
              :value="seanceChoisie"
              :disabled="occupe"
              :aria-label="t('validation.onglet.seance')"
              @change="choisirSeance"
            >
              <option value="">
                {{ options.length === 0 ? t('validation.onglet.seance_aucune') : t('validation.onglet.seance_choisir') }}
              </option>
              <option
                v-for="s in options"
                :key="s.id"
                :value="s.id"
              >
                {{ libelleSeance(s) }}
              </option>
            </select>
            <template v-else>
              {{ revue.seance ? libelleSeance(revue.seance) : '—' }}
            </template>
            <span
              v-if="peutAgir"
              class="note"
            >{{ t('validation.onglet.seance_aide') }}</span>
            <span
              v-if="revue.regularisation"
              class="note"
            >{{ t('revue.porte.regularisation') }}</span>
          </dd>
          <template v-if="revue.type !== 'intermediaire'">
            <dt>{{ t('validation.onglet.avis_prealable') }}</dt>
            <dd :class="{ manquant: avis.etat === 'a_demander' && avis.position === null && revue.type === 'b' }">
              <template v-if="avis.seance">
                {{ t('revue.porte.avis_da', { date: formaterDate(avis.seance.date) }) }} ·
              </template>
              <strong>{{ etatAvis }}</strong>
              <span
                v-if="avis.position"
                :class="avis.position === 'avant' ? 'avant' : 'manquant'"
              >{{ t(`revue.avis.position.${avis.position}`) }}</span>
              <button
                v-if="avis.etat === 'a_demander' && revue.gestes.demanderAvis.permis"
                type="button"
                class="petit"
                :disabled="occupe"
                @click="emit('demanderAvis')"
              >
                {{ t('validation.avis.demander') }}
              </button>
              <span
                v-else-if="avis.etat === 'a_demander' && revue.gestes.demanderAvis.raison"
                class="note"
              >{{ t(`notation.geste.raison.${revue.gestes.demanderAvis.raison}`) }}</span>
              <span
                v-if="!avis.seance && avis.etat !== 'a_demander'"
                class="note"
              >{{ t('validation.onglet.seance_aucune_min') }}</span>
            </dd>
          </template>
          <template v-if="revue.type === 'b'">
            <dt>{{ t('validation.onglet.complexite') }}</dt>
            <dd>
              <template v-if="complexite">
                {{ libelleComplexite(complexite) }}
              </template>
              <template v-else>
                {{ t('validation.complexite.non_renseignee') }}
              </template>
              <slot name="complexite" />
            </dd>
          </template>
        </dl>
      </div>

      <div class="droite">
        <p class="score">
          <strong v-if="porteB">{{ t('revue.porte_b.recueil') }}</strong>
          <strong v-if="porteB">{{ t('revue.porte_b.sur', { fournis: revue.score.fournis, total: revue.score.total }) }}</strong>
          <strong v-else>{{ t('validation.onglet.attendus', { fournis: revue.score.fournis, total: revue.score.total }) }}</strong>
          <progress
            :value="revue.score.pourcent"
            max="100"
            :aria-label="t('validation.onglet.attendus', { fournis: revue.score.fournis, total: revue.score.total })"
          />
        </p>
        <p
          v-if="attendus.length === 0"
          class="note"
        >
          {{ t('validation.vide_porte') }}
        </p>
        <ul
          v-else
          class="attendus"
          :class="{ 'attendus--b': porteB }"
          :aria-label="t('revue.attendus_de', { revue: titre })"
        >
          <li
            v-for="a in attendus"
            :key="a.code"
            :class="{ 'a-faire': porteB && a.statut !== 'fourni' }"
          >
            <label>
              <input
                type="checkbox"
                :checked="a.statut === 'fourni'"
                :indeterminate.prop="a.statut === 'partiel'"
                :disabled="!peutAgir || a.auto || occupe"
                @change="cocher(a, $event)"
              >
              {{ titreAttendu(a.code) }}
            </label>
            <span
              v-if="a.auto"
              class="badge"
            >{{ t('validation.onglet.auto') }}<template v-if="indication(a)"> · {{ indication(a) }}</template></span>
            <span
              v-else-if="a.force"
              class="badge"
            >{{ t('revue.force') }}</span>
            <span
              v-else-if="a.statut !== 'fourni'"
              class="note"
            >{{ t('validation.onglet.a_fournir') }}<template v-if="a.note"> · {{ a.note }}</template></span>
            <span
              v-else-if="a.note"
              class="note"
            >{{ a.note }}</span>
            <template v-if="a.forcer?.permis">
              <button
                v-if="forcage !== a.code"
                type="button"
                class="petit"
                @click="forcage = a.code"
              >
                {{ t('revue.forcer') }}
              </button>
              <form
                v-else
                class="forcer"
                @submit.prevent="forcer(a.code)"
              >
                <input
                  v-model="motif"
                  type="text"
                  :aria-label="t('revue.forcer_motif')"
                  :placeholder="t('revue.forcer_motif')"
                >
                <button
                  type="submit"
                  class="petit"
                  :disabled="occupe || motif.trim() === ''"
                >
                  {{ t('revue.forcer_valider') }}
                </button>
              </form>
            </template>
            <NuxtLink
              v-if="porteB && (a.code === 'hld' || a.code === 'analyse_secu') && a.statut !== 'fourni'"
              class="completer"
              :to="{ query: { onglet: 'architecture' } }"
            >
              {{ t('revue.porte_b.ajouter_architecture') }}
            </NuxtLink>
            <NuxtLink
              v-if="a.code === 'valeur_declaree'"
              class="completer"
              :to="{ query: { onglet: 'qualification-valeur' } }"
            >
              {{ t('validation.valeur.completer') }}
            </NuxtLink>
            <DetailValeurDeclaree
              v-if="a.code === 'valeur_declaree' && valeurDeclaree"
              :detail="valeurDeclaree"
            />
          </li>
          <li
            v-if="porteB"
            :class="{ 'a-faire': avis.etat === 'a_demander' }"
          >
            <label>
              <input
                type="checkbox"
                :checked="avis.etat !== 'a_demander'"
                disabled
              >
              {{ t('validation.onglet.avis_prealable') }}
              <template v-if="avis.seance">
                · {{ t('revue.porte.avis_da', { date: formaterDate(avis.seance.date) }) }}
              </template>
              · {{ etatAvis }}<template v-if="avis.position">
                · {{ t(`revue.avis.position.${avis.position}`) }}
              </template>
            </label>
            <button
              v-if="avis.etat === 'a_demander' && revue.gestes.demanderAvis.permis"
              type="button"
              class="completer"
              :disabled="occupe"
              @click="emit('demanderAvis')"
            >
              {{ t('validation.avis.demander') }}
            </button>
          </li>
          <li v-if="porteB">
            <label>
              <input
                type="checkbox"
                :checked="!!complexite"
                disabled
              >
              {{ t('validation.onglet.complexite') }} · {{ complexite ? libelleComplexite(complexite) : t('validation.complexite.non_renseignee') }}
            </label>
            <slot name="complexite" />
          </li>
        </ul>
      </div>
    </div>
    <VoletBudgetRevue
      v-if="revue.voletBudget && !porteB"
      :volet="revue.voletBudget"
      :perimetre="revue.perimetre"
      :hors-demande="revue.horsDemande"
      :issues="issuesVolet"
      :entete="voletEntete"
      :edition="editable ? { lots, occupe } : undefined"
      :propose="revue.budgetPropose == null ? proposee ?? null : null"
      :validee="revue.budgetPropose?.trace?.origine === 'chiffrage' ? { origine: 'chiffrage' } : null"
      @modifier="emit('modifier', $event)"
    />
    <p
      v-if="revue.budgetPropose?.budgetChangeDepuis && !porteB"
      class="hors"
      role="status"
    >
      {{ t('revue.budget.a_change') }}
    </p>
    <!-- Porte B : le budget, les issues et « Rendre la décision » se font dans le dossier de décision ; la porte ne garde que le bouton « Ouvrir un dossier de décision ». -->
    <div
      v-if="!porteB"
      class="gestes"
    >
      <BoutonGeste
        :geste="revue.gestes.preparerDossier"
        :libelle="dossierLibelle"
        :occupe="occupe"
        principal
      />
      <ProposerDecisionRevue
        :revue="revue"
        :occupe="occupe"
        :avec-montant="budgetVisible"
        @proposer="(i, m, d) => emit('proposer', i, m, d)"
      />
    </div>
  </section>
</template>

<style scoped>
.porte { border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); padding: 0.75rem 1rem; }
.porte--repliee summary { cursor: pointer; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: baseline; }
.porte--repliee summary :last-child { margin-left: auto; }
.resume { color: var(--texte-secondaire); }
.issue { font-weight: 600; }
.issue--conforme { color: var(--statut-conforme); }
.issue--attente { color: var(--texte-attente); }
.issue--ecart { color: var(--texte-ecart); }
.tete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.tete h2 { margin: 0; font-size: 1.05rem; }
.pastille { font-size: 0.8125rem; padding: 0.1rem 0.65rem; border-radius: 999px; background: color-mix(in srgb, var(--texte-secondaire) 12%, var(--surface)); color: var(--texte-secondaire); }
.pastille--verte { background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); color: var(--statut-conforme); font-weight: 600; }
.corps { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1.5rem; margin-top: 0.6rem; }
.faits { display: grid; grid-template-columns: max-content 1fr; gap: 0.5rem 1rem; margin: 0 0 0.75rem; }
.faits dt { color: var(--texte-secondaire); }
.faits dd { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.75rem; margin: 0; }
.avant { color: var(--statut-conforme); }
.manquant { color: var(--texte-ecart); }
.note { color: var(--texte-secondaire); font-size: 0.875rem; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: end; margin-top: 0.75rem; }
.score { display: flex; align-items: center; gap: 0.75rem; margin: 0 0 0.5rem; }
progress { width: 12rem; height: 0.5rem; accent-color: var(--couleur-accent); }
.attendus { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.45rem; }
.attendus li { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.completer { padding: 0.1rem 0.6rem; border: 1px solid var(--bordure); border-radius: 99px; font-size: 0.82rem; white-space: nowrap; }
.badge { padding: 0.05rem 0.5rem; border-radius: 99px; font-size: 0.8125rem; background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); color: var(--statut-conforme); }
.forcer { display: inline-flex; gap: 0.4rem; }
.hors { margin: 0.5rem 0 0; padding: 0.45rem 0.8rem; border-left: 4px solid var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); font-size: 0.9rem; }
button, select, input[type='text'] { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { cursor: pointer; }
.petit { margin-left: 0.5rem; }
@media (max-width: 1100px) { .corps { grid-template-columns: 1fr; } }
/* Parcours porte B : date en gros, recueil à gauche (cases vertes), dossier à droite. */
.date-gros { margin-left: auto; display: flex; flex-direction: column; align-items: flex-end; gap: 0.15rem; padding: 0.5rem 0.9rem; border: 2px dashed var(--bordure); border-radius: var(--rayon); }
.date-gros strong { font-size: 1.6rem; line-height: 1.1; }
.date-gros--choisie { border: 2px solid var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); }
.corps--b .droite { order: -1; }
.attendus--b { gap: 0.55rem; }
.attendus--b input[type='checkbox'] { appearance: none; width: 1.4rem; height: 1.4rem; margin: 0 0.5rem 0 0; vertical-align: middle; border-radius: 0.3rem; border: 2px solid var(--statut-attente); background: var(--surface); }
.attendus--b input[type='checkbox']:checked { background: var(--statut-conforme); border-color: var(--statut-conforme); }
.attendus--b input[type='checkbox']:checked::after { content: '\2714'; display: block; color: var(--surface); text-align: center; font-size: 1rem; line-height: 1.2rem; font-weight: 700; }
.attendus--b input[type='checkbox']:indeterminate { border-color: var(--statut-attente); }
.attendus--b .a-faire label { color: var(--texte-attente); }
.completer { background: var(--surface); color: var(--couleur-accent); border: 1px solid var(--couleur-accent); text-decoration: none; }
/* Porte B clôturée : budget validé et dossier de décision côte à côte. */
.cloture { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; margin: 0.6rem 0; }
.cloture section { border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.6rem 0.9rem; }
.cloture h3 { margin: 0 0 0.4rem; font-size: 1rem; display: flex; align-items: center; gap: 0.5rem; }
.coche::before { content: '\2714'; }
.coche { display: inline-flex; align-items: center; justify-content: center; width: 1.4rem; height: 1.4rem; border-radius: 0.3rem; background: var(--statut-conforme); color: var(--surface); font-weight: 700; }
.actions-cloture { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.4rem 0 0; }
.cloture .avance { margin: 0; }
</style>
