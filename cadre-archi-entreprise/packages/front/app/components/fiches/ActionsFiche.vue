<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { actionsVisibles, type ActionConfig } from '~/utils/actions'
import type { ObjetApi } from '~/utils/fiches/types'
import { avecGestesDecision } from '~/utils/decision'
import type { ValidationApi } from '~/utils/validation'
import type { Geste } from '~/utils/notation'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import DialogueRouvrirPorte from '~/components/validation/DialogueRouvrirPorte.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useApiInstances } from '~/api/instances'
import { useGenerationFichier } from '~/composables/useGenerationFichier'
import { useEnvoi } from '~/composables/useEnvoi'
import { usePreparationPorte } from '~/composables/usePreparationPorte'

/** Actions du haut de fiche (modifier, changer d'état…) : celles que le rôle et l'état de l'objet permettent. */
const props = defineProps<{ objet: ObjetApi; modifiable?: readonly string[]; enEdition?: boolean; /** Geste « Rendre la décision » annoncé par le serveur (décision de revue) ; absent : aucune revue liée. */ rendreGeste?: Geste; /** Geste « Rouvrir » d'une porte rendue (rangé sous « Autres actions »). */ rouvrirGeste?: (Geste & { decision: string | null }) | undefined; /** Arbitrage : une option est choisie ; sinon « Rendre la décision » est grisé. */ optionChoisie?: boolean; /** Nombre d'options de la décision (E28) : « Proposer » reste grisé, avec sa raison, tant qu'il y en a moins de deux. */ nbOptions?: number }>()
const emit = defineEmits<{ change: []; modifier: []; ouvrir: [onglet: string]; rendre: [] }>()
const apiInstances = useApiInstances()
const proposition = useEnvoi({ generique: 'geste_decision.entete.erreur_proposer' })
const { t } = useI18n()
const { etat } = useSession()
const api = useApiObjets()
/** « Préparer la porte X » ouvre le parcours de préparation dans la Synthèse (UX-E40), plus l'onglet de gouvernance. */
const preparation = usePreparationPorte()
const { actives: extensions } = useExtensions()
const actions = computed(() => actionsVisibles(props.objet.type, props.objet, etat.value.roles, extensions.value))
/** « Modifier » : proposé quand le serveur annonce au moins un champ modifiable pour cet utilisateur et cet état. */
/** Pendant la modification, les autres actions (changer d'étape…) rechargeraient la fiche sous un formulaire ouvert : on les masque. */
const visibles = computed(() => (props.enEdition === true ? [] : actions.value))
const boutonModifier = ref<HTMLButtonElement | null>(null)
// Fin de l'édition (enregistrée ou annulée) : le focus revient au bouton « Modifier », d'où l'on est parti.
watch(
  () => props.enEdition,
  async (maintenant, avant) => {
    if (avant === true && maintenant !== true) {
      await nextTick()
      boutonModifier.value?.focus()
    }
  },
)
/**
 * Initiative (UX-E20) : un seul bouton principal, la prochaine action de gouvernance (« Préparer la porte B ») ; « Modifier » reste à côté et
 * le reste passe sous « Autres actions ». Les autres types gardent leurs boutons.
 */
