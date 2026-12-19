<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import type { DossierDecisionApi, OptionGesteApi } from '~/api/instances.types'
import { useApiObjets } from '~/api/objets'
import Pill from '~/components/socle/Pill.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { ajouterJours, nomLisible } from '~/utils/geste-decision'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * « Rendre la décision » et ses suites (UX-E29-F03, PNG `fiche-decision`). À gauche, ce que Cadre applique tout seul (servi par le serveur ; décocher une ligne la passe « à la
 * main » : le serveur en fait une tâche) ; à droite, les actions « à faire à la main » proposées par l'assistant : on les garde ou on les retire, on en ajoute une par une phrase
 * dont le serveur tire qui et quand. VRAIMENT écrit, par `rendreDecision` : la décision, l'option retenue, ce que Cadre a appliqué, les effets sur les initiatives et les tâches
 * des lignes décochées ; puis les actions gardées (`gererTacheAdr`).
 */
type Action = { id: string; libelle: string; responsable: unknown; echeance: string; garde: boolean; proposee: boolean }
const props = defineProps<{
  fiche: FicheVue; option: OptionGesteApi | null; peutRendre: boolean; /** L'animateur rend au nom du décideur (séance seulement). */ auNomDuDecideur: boolean; dossier: DossierDecisionApi | null; /** Empreintes lues avec le geste, renvoyées pour que le serveur refuse si quelque chose a changé. */ empreintes: Record<string, string>
  /** Séance dont l'ordre du jour est validé : la décision y est rendue ; sinon, hors séance. */ seance: string | undefined; seanceValidee: boolean
  /** ADR : l'issue a quatre choix (accepter l'option, avec réserves, refuser, ajourner). */ adr?: boolean
}>()
const emit = defineEmits<{ rendue: []; retiree: [] }>()
const { t } = useI18n()
const api = useApiObjets()
const apiInstances = useApiInstances()
const { erreur, executer, envoi } = useEnvoi({ generique: 'geste_decision.rendre.erreur' })

const motif = ref('')
const manquant = ref(false)
const aujourdhui = new Date()
const decideurId = computed(() => {
  const d = props.fiche.brut['decideur']
  return typeof d === 'object' && d !== null && typeof (d as { annuaire?: unknown }).annuaire === 'string' ? (d as { annuaire: string }).annuaire : typeof d === 'string' ? d : ''
})
/** Nom de l'annuaire, sinon l'identifiant lisible (`k.leroy` → « K. Leroy »). */
const nom = (p: unknown): string => {
  const id = typeof p === 'string' ? p : typeof p === 'object' && p !== null && typeof (p as { annuaire?: unknown }).annuaire === 'string' ? (p as { annuaire: string }).annuaire : ''
  return props.fiche.noms?.[id]?.nom ?? (/^[a-z]+(\.[a-z]+)+$/.test(id) ? nomLisible(id) : id)
}

