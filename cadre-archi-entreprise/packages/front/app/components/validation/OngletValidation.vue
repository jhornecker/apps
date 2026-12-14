<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import Carte from '~/components/socle/Carte.vue'
import AlertesValidation from './AlertesValidation.vue'
import CartePorte from './CartePorte.vue'
import VoletBudgetRevue from './VoletBudgetRevue.vue'
import BlocJurisprudence from '~/components/fiches/BlocJurisprudence.vue'
import { useApiInstances } from '~/api/instances'
import { useApiMep } from '~/api/mep'
import { useApiBudget } from '~/api/budget'
import { lireCoutTotalDemande } from '~/utils/budget'
import { apresAujourdhui, porteIgnoree } from '~/utils/gouvernance-onglet'
import type { ValidationApi } from '~/utils/validation'
import { nomAffiche } from '~/utils/personnes'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useGenerationDossier } from '~/composables/useGenerationDossier'

/**
 * Onglet « Gouvernance » de la fiche d'une initiative (maquette 10) : parcours, une carte par porte (attendus, score indicatif,
 * décision, avis de la design authority), alertes et complexité. Tout est calculé par le serveur ; rien ne bloque. Sans l'extension
 * Capacité, aucune notion de charge n'est affichée. Les gestes ne sont proposés que si le serveur annonce l'initiative modifiable.
 */
const props = defineProps<{ id: string }>()
const { t, te } = useI18n()
const api = useApiObjets()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<ValidationApi | undefined>(undefined)
const { erreur, dire } = useEnvoi()
const message = ref('')
const occupe = ref(false)
const choix = ref('')
const justification = ref('')
const indisponible = ref(false)
const generation = useGenerationDossier(() => props.id)
const apiInstances = useApiInstances()
const apiMep = useApiMep()
const apiBudget = useApiBudget()
const { date: formaterDate } = useFormat()
const agendas = ref<{ typeInstance: string; seances: readonly { id: string; titre: string; date: string; statut: string }[] }[]>([])
const documents = ref<{ hld?: boolean; securite?: boolean; conformite?: boolean }>({})
/** Base des chiffres simulés du volet budgétaire (UX-E21, R1) : coût de build, lots et début de l'initiative. */
const budget = ref<{ build: number; lots: readonly string[]; debut: string } | null>(null)
/** Date de la porte A franchie, reprise par le volet budgétaire (« déjà validé · porte A du … »). */
const dateA = computed(() => { const d = donnees.value?.portes.find((p) => p.code === 'a')?.franchieLe; return d ? formaterDate(d) : undefined })
const chargerBudget = async (): Promise<void> => {
  try {
    const o = (await api.lireFiche({ id: props.id })).objet
    const build = await lireCoutTotalDemande(apiBudget, props.id)
    const lots = Array.isArray(o['lots']) ? (o['lots'] as { id: string }[]).map((l) => l.id) : []
    budget.value = build !== null && build > 0 ? { build, lots, debut: typeof o['dateSouhaitee'] === 'string' ? o['dateSouhaitee'] : '' } : null
  } catch {
    budget.value = null
  }
}
const chargerContexte = async (): Promise<void> => {
  void chargerBudget()
  try { const lu = await apiInstances.lireAgenda(); agendas.value = Array.isArray(lu) ? lu : [] } catch { agendas.value = [] }
  try {
    const v = await apiMep.lireMisesEnProduction({ id: props.id })
    documents.value = Object.fromEntries((Array.isArray(v.documents) ? v.documents : []).map((d) => [d.type, d.lien !== null]))
  } catch { documents.value = {} }
}
/** Séances à venir de l'instance de la porte : le choix se fait dans le calendrier, jamais à la main. */
const seancesDe = (instance: string): { id: string; date: string; titre: string }[] =>
  (agendas.value.find((a) => a.typeInstance === instance)?.seances ?? [])
    .filter((s) => s.statut === 'planifiee')
    .map((s) => ({ id: s.id, date: s.date, titre: t('revue.instance_investissement') }))
    .toSorted((a, b) => a.date.localeCompare(b.date))