const estInitiative = computed(() => props.objet.type === 'initiative')
/** Décision de porte (UX-E21) : même en-tête que l'initiative, bouton principal « Rendre la décision » tant qu'elle n'est pas tranchée. */
const decisionPorte = computed(() => props.objet.type === 'decision' && props.objet['typeDecision'] === 'porte')
/** Décision d'arbitrage : même en-tête que la porte ; « Rendre la décision » ouvre l'action de décision existante. */
const decisionArbitrage = computed(() => props.objet.type === 'decision' && props.objet['typeDecision'] === 'arbitrage')
const actionDecider = computed(() => (decisionArbitrage.value && props.objet['arbitrage'] == null && (props.objet.statut === 'brouillon' || props.objet.statut === 'soumise') ? visibles.value.find((a) => a.commande === 'deciderAdr') : undefined))
/** Fiche unique (UX-E27-F04) : sur tous les objets, au plus un bouton plein, « Modifier », puis « Autres actions » qui contient le reste. */
const groupee = computed(() => true)
/** Arbitrage à rendre (UX-E29) : le bouton plein « Rendre la décision » est dans l'en-tête et mène au bloc de décision du bas de la fiche. */
const arbitrageARendre = computed(() => decisionArbitrage.value && props.objet['arbitrage'] != null && (props.objet.statut === 'brouillon' || props.objet.statut === 'soumise'))
const versRendreArbitrage = (): void => {
  if (props.optionChoisie === false) return document.querySelector('[data-testid="rendre-decision"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
const ouverteDecision = computed(() => decisionPorte.value && props.rendreGeste !== undefined && (props.objet.statut === 'brouillon' || props.objet.statut === 'soumise'))
/**
 * En-tête commun des décisions (porte, arbitrage, ADR ; PNG `dec-025-etats`) : brouillon = « Proposer » plein et « Rendre la décision » grisé (« Proposez d'abord le dossier ») ;
 * proposée = « Rendre la décision » actif ; rendue = ni Proposer, ni Rendre, ni Modifier (« Rouvrir » passe sous « Autres actions »).
 */
const decisionDeGouvernance = computed(() => props.objet.type === 'decision' && ['porte', 'arbitrage', 'adr'].includes(String(props.objet['typeDecision'])))
const decisionRendue = computed(() => decisionDeGouvernance.value && (props.objet.statut === 'acceptee' || props.objet.statut === 'rejetee'))
const decisionBrouillon = computed(() => decisionDeGouvernance.value && props.objet.statut === 'brouillon')
const decisionSoumise = computed(() => decisionDeGouvernance.value && props.objet.statut === 'soumise')
const manqueOptions = computed(() => props.nbOptions !== undefined && props.nbOptions < 2)
const proposer = async (): Promise<void> => { if (await proposition.executer(() => apiInstances.soumettreDecision({ id: props.objet.id }))) emit('change') }
const dialogueRouvrir = ref(false)
const rouverte = (): void => { dialogueRouvrir.value = false; emit('change') }
const prochaine = ref<'a' | 'b' | undefined>(undefined)
const chargerProchaine = async (): Promise<void> => {
  if (!estInitiative.value) return
  try {
    const v: ValidationApi = await api.lireValidation({ id: props.objet.id })
    prochaine.value = v.gouvernance.prochaine?.porte
  } catch {
    prochaine.value = undefined
  }
}
onMounted(chargerProchaine)
watch(() => [props.objet.id, props.objet.statut], () => { void chargerProchaine() })
const menuOuvert = ref(false)
const choisir = (a: ActionConfig): void => { menuOuvert.value = false; void ouvrir(a) }
const peutModifier = computed(() => (props.modifiable?.length ?? 0) > 0 && props.enEdition !== true && !decisionRendue.value)
const ouverte = ref<ActionConfig | undefined>(undefined)
/** Décider : le formulaire porte les gestes annoncés par le serveur (UX-E08-F02, RG-VPB-06) ; s'ils manquent, le serveur refusera à l'envoi. */
const ouvrir = async (a: ActionConfig): Promise<void> => {
  if (a.commande !== 'deciderAdr') {
    ouverte.value = a
    return
  }
  try {
    ouverte.value = avecGestesDecision(a, await api.lireGestesDecision({ id: props.objet.id }))
  } catch {
    ouverte.value = a
  }
}
/** Résultat de « Rédiger un ADR avec l'assistant » : l'ADR créé, et si le gabarit a remplacé la rédaction. */
const retour = ref<{ id: string; degrade: boolean } | undefined>(undefined)
/** Résultat de « Générer la slide de décision » et « Générer le pack » : téléchargé tout de suite (composable commun), joint à la fiche, et dit. */
const generation = useGenerationFichier()
const piece = generation.piece
const fait = (resultat?: unknown): void => {
  const r = resultat as { adr?: { id?: unknown }; degrade?: unknown } | undefined
  retour.value = typeof r?.adr?.id === 'string' ? { id: r.adr.id, degrade: r.degrade === true } : undefined
  void generation.recevoir(props.objet.id, resultat)
  ouverte.value = undefined
  emit('change')
}
</script>

<template>
  <div
    v-if="!enEdition || peutModifier"
    class="actions"
    role="group"
    :aria-label="t('action.actions')"
  >
    <NuxtLink
      v-if="estInitiative && prochaine !== undefined && !enEdition"
      class="bouton principal"
      data-testid="action-principale"
      :to="preparation.lien(prochaine)"
    >
      {{ t('action.preparer_porte', { porte: prochaine.toUpperCase() }) }}
    </NuxtLink>
    <button
      v-if="decisionBrouillon && !enEdition"
      type="button"
      class="principal"
      :class="{ grise: manqueOptions }"
      :disabled="proposition.envoi.value || manqueOptions"
      :title="manqueOptions ? t('geste_decision.entete.deux_options') : undefined"
      data-testid="proposer-decision"
      @click="proposer"
    >
      {{ t('geste_decision.entete.proposer') }}
    </button>
    <span
      v-if="decisionBrouillon && !enEdition && manqueOptions"
      class="raison"
      data-testid="proposer-raison"
    >{{ t('geste_decision.entete.deux_options') }}</span>
    <BoutonGeste
      v-if="ouverteDecision && decisionSoumise && rendreGeste && !enEdition"
      :geste="rendreGeste"
      :libelle="t('revue.decision.rendre')"
      principal
      class="decision-rendre"
      data-testid="action-principale"
      @clic="emit('rendre')"
    />
    <button
      v-if="arbitrageARendre && decisionSoumise && !enEdition"
      type="button"
      class="principal decision-rendre"
      :class="{ grise: optionChoisie === false }"
      :aria-disabled="optionChoisie === false"
      :title="optionChoisie === false ? t('geste_decision.entete.choisir_option') : undefined"
      data-testid="action-principale"
      @click="versRendreArbitrage"
    >
      {{ t('revue.decision.rendre') }}
    </button>
    <button
      v-if="actionDecider && decisionSoumise && !enEdition"
      type="button"
      class="principal decision-rendre"
      data-testid="action-principale"
      @click="ouvrir(actionDecider)"
    >
      {{ t('revue.decision.rendre') }}
    </button>
    <button
      v-if="decisionSoumise && objet['typeDecision'] === 'adr' && !enEdition"
      type="button"
      class="principal decision-rendre"
      data-testid="action-principale"
      @click="versRendreArbitrage"
    >
      {{ t('revue.decision.rendre') }}
    </button>
    <button
      v-if="peutModifier"
      ref="boutonModifier"
      type="button"
      class="modifier"
      @click="emit('modifier')"
    >
      {{ t('edition.bouton') }}
    </button>
    <div
      v-if="groupee && !enEdition"
      class="autres"
    >
      <button
        type="button"
        aria-haspopup="true"
        :aria-expanded="menuOuvert"
        data-testid="autres-actions"
        @click="menuOuvert = !menuOuvert"
      >
        {{ t('action.autres') }}
      </button>
      <ul
        v-if="menuOuvert"
        class="menu"
      >
        <li
          v-for="a in visibles.filter((x) => x !== actionDecider)"
          :key="a.cle"
        >
          <button
            type="button"
            @click="choisir(a)"
          >
            {{ t(`action.titre.${a.cle}`) }}
          </button>
        </li>
        <li v-if="decisionRendue && rouvrirGeste && rouvrirGeste.decision !== null">
          <BoutonGeste
            :geste="rouvrirGeste"
            :libelle="t('revue.porte_b.rouvrir')"
            @clic="menuOuvert = false; dialogueRouvrir = true"
          />
        </li>
        <li
          v-if="$slots['autres']"
          class="autres-slot"
        >
          <slot name="autres" />
        </li>
        <li
          v-if="visibles.filter((x) => x !== actionDecider).length === 0 && !$slots['autres']"
          class="aucune"
        >
          {{ t('action.aucune_autre') }}
        </li>
      </ul>
    </div>
    <template v-else-if="!groupee">
      <button
        v-for="a in visibles"
        :key="a.cle"
        type="button"
        @click="ouvrir(a)"
      >
        {{ t(`action.titre.${a.cle}`) }}
      </button>
    </template>
    <MessageErreur :message="proposition.erreur.value" />
    <DialogueRouvrirPorte
      v-if="dialogueRouvrir && rouvrirGeste && rouvrirGeste.decision !== null"
      :decision="rouvrirGeste.decision"
      @ferme="dialogueRouvrir = false"
      @rouverte="rouverte"
    />
    <FormulaireCommande
      v-if="ouverte"
      :key="ouverte.cle"
      :action="ouverte"
      :id-objet="objet.id"
      @fait="fait"
      @ferme="ouverte = undefined"
    />
    <p
      v-if="retour"
      role="status"
      class="retour"
    >
      {{ t(retour.degrade ? 'action.adr_gabarit' : 'action.adr_genere') }}
      <IdLink :id="retour.id" />
    </p>
    <p
      v-if="piece"
      role="status"
      class="retour"
      data-testid="piece-generee"
    >
      {{ generation.info.value || t('action.piece_generee') }}
      <a :href="piece.href">{{ piece.nom }}</a>
    </p>
  </div>
</template>

<style scoped>
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
.bouton.principal { text-decoration: none; }
.principal:hover { color: var(--couleur-sur-accent); opacity: 0.9; }
.autres { position: relative; }
.raison { font-size: 0.8125rem; color: var(--texte-secondaire); align-self: center; }
.grise { opacity: 0.55; cursor: not-allowed; }
.grise:hover { border-color: var(--bordure); color: var(--texte); }
.decision-rendre { background: var(--geste-decision); border-color: var(--geste-decision); color: var(--couleur-sur-statut); }
.decision-rendre:hover { background: var(--geste-decision); color: var(--couleur-sur-statut); opacity: 0.9; }
.menu { position: absolute; z-index: 5; top: 100%; right: 0; margin: 0.25rem 0 0; padding: 0.25rem; list-style: none; min-width: 14rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); box-shadow: 0 4px 14px rgb(0 0 0 / 12%); }
.menu button { width: 100%; text-align: left; border: 0; }
.aucune { padding: 0.35rem 0.9rem; color: var(--texte-secondaire); }
.autres-slot { padding: 0.25rem; }
.retour { flex-basis: 100%; margin: 0; color: var(--texte-secondaire); }
button { font: inherit; padding: 0.35rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
button:hover { border-color: var(--couleur-accent); color: var(--couleur-accent); }
</style>