// --- Suites : ce que Cadre fait seul (décochable) et ce qui reste à la main ---
const decochees = ref<string[]>([])
const actions = ref<Action[]>([])
let suivant = 0
const proposer = async (): Promise<void> => {
  decochees.value = []
  motif.value = ''
  manquant.value = false
  actions.value = []
  const o = props.option
  if (o === null) return
  try {
    const r = await apiInstances.proposerSuitesDecision({ id: props.fiche.id, option: o.id })
    if (props.option?.id !== o.id) return
    actions.value = r.actions.map((a) => ({
      id: `P-${suivant++}`, libelle: a.libelle, responsable: a.responsable ?? decideurId.value, echeance: ajouterJours(aujourdhui, a.delaiJours ?? 30), garde: false, proposee: true,
    }))
  } catch { actions.value = [] }
}
watch(() => props.option?.id, proposer, { immediate: true })
const basculer = (k: string): void => {
  const present = decochees.value.includes(k)
  decochees.value = present ? decochees.value.filter((x) => x !== k) : [...decochees.value, k]
}
/** Une ligne décochée devient une tâche à la charge du décideur, créée par le serveur ; elle est seulement montrée ici. */
const aLaMain = computed<Action[]>(() => [
  ...decochees.value.map((k) => ({ id: `auto-${k}`, libelle: t(`geste_decision.auto.${k}`), responsable: decideurId.value, echeance: ajouterJours(aujourdhui, 30), garde: true, proposee: false })),
  ...actions.value.filter((a) => a.garde),
])
/** N7 : les actions proposées par l'assistant sont des propositions à cocher (aucune n'est créée sans que la personne l'ait cochée) ; les lignes décochées de Cadre et les phrases ajoutées sont gardées. */
const lignesMain = computed<Action[]>(() => [...aLaMain.value.filter((a) => a.id.startsWith('auto-')), ...actions.value])
const basculerAction = (id: string): void => { actions.value = actions.value.map((a) => (a.id === id ? { ...a, garde: !a.garde } : a)) }
const retirerAction = (id: string): void => { actions.value = actions.value.filter((a) => a.id !== id) }
const nouvelle = ref('')
const ajouter = async (): Promise<void> => {
  if (nouvelle.value.trim() === '') return
  await executer(async () => {
    const c = await apiInstances.lireActionDecision({ id: props.fiche.id, phrase: nouvelle.value })
    actions.value = [...actions.value, { id: `N-${suivant++}`, libelle: c.libelle, responsable: c.responsable ?? decideurId.value, echeance: c.echeance ?? ajouterJours(aujourdhui, 30), garde: true, proposee: false }]
    nouvelle.value = ''
  })
}
const { date: formaterDate } = useFormat()

// --- Écritures réelles ---
declare const __MAQUETTE__: boolean | undefined
/** Mentions « simulé » : seulement dans la maquette. */
const enMaquette = typeof __MAQUETTE__ === 'undefined' || __MAQUETTE__
type Issue = 'accepter' | 'reserves' | 'refuser'
/** N1 : aucune issue n'est choisie d'avance (une valeur par défaut s'enregistrait sans que personne ne l'ait voulue) ; « Confirmer » reste grisé tant qu'on n'a pas choisi. */
const issue = ref<Issue | null>(null)
const trancherChoisi = ref(false)
const issueChoisie = computed(() => (props.adr === true ? issue.value !== null : trancherChoisi.value))
const libelleIssue = computed(() => (props.adr === true ? (issue.value === null ? '' : t(`geste_decision.rendre.issue_${issue.value}`, { option: props.option?.titre ?? '' })) : (trancherChoisi.value ? t('geste_decision.rendre.trancher', { option: props.option?.titre ?? '' }) : '')))
/** Récapitulatif sous les choix, avant le bouton : ce qui va être enregistré. */
const recapitulatif = computed(() => (issueChoisie.value ? t('geste_decision.rendre.recap', { issue: libelleIssue.value, suites: aLaMain.value.length }, aLaMain.value.length) : ''))
const exigeMotif = computed(() => (props.adr === true && issue.value !== null && issue.value !== 'accepter') || props.option?.effet?.code === 'assumer' || props.option?.effet?.code === 'abandonner')
/** Suites gardées ou ajoutées à la main : envoyées avec la décision (les lignes décochées deviennent des tâches côté serveur). */
const suites = (): { libelle: string; responsable: unknown; echeance: string }[] => aLaMain.value.filter((x) => !x.id.startsWith('auto-')).map((a) => ({ libelle: a.libelle, responsable: a.responsable, echeance: a.echeance }))
const base = (): Record<string, unknown> => ({ id: props.fiche.id, ...(props.seance === undefined || !props.seanceValidee ? {} : { revue: props.seance }) })
// Demande budgétaire accordée partiellement (UX-E39) : montants saisis en k€, envoyés en euros ; le serveur revalide (strictement sous le demandé, chaque nature dans sa part).
const partiel = computed(() => props.option?.effet?.code === 'accorder_partiel')
const accordeCapexK = ref<number | null>(null)
const accordeOpexK = ref<number | null>(null)
const accordeManquant = computed(() => partiel.value && ((accordeCapexK.value ?? 0) + (accordeOpexK.value ?? 0) <= 0))
const rendre = async (): Promise<void> => {
  manquant.value = false
  if (accordeManquant.value) { manquant.value = true; return }
  if (!issueChoisie.value) return
  const refus = props.adr === true && issue.value === 'refuser'
  if (props.option === null && !refus) return
  if (exigeMotif.value && motif.value.trim() === '') { manquant.value = true; return }
  const ok = await executer(async () => {
    // Une seule commande : la décision, ses effets et ses suites s'écrivent ensemble ou pas du tout.
    await apiInstances.rendreDecision({
      id: props.fiche.id, ...(props.seance === undefined || !props.seanceValidee ? {} : { revue: props.seance }), optionRetenue: refus ? 'aucune' : props.option?.id as string,
      ...(motif.value.trim() === '' ? {} : { motif: motif.value.trim() }), ...(partiel.value ? { accorde: { capex: Math.round((accordeCapexK.value ?? 0) * 1000), opex: Math.round((accordeOpexK.value ?? 0) * 1000) } } : {}), retirees: [...decochees.value], taches: suites(), empreintes: props.empreintes,
    })
  })
  if (ok) emit('rendue')
}
const ajourner = async (): Promise<void> => {
  const ok = await executer(() => api.executerCommande('deciderAdr', {
    ...base(), issue: 'reporte', motif: motif.value.trim() === '' ? t('geste_decision.rendre.ajourner') : motif.value.trim(),
    taches: [{ libelle: t('geste_decision.rendre.ajourner'), responsable: props.fiche.brut['decideur'] ?? decideurId.value, echeance: ajouterJours(aujourdhui, 14) }],
  }))
  if (ok) emit('rendue')
}
const retirerSeance = async (): Promise<void> => {
  if (props.seance === undefined) return
  const ok = await executer(() => apiInstances.desinscrireAdr({ revue: props.seance as string, id: props.fiche.id }))
  if (ok) emit('retiree')
}
</script>

