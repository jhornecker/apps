<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { actionsVisibles, type ActionConfig } from '~/utils/actions'
import type { ObjetApi } from '~/utils/fiches/types'
import { avecGestesDecision, type GestesDecisionApi } from '~/utils/decision'

/** Actions du haut de fiche (modifier, changer d'état…) : celles que le rôle et l'état de l'objet permettent. */
const props = defineProps<{ objet: ObjetApi; modifiable?: readonly string[]; enEdition?: boolean }>()
const emit = defineEmits<{ change: []; modifier: [] }>()
const { t } = useI18n()
const { etat } = useSession()
const api = useApi()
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
const peutModifier = computed(() => (props.modifiable?.length ?? 0) > 0 && props.enEdition !== true)
const ouverte = ref<ActionConfig | undefined>(undefined)
/** Décider : le formulaire porte les gestes annoncés par le serveur (UX-E08-F02, RG-VPB-06) ; s'ils manquent, le serveur refusera à l'envoi. */
const ouvrir = async (a: ActionConfig): Promise<void> => {
  if (a.commande !== 'deciderAdr') {
    ouverte.value = a
    return
  }
  try {
    ouverte.value = avecGestesDecision(a, await api.lire<GestesDecisionApi>(`objets/${encodeURIComponent(props.objet.id)}/decision/gestes`))
  } catch {
    ouverte.value = a
  }
}
/** Résultat de « Rédiger un ADR avec l'assistant » : l'ADR créé, et si le gabarit a remplacé la rédaction. */
const retour = ref<{ id: string; degrade: boolean } | undefined>(undefined)
const fait = (resultat?: unknown): void => {
  const r = resultat as { adr?: { id?: unknown }; degrade?: unknown } | undefined
  retour.value = typeof r?.adr?.id === 'string' ? { id: r.adr.id, degrade: r.degrade === true } : undefined
  ouverte.value = undefined
  emit('change')
}
</script>

<template>
  <div
    v-if="visibles.length > 0 || peutModifier"
    class="actions"
    role="group"
    :aria-label="t('action.actions')"
  >
    <button
      v-if="peutModifier"
      ref="boutonModifier"
      type="button"
      class="modifier"
      @click="emit('modifier')"
    >
      {{ t('edition.bouton') }}
    </button>
    <button
      v-for="a in visibles"
      :key="a.cle"
      type="button"
      @click="ouvrir(a)"
    >
      {{ t(`action.titre.${a.cle}`) }}
    </button>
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
  </div>
</template>

<style scoped>
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.retour { flex-basis: 100%; margin: 0; color: var(--texte-secondaire); }
button { font: inherit; padding: 0.35rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
button:hover { border-color: var(--couleur-accent); color: var(--couleur-accent); }
</style>
