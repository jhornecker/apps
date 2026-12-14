<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import { useApiObjets } from '~/api/objets'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { actionsProposees, ajouterJours, comprendreAction, nomLisible, type OptionGeste } from '~/utils/geste-decision'
import type { FicheVue } from '~/utils/fiches/types'
import { nomAffiche } from '~/utils/personnes'

/**
 * « Rendre la décision » et ses suites (UX-E27-F03, PNG `fiche-decision`). À gauche, ce que Cadre appliquerait tout seul (SIMULÉ : affiché, jamais écrit ; décocher une ligne la
 * passe « à la main ») ; à droite, les actions « à faire à la main » proposées par l'assistant (SIMULÉ) : on les garde ou on les retire, on en ajoute une par une phrase dont
 * Cadre tire qui et quand. Ce qui est VRAIMENT écrit : les actions gardées (`gererTacheAdr`) puis la décision (`deciderAdr`, issue « accepte », l'option retenue dans le motif).
 */
type Action = { id: string; libelle: string; responsable: string; echeance: string; garde: boolean; proposee: boolean }
const props = defineProps<{ fiche: FicheVue; option: OptionGeste | null; peutRendre: boolean; /** Séance dont l'ordre du jour est validé : la décision y est rendue ; sinon, hors séance. */ seance: string | undefined; seanceValidee: boolean }>()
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
  return typeof d === 'object' && d !== null && typeof (d as { annuaire?: unknown }).annuaire === 'string' ? (d as { annuaire: string }).annuaire : 'c.bernard'
})
const personnes = computed(() => {
  const ids = new Set<string>([decideurId.value, 'k.leroy', 'a.durand', ...Object.keys(props.fiche.noms ?? {})])
  return [...ids].map((id) => ({ id, nom: nomAffiche(props.fiche.noms, id) }))
})
/** Nom de l'annuaire, sinon l'identifiant lisible (`k.leroy` → « K. Leroy »). */
const nom = (id: string): string => props.fiche.noms?.[id]?.nom ?? nomLisible(id)

// --- Suites : ce que Cadre fait seul (décochable) et ce qui reste à la main ---
const decochees = ref<string[]>([])
const actions = ref<Action[]>([])
let suivant = 0
const proposer = (): void => {
  decochees.value = []
  actions.value = props.option === null ? [] : actionsProposees(props.option.code).map((a) => ({
    id: `${a.id}-${suivant++}`, libelle: t(`geste_decision.action.${a.cle}`), responsable: a.responsable, echeance: ajouterJours(aujourdhui, a.delaiJours), garde: true, proposee: true,
  }))
  motif.value = ''
  manquant.value = false
}
watch(() => props.option?.id, proposer, { immediate: true })
const basculer = (k: string): void => {
  const present = decochees.value.includes(k)
  decochees.value = present ? decochees.value.filter((x) => x !== k) : [...decochees.value, k]
}
/** Une ligne décochée devient une action à la main (même phrase, à la charge du décideur). */
const aLaMain = computed<Action[]>(() => [
  ...decochees.value.map((k) => ({ id: `auto-${k}`, libelle: t(`geste_decision.auto.${k}`), responsable: decideurId.value, echeance: ajouterJours(aujourdhui, 30), garde: true, proposee: false })),
  ...actions.value.filter((a) => a.garde),
])
const retirerAction = (id: string): void => { actions.value = actions.value.filter((a) => a.id !== id) }
const nouvelle = ref('')
const ajouter = (): void => {
  if (nouvelle.value.trim() === '') return
  const c = comprendreAction(nouvelle.value, aujourdhui, personnes.value)
  actions.value = [...actions.value, { id: `N-${suivant++}`, libelle: c.libelle, responsable: c.responsable ?? decideurId.value, echeance: c.echeance ?? ajouterJours(aujourdhui, 30), garde: true, proposee: false }]
  nouvelle.value = ''
}
const { date: formaterDate } = useFormat()