<template>
  <section
    class="bandeau"
    data-testid="rendre-decision"
  >
    <header class="entete">
      <h2>{{ t('geste_decision.rendre.titre') }}</h2>
      <span class="aide">{{ t('geste_decision.rendre.reserve') }}</span>
    </header>
    <p
      v-if="!peutRendre"
      class="aide"
      data-testid="rendre-refus"
    >
      {{ t('notation.geste.raison.role_rendre') }}
    </p>
    <div
      class="issues"
      role="radiogroup"
      :aria-label="t('geste_decision.rendre.issue')"
    >
      <span class="aide">{{ t('geste_decision.rendre.issue') }}</span>
      <button
        v-if="!adr"
        type="button"
        role="radio"
        :aria-checked="trancherChoisi"
        :class="{ choisie: trancherChoisi }"
        data-testid="issue-trancher"
        :disabled="option === null"
        @click="trancherChoisi = true"
      >
        {{ t('geste_decision.rendre.trancher', { option: option?.titre ?? '' }) }}
      </button>
      <button
        v-for="i in (adr ? (['accepter', 'reserves', 'refuser'] as const) : [])"
        :key="i"
        type="button"
        role="radio"
        :aria-checked="issue === i"
        :class="{ choisie: issue === i }"
        :data-testid="`issue-${i}`"
        @click="issue = i"
      >
        {{ t(`geste_decision.rendre.issue_${i}`, { option: option?.titre ?? '' }) }}
      </button>
      <button
        type="button"
        :disabled="envoi || !peutRendre"
        @click="ajourner"
      >
        {{ t('geste_decision.rendre.issue_ajourner') }}
      </button>
    </div>
    <div class="deux">
      <div>
        <span class="aide">{{ t('geste_decision.rendre.option') }}</span>
        <div class="champ">
          <template v-if="option">
            <b>{{ option.titre }}</b> · {{ t('geste_decision.rendre.reprise') }}
          </template>
          <template v-else>
            {{ t('geste_decision.rendre.aucune_option') }}
          </template>
        </div>
      </div>
      <label>
        <span class="aide">{{ t(adr ? 'geste_decision.rendre.motif_issue' : 'geste_decision.rendre.motif') }}</span>
        <textarea
          v-model="motif"
          rows="2"
          class="champ"
          data-testid="motif-decision"
        />
        <span
          v-if="manquant"
          class="alerte"
          role="alert"
        >{{ t(adr ? 'geste_decision.rendre.reserves_requises' : 'geste_decision.rendre.motif_requis') }}</span>
      </label>
    </div>
    <h3>{{ t('geste_decision.rendre.suites') }}</h3>
    <div class="deux">
      <div
        v-if="adr"
        class="cs gris"
        data-testid="suites-adr"
      >
        <span class="t">{{ t('geste_decision.rendre.auto_titre') }}</span>
        <ul class="auto-adr">
          <li>{{ t('geste_decision.rendre.adr_statut', { id: fiche.id }) }}</li>
          <li>{{ t('geste_decision.rendre.adr_techno') }}</li>
          <li>{{ t('geste_decision.rendre.adr_liens') }}</li>
        </ul>
        <p
          v-if="enMaquette"
          class="aide"
        >
          {{ t('geste_decision.rendre.adr_simule') }}
        </p>
      </div>
      <div
        v-else
        class="cs gris"
      >
        <span class="t">{{ t('geste_decision.rendre.auto_titre') }}</span>
        <p
          v-if="(option?.automatiques.length ?? 0) === 0"
          class="aide"
        >
          {{ t('geste_decision.rendre.auto_vide') }}
        </p>
        <label
          v-for="k in option?.automatiques ?? []"
          :key="k"
          class="coche"
        >
          <input
            type="checkbox"
            :checked="!decochees.includes(k)"
            @change="basculer(k)"
          >
          {{ t(`geste_decision.auto.${k}`) }}
        </label>
        <p class="aide">
          {{ t('geste_decision.rendre.auto_aide') }}
        </p>
      </div>
      <div class="cs gris">
        <span class="t">{{ t('geste_decision.rendre.main_titre') }}
          <Pill
            v-if="actions.some((a) => a.proposee)"
            couleur="nuance"
            :libelle="t('geste_decision.rendre.propose_n', { n: actions.filter((a) => a.proposee).length }, actions.filter((a) => a.proposee).length)"
          /></span>
        <ul class="actions">
          <li
            v-for="a in lignesMain"
            :key="a.id"
            :class="{ ia: a.proposee }"
            :data-testid="`action-${a.id}`"
          >
            <input
              v-if="a.proposee"
              type="checkbox"
              :checked="a.garde"
              :aria-label="a.libelle"
              :data-testid="`garder-${a.id}`"
              @change="basculerAction(a.id)"
            >
            <span class="lib">{{ a.libelle }}</span>
            <span class="qui">{{ nom(a.responsable) }}</span>
            <span class="quand">{{ formaterDate(a.echeance) }}</span>
            <button
              v-if="!a.id.startsWith('auto-')"
              type="button"
              class="petit"
              :aria-label="`${t('geste_decision.rendre.retirer')} : ${a.libelle}`"
              @click="retirerAction(a.id)"
            >
              {{ t('geste_decision.symbole.croix') }}
            </button>
          </li>
        </ul>
        <form
          class="ajout"
          @submit.prevent="ajouter"
        >
          <input
            v-model="nouvelle"
            type="text"
            class="champ"
            :aria-label="t('geste_decision.rendre.ajouter_label')"
            :placeholder="t('geste_decision.rendre.ajouter')"
            data-testid="nouvelle-action"
          >
          <button
            type="submit"
            class="petit"
            :disabled="nouvelle.trim() === ''"
          >
            {{ t('geste_decision.rendre.ajouter_bouton') }}
          </button>
        </form>
        <p class="aide">
          {{ t('geste_decision.rendre.ajouter_aide') }}
        </p>
      </div>
    </div>
    <div
      v-if="partiel"
      class="accorde"
      data-testid="montant-accorde"
    >
      <p class="aide">
        {{ t('geste_decision.rendre.accorde_aide') }}
      </p>
      <label>{{ t('geste_decision.rendre.accorde_capex') }}
        <input
          v-model.number="accordeCapexK"
          type="number"
          min="0"
          class="champ"
          data-testid="accorde-capex"
          :aria-invalid="manquant && accordeManquant"
        ></label>
      <label>{{ t('geste_decision.rendre.accorde_opex') }}
        <input
          v-model.number="accordeOpexK"
          type="number"
          min="0"
          class="champ"
          data-testid="accorde-opex"
          :aria-invalid="manquant && accordeManquant"
        ></label>
      <p
        v-if="manquant && accordeManquant"
        class="aide"
        role="alert"
      >
        {{ t('geste_decision.rendre.accorde_requis') }}
      </p>
    </div>
    <p
      class="aide"
      role="status"
      data-testid="rendre-recap"
    >
      {{ recapitulatif === '' ? t('geste_decision.rendre.recap_vide') : recapitulatif }}
    </p>
    <MessageErreur :message="erreur" />
    <div class="pied">
      <button
        v-if="seance"
        type="button"
        :disabled="envoi"
        @click="retirerSeance"
      >
        {{ t('geste_decision.rendre.retirer_seance') }}
      </button>
      <button
        type="button"
        class="principal"
        :disabled="envoi || !peutRendre || !issueChoisie || (option === null && !(adr && issue === 'refuser'))"
        data-testid="rendre-valider"
        @click="rendre"
      >
        {{ t('geste_decision.rendre.valider') }}
      </button>
      <span
        v-if="peutRendre && option === null && !(adr && issue === 'refuser')"
        class="aide"
        role="status"
        data-testid="rendre-raison"
      >{{ t('geste_decision.rendre.aucune_option') }}</span>
    </div>
  </section>
