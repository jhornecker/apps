<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BilanEtapeApi, PrealableApi, SignalSaisieApi } from '~/utils/chat'
import { raisonEchec, texteSignal as texteDuSignal, type FormateurSaisie } from '~/utils/saisie'

/**
 * Pied commun des cartes de saisie (UX-E13-L1 et L2) : alertes (elles ne bloquent pas), informations, écritures préalables, bilan par étape, puis
 * « Oui » et « Corriger ». Tout vient du serveur ; « Corriger » n'appelle rien : il rend le focus à la saisie (la correction se dit dans le chat).
 * `libelleOui` est le texte déjà traduit du bouton (« enregistrer » ou « créer », avec ou sans « quand même »).
 */
const props = defineProps<{
  alertes: readonly SignalSaisieApi[]
  infos: readonly SignalSaisieApi[]
  prealables: readonly PrealableApi[]
  /** Informations déjà traduites que la carte ajoute à celles du serveur (ce que la source ne dit pas). */
  notes?: readonly string[]
  bilan: readonly BilanEtapeApi[]
  enAttente: boolean
  occupe: boolean
  libelleOui: string
  /** Type de l'objet de la carte (espace des statuts et des codes des paramètres) et identifiant de la proposition (id d'aide unique par carte). */
  type: string
  identifiant: string
}>()
const emit = defineEmits<{ confirmer: []; corriger: [] }>()
const { t, te, n, d } = useI18n()
const { libelle, charger } = useParametrage()
const aide = ref(false)
const f = computed<FormateurSaisie>(() => ({ t: (c, p) => t(c, p ?? {}), te, n, d, portefeuille: libelle }))

const texteSignal = (s: SignalSaisieApi): string => texteDuSignal(s, props.type, f.value)
const idAide = computed(() => `aide-corriger-${props.identifiant}`)
const textePrealable = (p: PrealableApi): string => t(`chat.prealable.${p.genre}`, { libelle: p.libelle, code: p.code })
const lignesBilan = computed(() => props.bilan.map((b) => ({
  commande: te(`chat.bilan.commande.${b.commande}`) ? t(`chat.bilan.commande.${b.commande}`) : te(`historique.action.${b.commande}`) ? t(`historique.action.${b.commande}`) : b.commande,
  statut: b.statut,
  texte: t(`chat.modification.bilan.${b.statut}`, { raison: raisonEchec(b.erreur, f.value) }),
})))
const corriger = (): void => {
  aide.value = true
  emit('corriger')
}
onMounted(() => {
  const signaux = [...props.alertes, ...props.infos]
  if (props.prealables.length > 0 || signaux.some((s) => 'portefeuille' in s.parametres || s.parametres['champ'] === 'portefeuille')) void charger()
})
</script>

<template>
  <ul
    v-if="alertes.length > 0"
    class="alertes"
    :aria-label="t('chat.modification.alertes')"
  >
    <li
      v-for="(s, i) in alertes"
      :key="`a${i}`"
    >
      {{ texteSignal(s) }}
    </li>
  </ul>
  <ul
    v-if="infos.length > 0 || prealables.length > 0 || (notes?.length ?? 0) > 0"
    class="infos"
    :aria-label="t('chat.modification.infos')"
  >
    <li
      v-for="(p, i) in prealables"
      :key="`p${i}`"
      class="prealable"
    >
      {{ textePrealable(p) }}
    </li>
    <li
      v-for="(s, i) in infos"
      :key="`i${i}`"
    >
      {{ texteSignal(s) }}
    </li>
    <li
      v-for="(x, i) in notes ?? []"
      :key="`n${i}`"
    >
      {{ x }}
    </li>
  </ul>
  <ul
    v-if="lignesBilan.length > 0"
    class="bilan"
  >
    <li
      v-for="(b, i) in lignesBilan"
      :key="i"
      :class="b.statut"
    >
      <strong>{{ b.commande }}</strong> {{ t('budget.symbole.point') }} {{ b.texte }}
    </li>
  </ul>
  <div
    v-if="enAttente"
    class="actions"
  >
    <button
      type="button"
      class="principal"
      :disabled="occupe"
      @click="emit('confirmer')"
    >
      {{ occupe ? t('chat.synthese.en_cours') : libelleOui }}
    </button>
    <button
      type="button"
      :disabled="occupe"
      :aria-describedby="aide ? idAide : undefined"
      @click="corriger"
    >
      {{ t('chat.modification.corriger') }}
    </button>
    <span
      v-if="aide"
      :id="idAide"
      class="note"
    >{{ t('chat.modification.corriger_aide') }}</span>
  </div>
</template>

<style scoped>
.alertes, .infos, .bilan { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; font-size: 0.8rem; }
@media (max-width: 56.25rem) { .alertes, .infos, .bilan { grid-template-columns: minmax(0, 1fr); } }
.alertes li { padding: 0.3rem 0.55rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); }
.infos li { color: var(--texte-secondaire); }
.infos li.prealable { color: var(--texte); }
.bilan li { padding: 0.3rem 0.55rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); }
.bilan li.echec { background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); border-color: color-mix(in srgb, var(--statut-ecart) 35%, var(--bordure)); }
.bilan li.appliquee { border-color: color-mix(in srgb, var(--statut-conforme) 45%, var(--bordure)); }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; padding-top: 0.45rem; border-top: 1px solid var(--bordure); }
.actions button { font: inherit; font-size: 0.88rem; padding: 0.4rem 0.95rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.actions button.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); font-weight: 600; }
.actions button:disabled { opacity: 0.55; cursor: not-allowed; }
.actions button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.note { align-self: center; font-size: 0.76rem; color: var(--texte-secondaire); }
</style>
