<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useApiRevues } from '~/api/revues'
import { demandeDepuisChiffrageSimulee } from '~/utils/assistant-d-abord'
import Carte from '~/components/socle/Carte.vue'
import AlertesValidation from './AlertesValidation.vue'
import CarteRevue from './CarteRevue.vue'
import BlocJurisprudence from '~/components/fiches/BlocJurisprudence.vue'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import type { ModificationDemande } from './VoletBudgetRevue.vue'
import type { IssueRevueApi, LotRevueApi, MotifRevueApi, RevueApi, RevuesApi, TypeRevueApi } from '~/api/revues.types'
import { porteIgnoree } from '~/utils/gouvernance-onglet'
import { statutDecisionRevue } from '~/utils/revues-engagement'
import type { ValidationApi } from '~/utils/validation'
import { nomAffiche } from '~/utils/personnes'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Onglet « Gouvernance » de la fiche d'une initiative (maquette 10, branché sur les revues d'engagement en R6) : parcours, une carte par revue (porte A, porte B, revues
 * intermédiaires : attendus, volet budgétaire, décision, avis de la Design Authority), alertes et complexité. Tout est calculé par le serveur (`lireRevues`, `lireValidation`) ;
 * rien ne bloque. Les gestes ne sont proposés que si le serveur les annonce.
 */
const props = defineProps<{ id: string }>()
const { t, te } = useI18n()
const api = useApiObjets()
const apiRevues = useApiRevues()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<ValidationApi | undefined>(undefined)
const revues = ref<RevuesApi | undefined>(undefined)
/** Lots de l'initiative (choix du périmètre d'une demande) : lus sur la fiche. */
const lots = ref<readonly LotRevueApi[]>([])
const { erreur, dire } = useEnvoi()
const message = ref('')
const occupe = ref(false)
const choix = ref('')
const justification = ref('')
const indisponible = ref(false)
const { date: formaterDate } = useFormat()