</template>

<style scoped>
.bandeau { padding: 0.9rem 1.1rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-attente) 7%, var(--surface)); display: grid; gap: 0.7rem; }
@media (max-width: 56.25rem) { .bandeau { grid-template-columns: minmax(0, 1fr); } }
.entete { display: flex; gap: 0.8rem; align-items: baseline; flex-wrap: wrap; }
h2 { margin: 0; font-size: 1rem; }
h3 { margin: 0.3rem 0 0; font-size: 0.9375rem; }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; }
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr)); gap: 0.8rem; align-items: start; }
.champ { display: block; width: 100%; padding: 0.4rem 0.6rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); font: inherit; color: var(--texte); }
.cs { padding: 0.6rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); display: grid; gap: 0.35rem; }
@media (max-width: 56.25rem) { .cs { grid-template-columns: minmax(0, 1fr); } }
.t { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 700; color: var(--texte-secondaire); }
.coche { display: flex; gap: 0.4rem; align-items: center; }
.ia { color: var(--statut-nuance); }
.actions { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .actions { grid-template-columns: minmax(0, 1fr); } }
.actions li { display: grid; grid-template-columns: 1fr auto auto auto; gap: 0.6rem; align-items: baseline; padding: 0.2rem 0; border-bottom: 1px dashed var(--bordure); }
.actions li.ia .qui { color: var(--statut-nuance); }
.actions li.ia { grid-template-columns: auto 1fr auto auto auto; }
.qui, .quand { white-space: nowrap; font-size: 0.875rem; }
.ajout { display: flex; gap: 0.4rem; }
.alerte { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.875rem; }
.auto-adr { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.2rem; }
@media (max-width: 56.25rem) { .auto-adr { grid-template-columns: minmax(0, 1fr); } }
.issues { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
.issues .choisie { border: 2px solid var(--texte); font-weight: 600; }
.accorde { display: flex; gap: 1rem; align-items: flex-end; flex-wrap: wrap; margin: 0.6rem 0; }
.accorde label { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.875rem; }
.pied { display: flex; gap: 0.6rem; justify-content: flex-end; flex-wrap: wrap; }
button { font: inherit; padding: 0.35rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
button.petit { padding: 0.1rem 0.5rem; font-size: 0.8125rem; }
button.principal { background: var(--statut-attente); border-color: var(--statut-attente); color: var(--couleur-sur-statut); font-weight: 600; }
</style>