const charger = async (): Promise<void> => {
  try {
    donnees.value = await api.lireValidation({ id: props.id })
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(() => { void charger(); void chargerContexte() })
watch(() => props.id, () => { etat.value = 'chargement'; void charger(); void chargerContexte() })

/** Séances des portes : « Comité d'investissement » (UX-E21, SIMULÉ : l'instance du serveur est encore le comité DSI ou portefeuille). */
const libellesInstance = (code: string): string => (code === 'comite_dsi' || code === 'comite_portefeuille' ? t('revue.instance_investissement') : t(`validation.porte.instance.${code}`))
const perimetreInter = ref('')
const simuleInter = (): void => { message.value = t('revue.intermediaire.simule') }
/** Décisions de l'initiative lues sur ses portes et son avis préalable (statuts annoncés par le serveur). */
const decisions = computed(() => {
  const l: { id: string; libelle: string; statut: string; date: string }[] = []
  for (const p of donnees.value?.portes ?? []) {
    if (p.decision !== null) l.push({ id: p.decision, libelle: t('validation.onglet.decision_porte', { porte: p.code.toUpperCase(), libelle: p.libelle }), statut: p.issue === 'no_go' ? 'refusee' : p.issue === 'ajourne' ? 'ajournee' : p.issue === 'go_reserves' ? 'partielle' : 'acceptee', date: p.franchieLe === null ? '' : formaterDate(p.franchieLe) })
    const a = p.avis
    if (a === null) continue
    const id = a.decision ?? a.demande?.id
    if (id !== undefined && id !== null) l.push({ id, libelle: t('validation.onglet.decision_avis'), statut: a.decision !== null ? 'rendue' : (a.demande?.statut ?? 'brouillon'), date: a.prochaineSeance ? formaterDate(a.prochaineSeance.date) : '' })
  }
  return l
})
/** Séances liées à l'initiative : celles choisies pour ses portes et celle de l'avis préalable. */
const seancesLiees = computed(() => {
  const l: { date: string; instance: string; usage: string }[] = []
  for (const p of donnees.value?.portes ?? []) {
    const a = p.avis?.prochaineSeance
    if (a && apresAujourdhui(a.date)) l.push({ date: a.date, instance: t('validation.onglet.avis_da_sans_date'), usage: t('validation.onglet.seance_avis') })
    if (p.issue !== null && p.franchieLe !== null) l.push({ date: p.franchieLe, instance: libellesInstance(p.instance), usage: t('validation.onglet.seance_porte', { porte: p.code.toUpperCase() }) })
    if (p.prevue !== null && p.issue === null) l.push({ date: p.prevue, instance: libellesInstance(p.instance), usage: t('validation.onglet.seance_porte', { porte: p.code.toUpperCase() }) })
  }
  return l.toSorted((a, b) => a.date.localeCompare(b.date))
})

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

const planifier = (porte: string, date: string | null): Promise<unknown> => ecrire(() => api.planifierPorte({ id: props.id, porte, prevue: date }))
const attendu = (porte: string, code: string, statut: string): Promise<unknown> => ecrire(() => api.renseignerAttendu({ id: props.id, porte, code, statut }))
const proposer = async (porte: string, issue: string | null): Promise<void> => {
  const r = await ecrire(() => api.proposerPorte({ id: props.id, porte, issue }))
  if (r?.id !== undefined) message.value = t('validation.action.porte_proposee', { id: r.id })
}
const demanderAvis = async (): Promise<void> => {
  if ((await ecrire(() => api.demanderAvisArchitecture({ id: props.id }))) !== undefined) message.value = t('validation.action.avis_demande')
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
/** Porte à préparer : la première que l'initiative n'a pas franchie (la porte B une fois la porte A franchie). */
/** La seule porte dépliée : la première ni tranchée ni grisée. */
const prochaine = computed(() => donnees.value?.portes.find((p) => p.issue === null && !porteIgnoree(p, donnees.value?.parcours ?? []))?.code)
const porteSuivante = computed(() => donnees.value?.portes.find((p) => p.issue === null)?.code ?? 'b')
const preparerDossier = async (): Promise<void> => {
  const porte = porteSuivante.value
  const r = await generation.suivre(porte, () => ecrire(() => api.preparerDossierPorte({ initiative: props.id, porte })))
  if (r === undefined) return
  message.value = t('validation.action.dossier_pret', { porte: porte.toUpperCase(), nom: r.piece.nom }) + (r.degrade ? ` ${t('validation.action.dossier_degrade')}` : '')
}
const libelleComplexite = (code: string): string => (te(`validation.complexite.niveau.${code}`) ? t(`validation.complexite.niveau.${code}`) : code)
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
      v-if="generation.porteEnCours.value !== null"
      class="encours"
      role="status"
    >
      <span
        class="rond"
        aria-hidden="true"
      />
      {{ t('validation.action.dossier_en_cours', { porte: generation.porteEnCours.value.toUpperCase() }) }}
    </p>
    <p
      v-if="message"
      class="message"
      role="status"
    >
      {{ message }}
    </p>

    <CartePorte
      v-for="p in donnees.portes"
      :key="p.code"
      :porte="p"
      :modifiable="donnees.modifiable"
      :occupe="occupe"
      :ignoree="porteIgnoree(p, donnees.parcours)"
      :deplie="p.code === prochaine"
      :seances="seancesDe(p.instance)"
      :documents="documents"
      :complexite="donnees.complexite.valeur"
      :maturite="donnees.maturiteChiffrage"
      :dossier-en-cours="generation.porteEnCours.value !== null"
      :valeur-declaree="p.code === 'b' ? donnees.valeurDeclaree : null"
      :budget="budget ? { ...budget, dateA: dateA } : null"
      @planifier="planifier"
      @attendu="attendu"
      @proposer="proposer"
      @demander-avis="demanderAvis"
      @preparer-dossier="preparerDossier"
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
    </CartePorte>

    <!-- Revue intermédiaire (UX-E21, R1) : même volet budgétaire, seulement pour un projet lancé. SIMULÉE : exemple affiché une fois la porte B franchie. -->
    <section
      v-if="budget && donnees.portes.some((p) => p.code === 'b' && p.issue !== null)"
      class="revue-intermediaire"
      data-testid="revue-intermediaire"
    >
      <h2>
        {{ t('revue.intermediaire.titre') }}
        <span class="pastille-orange">{{ t('revue.intermediaire.demandee') }}</span>
        <span class="pastille-grise">{{ t('revue.intermediaire.perimetre', { lots: perimetreInter }) }}</span>
      </h2>
      <VoletBudgetRevue
        variante="intermediaire"
        :build="budget.build"
        :lots="budget.lots"
        :debut="budget.debut"
        @perimetre="(v) => { perimetreInter = v }"
      />
      <p class="inter-seance">
        {{ t('revue.intermediaire.seance_a_choisir') }}
      </p>
      <div class="gestes-inter">
        <button
          type="button"
          class="principal"
          @click="simuleInter"
        >
          {{ t('revue.intermediaire.preparer') }}
        </button>
        <button
          type="button"
          @click="simuleInter"
        >
          {{ t('revue.porte.proposer') }}
        </button>
      </div>
    </section>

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
.revue-intermediaire { border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); padding: 0.75rem 1rem; display: grid; gap: 0.6rem; }
.revue-intermediaire h2 { margin: 0; font-size: 1.1rem; display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; }
.pastille-orange, .pastille-grise { font-size: 0.8125rem; font-weight: 600; padding: 0.1rem 0.6rem; border-radius: 999px; }
.pastille-orange { background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); color: var(--texte); }
.pastille-grise { background: color-mix(in srgb, var(--texte-secondaire) 12%, var(--surface)); color: var(--texte-secondaire); }
.inter-seance { margin: 0.6rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.gestes-inter { display: flex; gap: 0.5rem; margin-top: 0.6rem; }
</style>