// --- Écritures réelles ---
const exigeMotif = computed(() => props.option?.code === 'assumer')
const ecrireTaches = async (liste: readonly Action[]): Promise<void> => {
  for (const a of liste) {
    await api.executerCommande('gererTacheAdr', { adr: props.fiche.id, operation: 'ajouter', tache: { libelle: a.libelle, responsable: { annuaire: a.responsable }, echeance: a.echeance } })
  }
}
const base = (): Record<string, unknown> => ({ id: props.fiche.id, ...(props.seance === undefined || !props.seanceValidee ? {} : { revue: props.seance }) })
const rendre = async (): Promise<void> => {
  manquant.value = false
  if (props.option === null) return
  if (exigeMotif.value && motif.value.trim() === '') { manquant.value = true; return }
  const texte = `${t('geste_decision.rendre.option')} : ${props.option.phrase}.${motif.value.trim() === '' ? '' : ` ${motif.value.trim()}`}`
  const ok = await executer(async () => {
    // La décision d'abord : si elle est refusée, aucune action n'est créée (un nouvel essai ne doublerait rien).
    await api.executerCommande('deciderAdr', { ...base(), issue: 'accepte', motif: texte })
    await ecrireTaches(aLaMain.value)
  })
  if (ok) emit('rendue')
}
const ajourner = async (): Promise<void> => {
  const ok = await executer(() => api.executerCommande('deciderAdr', {
    ...base(), issue: 'reporte', motif: motif.value.trim() === '' ? t('geste_decision.rendre.ajourner') : motif.value.trim(),
    taches: [{ libelle: t('geste_decision.rendre.ajourner'), responsable: { annuaire: decideurId.value }, echeance: ajouterJours(aujourdhui, 14) }],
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
    <div class="deux">
      <div>
        <span class="aide">{{ t('geste_decision.rendre.option') }}</span>
        <div class="champ">
          <template v-if="option">
            <b>{{ option.phrase }}</b> · {{ t('geste_decision.rendre.reprise') }}
          </template>
          <template v-else>
            {{ t('geste_decision.rendre.aucune_option') }}
          </template>
        </div>
      </div>
      <label>
        <span class="aide">{{ t('geste_decision.rendre.motif') }}</span>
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
        >{{ t('geste_decision.rendre.motif_requis') }}</span>
      </label>
    </div>
    <h3>{{ t('geste_decision.rendre.suites') }}</h3>
    <div class="deux">
      <div class="cs gris">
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
          <span
            v-if="actions.some((a) => a.proposee)"
            class="ia"
          >{{ t('geste_decision.rendre.propose_n', { n: actions.filter((a) => a.proposee).length }, actions.filter((a) => a.proposee).length) }}</span></span>
        <ul class="actions">
          <li
            v-for="a in aLaMain"
            :key="a.id"
            :class="{ ia: a.proposee }"
            :data-testid="`action-${a.id}`"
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
    <MessageErreur :message="erreur" />
    <div class="pied">
      <button
        type="button"
        :disabled="envoi || !peutRendre"
        @click="ajourner"
      >
        {{ t('geste_decision.rendre.ajourner') }}
      </button>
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
        :disabled="envoi || !peutRendre || option === null"
        data-testid="rendre-valider"
        @click="rendre"
      >
        {{ t('geste_decision.rendre.valider') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.bandeau { padding: 0.9rem 1.1rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-attente) 7%, var(--surface)); display: grid; gap: 0.7rem; }
.entete { display: flex; gap: 0.8rem; align-items: baseline; flex-wrap: wrap; }
h2 { margin: 0; font-size: 1rem; }
h3 { margin: 0.3rem 0 0; font-size: 0.9375rem; }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; }
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); gap: 0.8rem; align-items: start; }
.champ { display: block; width: 100%; padding: 0.4rem 0.6rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); font: inherit; color: var(--texte); }
.cs { padding: 0.6rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); display: grid; gap: 0.35rem; }
.t { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 700; color: var(--texte-secondaire); }
.coche { display: flex; gap: 0.4rem; align-items: center; }
.ia { color: var(--statut-nuance); }
span.ia { text-transform: none; letter-spacing: 0; font-weight: 500; margin-left: 0.4rem; background: color-mix(in srgb, var(--statut-nuance) 12%, var(--surface)); border-radius: 999px; padding: 0 0.5rem; }
.actions { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; }
.actions li { display: grid; grid-template-columns: 1fr auto auto auto; gap: 0.6rem; align-items: baseline; padding: 0.2rem 0; border-bottom: 1px dashed var(--bordure); }
.actions li.ia .qui { color: var(--statut-nuance); }
.qui, .quand { white-space: nowrap; font-size: 0.875rem; }
.ajout { display: flex; gap: 0.4rem; }
.alerte { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.875rem; }
.pied { display: flex; gap: 0.6rem; justify-content: flex-end; flex-wrap: wrap; }
button { font: inherit; padding: 0.35rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
button.petit { padding: 0.1rem 0.5rem; font-size: 0.8125rem; }
button.principal { background: var(--statut-attente); border-color: var(--statut-attente); color: var(--couleur-sur-statut); font-weight: 600; }
</style>