const taille = ref<number | null>(null)
const chargerLots = async (): Promise<void> => {
  try {
    const o = (await api.lireFiche({ id: props.id })).objet
    // SIMULÉ (UX-E32-F04) : le serveur rendra `demandeProposee` ; ici, la taille de l'initiative (le coût vient du volet budgétaire de la revue).
    taille.value = typeof o['dureeTrimestres'] === 'number' ? o['dureeTrimestres'] : null
    lots.value = Array.isArray(o['lots']) ? (o['lots'] as { id: string; titre: string; statut?: string }[]).filter((l) => l.statut !== 'abandonne').map((l) => ({ id: l.id, titre: l.titre })) : []
  } catch {
    lots.value = []
  }
}
const charger = async (): Promise<void> => {
  try {
    const [v, r] = await Promise.all([api.lireValidation({ id: props.id }), apiRevues.lireRevues({ id: props.id })])
    donnees.value = v
    revues.value = r
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(() => { void charger(); void chargerLots() })
watch(() => props.id, () => { etat.value = 'chargement'; void charger(); void chargerLots() })

const ORDRE: Readonly<Record<TypeRevueApi, number>> = { a: 0, b: 1, intermediaire: 2 }
/** Revues dans l'ordre de la frise : porte A, porte B, puis les revues intermédiaires. */
const liste = computed<readonly RevueApi[]>(() => (revues.value?.revues ?? []).toSorted((a, b) => ORDRE[a.type] - ORDRE[b.type] || a.id.localeCompare(b.id)))
const porteAbsente = (type: 'a' | 'b'): boolean => revues.value !== undefined && !liste.value.some((r) => r.type === type)
const portesAPreparer = computed(() => (['a', 'b'] as const).filter((p) => porteAbsente(p)))
const ignoree = (type: 'a' | 'b'): boolean => donnees.value !== undefined && porteIgnoree(type, donnees.value.parcours)
const budgetVisible = computed(() => liste.value.some((r) => r.voletBudget?.avant.montant != null))

const ecrire = async <T,>(appel: () => Promise<T>): Promise<T | undefined> => {
  if (occupe.value) return undefined
  occupe.value = true
  erreur.value = ''
  message.value = ''
  try {
    const r = await appel()
    await charger()
    return r
  } catch (e) {
    dire(e)
    return undefined
  } finally {
    occupe.value = false
  }
}

const planifier = (r: RevueApi, seance: string | null): Promise<unknown> => ecrire(() => apiRevues.modifierRevue({ id: props.id, revue: r.id, seance }))
const attendu = (r: RevueApi, code: string, statut: string): Promise<unknown> => ecrire(() => apiRevues.renseignerAttendu({ id: props.id, revue: r.id, code, statut }))
const forcer = (r: RevueApi, code: string, motif: string): Promise<unknown> => ecrire(() => apiRevues.forcerAttendu({ id: props.id, revue: r.id, code, motif }))
/** Saisie de la demande : le front envoie ce que l'utilisateur a changé, le serveur recalcule le volet. */
const modifier = (r: RevueApi, m: ModificationDemande): Promise<unknown> => {
  const courant = r.budgetPropose?.ecart ?? r.voletBudget?.demande.ecart ?? { montant: null, dureeTrimestres: null }
  const budget = 'montant' in m || 'duree' in m
    ? { budgetPropose: { ecart: { montant: 'montant' in m ? m.montant ?? null : courant.montant, dureeTrimestres: 'duree' in m ? m.duree ?? null : courant.dureeTrimestres } } }
    : {}
  return ecrire(() => apiRevues.modifierRevue({ id: props.id, revue: r.id, ...(m.nature ? { nature: m.nature } : {}), ...(m.perimetre ? { perimetre: m.perimetre } : {}), ...budget }))
}
const proposer = async (r: RevueApi, issue: IssueRevueApi | null, montant: number | null, duree: number | null): Promise<void> => {
  const res = await ecrire(() => apiRevues.proposerDecisionRevue({ id: props.id, revue: r.id, issue, ...(montant === null ? {} : { montant }), ...(duree === null ? {} : { dureeTrimestres: duree }) }))
  if (res?.id !== undefined) message.value = t('validation.action.porte_proposee', { id: res.id })
}
const demanderAvis = async (r: RevueApi): Promise<void> => {
  if ((await ecrire(() => apiRevues.demanderAvisArchitecture({ id: props.id, revue: r.id }))) !== undefined) message.value = t('validation.action.avis_demande')
}
const preparer = (type: 'a' | 'b'): Promise<unknown> => ecrire(() => apiRevues.preparerRevue({ id: props.id, type }))

// --- Demander une revue intermédiaire ---
const MOTIFS: readonly MotifRevueApi[] = ['budget', 'perimetre', 'calendrier', 'arbitrage', 'autre']
const motif = ref<MotifRevueApi>('budget')
const precision = ref('')
const demander = async (): Promise<void> => {
  const ok = await ecrire(() => apiRevues.preparerRevue({ id: props.id, type: 'intermediaire', motif: motif.value, perimetre: { portee: 'initiative' }, ...(precision.value.trim() === '' ? {} : { precision: precision.value.trim() }) }))
  if (ok !== undefined) { precision.value = ''; message.value = t('revue.demander.faite') }
}

const proposerComplexite = async (): Promise<void> => {
  indisponible.value = false
  justification.value = ''
  const r = await ecrire(() => api.proposerComplexite({ id: props.id }))
  if (r === undefined) return
  indisponible.value = r.mode === 'indisponible'
  justification.value = r.justification ?? ''
  if (r.propose !== null) choix.value = r.propose
}
const validerComplexite = (): Promise<unknown> => (choix.value === '' ? Promise.resolve(undefined) : ecrire(() => api.validerComplexite({ id: props.id, complexite: choix.value })))
const libelleComplexite = (code: string): string => (te(`validation.complexite.niveau.${code}`) ? t(`validation.complexite.niveau.${code}`) : code)

const titreRevue = (r: RevueApi): string => (r.type === 'intermediaire' ? t('revue.titre.intermediaire') : r.libelle)
const instance = (code: string): string => (te(`validation.porte.instance.${code}`) ? t(`validation.porte.instance.${code}`) : code)
/** Décisions de l'initiative lues sur ses revues et leur avis préalable (statuts annoncés par le serveur). */
const decisions = computed(() => {
  const l: { id: string; libelle: string; statut: string; date: string }[] = []
  for (const r of liste.value) {
    if (r.decision !== null) l.push({ id: r.decision.id, libelle: titreRevue(r), statut: statutDecisionRevue(r), date: r.trancheeLe === null ? '' : formaterDate(r.trancheeLe) })
    const a = r.avisPrealable
    if (a.decision !== null) l.push({ id: a.decision, libelle: t('validation.onglet.decision_avis'), statut: a.etat === 'a_demander' || a.etat === 'demande' ? 'brouillon' : 'rendue', date: a.seance ? formaterDate(a.seance.date) : '' })
  }
  return l
})
/** Séances liées à l'initiative : celles choisies pour ses revues et celles de leur avis préalable. */
const seancesLiees = computed(() => {
  const l: { date: string; instance: string; usage: string }[] = []
  for (const r of liste.value) {
    if (r.seance !== null) l.push({ date: r.seance.date, instance: instance(r.seance.typeInstance), usage: titreRevue(r) })
    const a = r.avisPrealable.seance
    if (a !== null) l.push({ date: a.date, instance: instance(a.typeInstance), usage: t('validation.onglet.seance_avis') })
  }
  return l.toSorted((a, b) => a.date.localeCompare(b.date))
})
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !donnees"
    @reessayer="charger"
  />
  <div
    v-else
    class="validation"
  >
    <MessageErreur :message="erreur" />
    <p
      v-if="message"
      class="message"
      role="status"
    >
      {{ message }}
    </p>

    <CarteRevue
      v-for="r in liste"
      :key="r.id"
      :revue="r"
      :occupe="occupe"
      :lots="lots"
      :complexite="donnees.complexite.valeur"
      :maturite="revues?.maturite"
      :budget-visible="budgetVisible"
      :noms="donnees.noms"
      :valeur-declaree="r.type === 'b' ? donnees.valeurDeclaree : null"
      :proposee="r.type === 'b' && budgetVisible ? demandeDepuisChiffrageSimulee(r.voletBudget?.avant.montant ?? null, r.voletBudget?.avant.dureeTrimestres ?? taille, r.perimetre.portee === 'lots') : null"
      @planifier="(s) => planifier(r, s)"
      @attendu="(c, s) => attendu(r, c, s)"
      @proposer="(i, m, d) => proposer(r, i, m, d)"
      @demander-avis="demanderAvis(r)"
      @modifier="(m) => modifier(r, m)"
      @forcer="(c, m) => forcer(r, c, m)"
    >
      <template #complexite>
        <span
          v-if="donnees.complexite.valeur && donnees.complexite.validePar"
          class="meta"
        > · {{ t('validation.complexite.validee_par', { personne: nomAffiche(donnees.noms, donnees.complexite.validePar) }) }}</span>
        <details
          v-if="donnees.modifiable && !donnees.complexite.valeur"
          class="complexite-form"
        >
          <summary>{{ t('validation.complexite.valider') }}</summary>
          <p
            v-if="donnees.complexite.proposee"
            class="meta"
          >
            {{ t('validation.complexite.proposee', { valeur: libelleComplexite(donnees.complexite.proposee) }) }}
          </p>
          <p
            v-if="justification"
            class="meta"
          >
            {{ t('validation.complexite.justification', { texte: justification }) }}
          </p>
          <p
            v-if="indisponible"
            class="meta"
          >
            {{ t('validation.complexite.indisponible') }}
          </p>
          <form
            class="complexite"
            @submit.prevent="validerComplexite"
          >
            <select
              v-model="choix"
              :disabled="occupe"
              :aria-label="t('validation.complexite.choisir')"
            >
              <option value="">
                {{ t('validation.complexite.aucune') }}
              </option>
              <option
                v-for="c in donnees.complexite.choix"
                :key="c"
                :value="c"
              >
                {{ libelleComplexite(c) }}
              </option>
            </select>
            <button
              type="submit"
              :disabled="occupe || choix === ''"
            >
              {{ t('validation.complexite.valider') }}
            </button>
            <button
              type="button"
              :disabled="occupe"
              @click="proposerComplexite"
            >
              {{ t('validation.complexite.proposer') }}
            </button>
          </form>
        </details>
      </template>
    </CarteRevue>

    <section
      v-for="p in portesAPreparer"
      :key="p"
      class="a-preparer"
      :class="{ 'a-preparer--ignoree': ignoree(p) }"
      :data-testid="`porte-${p}-a-preparer`"
    >
      <h2>{{ t(ignoree(p) ? 'revue.porte.non_passee' : 'revue.porte.a_preparer', { porte: p.toUpperCase() }) }}</h2>
      <button
        v-if="!ignoree(p) && revues?.preparer.permis"
        type="button"
        :disabled="occupe"
        @click="preparer(p)"
      >
        {{ t('revue.porte.preparer', { porte: p.toUpperCase() }) }}
      </button>
    </section>

    <Carte
      v-if="revues"
      :titre="t('revue.demander.titre')"
    >
      <BoutonGeste
        v-if="!revues.preparer.permis"
        :geste="revues.preparer"
        :libelle="t('revue.demander.bouton')"
        :occupe="occupe"
      />
      <details
        v-else
        class="demander"
      >
        <summary>{{ t('revue.demander.bouton') }}</summary>
        <p class="meta">
          {{ t('revue.demander.aide') }}
        </p>
        <form
          class="complexite"
          @submit.prevent="demander"
        >
          <label>{{ t('revue.demander.motif') }}
            <select
              v-model="motif"
              :disabled="occupe"
            >
              <option
                v-for="m in MOTIFS"
                :key="m"
                :value="m"
              >{{ t(`revue.motif.${m}`) }}</option>
            </select>
          </label>
          <label>{{ t('revue.demander.precision') }}
            <input
              v-model="precision"
              type="text"
              maxlength="500"
              :disabled="occupe"
            >
          </label>
          <button
            type="submit"
            :disabled="occupe"
          >
            {{ t('revue.demander.envoyer') }}
          </button>
        </form>
      </details>
    </Carte>

    <AlertesValidation
      :alertes="donnees.alertes"
      :initiative="id"
    />

    <div class="bas">
      <Carte :titre="t('validation.onglet.decisions')">
        <table
          v-if="decisions.length > 0"
          class="liste"
        >
          <tbody>
            <tr
              v-for="d in decisions"
              :key="d.id"
            >
              <td><IdLink :id="d.id" /> {{ d.libelle }}</td>
              <td>{{ t(`validation.onglet.statut.${d.statut}`) }}</td>
              <td>{{ d.date }}</td>
            </tr>
          </tbody>
        </table>
        <p
          v-else
          class="meta"
        >
          {{ t('validation.onglet.decision_aucune') }}
        </p>
        <BlocJurisprudence
          :id="id"
          compact
        />
      </Carte>
      <Carte :titre="t('validation.onglet.seances')">
        <table
          v-if="seancesLiees.length > 0"
          class="liste"
        >
          <tbody>
            <tr
              v-for="s in seancesLiees"
              :key="`${s.date}|${s.usage}`"
            >
              <td>{{ formaterDate(s.date) }}</td>
              <td>{{ s.instance }}</td>
              <td>{{ s.usage }}</td>
            </tr>
          </tbody>
        </table>
        <p
          v-else
          class="meta"
        >
          {{ t('validation.onglet.seances_aucune') }}
        </p>
      </Carte>
    </div>
  </div>
</template>

<style scoped>
.validation { display: grid; gap: 1.25rem; }
.bas { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.25rem; align-items: start; }
.liste { width: 100%; border-collapse: collapse; }
.liste td { padding: 0.4rem 0.25rem; border-bottom: 1px solid var(--bordure); }
.complexite-form { display: inline-block; margin-left: 0.5rem; }
.meta { margin: 0 0 0.5rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.erreur, .message { margin: 0; }
.encours { display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem 0.85rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); color: var(--texte-secondaire); }
.rond { width: 1rem; height: 1rem; border: 2px solid var(--bordure); border-top-color: var(--couleur-accent); border-radius: 50%; animation: tour 0.9s linear infinite; }
@keyframes tour { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .rond { animation: none; } }
.message { color: color-mix(in srgb, var(--statut-conforme) 70%, var(--texte)); }
.complexite { display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem; }
.complexite label { display: grid; gap: 0.2rem; font-size: 0.875rem; color: var(--texte-secondaire); }
button, select { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { cursor: pointer; }
@media (max-width: 1100px) { .bas { grid-template-columns: 1fr; } }
.a-preparer { display: flex; align-items: center; gap: 1rem; padding: 0.75rem 1rem; border: 1px dashed var(--bordure); border-radius: var(--rayon); }
.a-preparer h2 { margin: 0; font-size: 1.05rem; }
.a-preparer--ignoree { color: var(--texte-secondaire); opacity: 0.7; }
.demander summary { cursor: pointer; font-weight: 600; }
.revue-intermediaire { border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); padding: 0.75rem 1rem; display: grid; gap: 0.6rem; }
.revue-intermediaire h2 { margin: 0; font-size: 1.1rem; display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; }
.pastille-orange, .pastille-grise { font-size: 0.8125rem; font-weight: 600; padding: 0.1rem 0.6rem; border-radius: 999px; }
.pastille-orange { background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); color: var(--texte); }
.pastille-grise { background: color-mix(in srgb, var(--texte-secondaire) 12%, var(--surface)); color: var(--texte-secondaire); }
.inter-seance { margin: 0.6rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.gestes-inter { display: flex; gap: 0.5rem; margin-top: 0.6rem; }
</style>
