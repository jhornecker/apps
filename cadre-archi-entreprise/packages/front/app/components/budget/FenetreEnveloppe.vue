<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import LignesEnveloppe from '~/components/budget/LignesEnveloppe.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneEnveloppeApi } from '~/utils/budget'
import { DELAI_APERCU_EQUIPES, type ApercuEcartEquipesApi, type LigneEcartEquipesApi } from '~/utils/equipes'

/**
 * Fenêtre de fixation de l'enveloppe d'un portefeuille pour la campagne (le stylo ou le « + » à côté du montant). Elle rappelle le staffing
 * prévu (€ et ETP) et montre le voyant vert, rouge ou gris au fil de la saisie. Tout vient du serveur : à l'ouverture, la ligne de l'enveloppe
 * enregistrée (`GET /equipes/ecart`) ; pendant la frappe, l'aperçu `GET /equipes/ecart/apercu` (rien n'est stocké, la dernière réponse gagne).
 * L'enregistrement passe par la commande de l'exercice (le serveur valide).
 */
const props = defineProps<{
  libelle: string; enveloppe: number | null; ligne: LigneEcartEquipesApi | undefined; trimestre: string
  /** Ligne « campagne » sous le titre (ex. Campagne annuelle 2027). */
  campagne?: string | undefined
  /** Enveloppe globale (même fenêtre) : somme déjà répartie sur les portefeuilles et disponible pour les nouvelles demandes, en euros, tels que le serveur les donne. */
  globale?: { reparti: number; disponible: number | null } | undefined
  /** UX-E04-F21 : option de ventilation activée, l'enveloppe se saisit en lignes ; le total est celui du serveur (euros). Chaque geste est annoncé (`lignes`) et envoyé par l'appelant. */
  ventilation?: { lignes: readonly LigneEnveloppeApi[]; total: number | null; modifiable: boolean } | undefined
}>()
const emit = defineEmits<{ valider: [euros: number | null]; lignes: [liste: readonly LigneEnveloppeApi[]]; equipes: []; ferme: [] }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
const saisie = ref(props.enveloppe === null ? '' : String(props.enveloppe))
/** Saisie en euros, espaces de groupement retirés (« 1 200 000 ») ; le montant envoyé est arrondi à l'euro. */
const brute = computed(() => saisie.value.replace(/[\s\u00a0\u202f]/g, ''))
const invalide = computed(() => brute.value !== '' && !/^\d{1,12}([.,]\d{1,2})?$/.test(brute.value))
const montant = computed<number | null>(() => (brute.value === '' || invalide.value ? null : Math.round(Number(brute.value.replace(',', '.')))))
const api = props.globale === undefined ? useApiParametrage() : undefined
/** Aperçu du serveur pour la saisie en cours ; nul tant qu'il n'a pas répondu (la ligne enregistrée fait foi). */
const apercu = ref<ApercuEcartEquipesApi | null>(null)
let demande = ''
let minuteur: ReturnType<typeof setTimeout> | undefined
const demander = async (requete: string): Promise<void> => {
  if (api === undefined) return
  demande = requete
  try {
    const r = await api.lireApercuEcartEquipes({ requete })
    if (requete === demande) apercu.value = r
  } catch {
    if (requete === demande) apercu.value = null
  }
}
watch(montant, (valeur) => {
  const code = props.ligne?.portefeuille
  if (code === undefined || api === undefined) return
  const parametres = new URLSearchParams({ trimestre: props.trimestre, portefeuille: code, ...(valeur === null ? {} : { enveloppe: String(Math.round(valeur)) }) })
  if (minuteur !== undefined) clearTimeout(minuteur)
  minuteur = setTimeout(() => void demander(parametres.toString()), DELAI_APERCU_EQUIPES)
})
onBeforeUnmount(() => { if (minuteur !== undefined) clearTimeout(minuteur) })
const ligneVue = computed(() => apercu.value?.ligne ?? props.ligne)
const cout = computed(() => ligneVue.value?.coutTrimestre ?? null)
/** Voyant servi : vert, rouge ou gris (enveloppe ou coût absent). Avant tout aperçu, celui de l'enveloppe enregistrée. */
const voyant = computed<'vert' | 'rouge' | 'gris'>(() => {
  if (apercu.value !== null) return apercu.value.voyant
  const ecart = props.ligne?.ecart ?? null
  return ecart === null ? 'gris' : ecart >= 0 ? 'vert' : 'rouge'
})
const ecartK = computed(() => (ligneVue.value?.ecart == null ? null : Math.abs(ligneVue.value.ecart)))
const trimestreTexte = computed(() => props.trimestre.split('-').toReversed().join(' '))
/** Badge de l'état de la saisie : à l'ouverture (valeur enregistrée), en saisie (modifiée), rien saisi. */
const badge = computed<'ouverture' | 'saisie' | 'vide'>(() => {
  if (saisie.value.trim() === (props.enveloppe === null ? '' : String(props.enveloppe))) return props.enveloppe === null ? 'vide' : 'ouverture'
  return 'saisie'
})
const reste = computed(() => (props.globale === undefined || montant.value === null ? null : montant.value - props.globale.reparti))
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const valider = (): void => {
  if (props.ventilation !== undefined) {
    emit('ferme')
    return
  }
  if (invalide.value) return
  emit('valider', montant.value)
  emit('ferme')
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="globale ? t('budget.exercice_budgetaire.fenetre.titre_globale') : t('budget.exercice_budgetaire.fenetre.titre', { portefeuille: libelle })"
    variante="simple"
    soumettre
    @soumet="valider"
    @ferme="emit('ferme')"
  >
    <p class="aide">
      <span
        class="badge"
        :class="`badge--${badge}`"
        data-testid="badge-saisie"
      >{{ t(`budget.exercice_budgetaire.fenetre.badge_${badge}`) }}</span>
      <template v-if="campagne">
        {{ campagne }}
      </template>
    </p>
    <LignesEnveloppe
      v-if="ventilation"
      :lignes="ventilation.lignes"
      :total="ventilation.total"
      :modifiable="ventilation.modifiable"
      :nom="libelle"
      @changer="(liste) => emit('lignes', liste)"
    />
    <label
      v-else
      class="champ"
    >
      <span>{{ globale ? t('budget.exercice_budgetaire.fenetre.enveloppe_globale') : t('budget.exercice_budgetaire.fenetre.enveloppe_campagne') }}</span>
      <input
        v-model="saisie"
        type="text"
        inputmode="decimal"
        data-testid="saisie-enveloppe"
        :aria-invalid="invalide"
      >
    </label>
    <p
      v-if="invalide && !ventilation"
      role="alert"
      class="rouge"
    >
      {{ t('erreur.validation', { champ: t('budget.exercice_budgetaire.fenetre.enveloppe') }) }}
    </p>
    <section
      v-if="globale"
      class="staffing"
    >
      <p>
        {{ t('budget.exercice_budgetaire.fenetre.deja_repartie', { repartie: formaterMontantK(globale.reparti), reste: reste === null ? '—' : formaterMontantK(reste) }) }}
      </p>
      <p
        class="voyant voyant--gris"
        role="status"
        data-testid="voyant-enveloppe"
      >
        <span
          class="pastille"
          aria-hidden="true"
        />
        {{ t('budget.exercice_budgetaire.fenetre.disponible_demandes', { disponible: globale.disponible === null ? '—' : formaterMontantK(globale.disponible) }) }}
      </p>
    </section>
    <section
      v-else
      class="staffing"
      :aria-label="t('budget.exercice_budgetaire.fenetre.staffing')"
    >
      <p>
        {{ t('budget.exercice_budgetaire.fenetre.rappel', { trimestre: trimestreTexte, cout: cout === null ? '—' : formaterMontantK(cout), etp: ligne?.etpStaffes ?? 0 }) }}
      </p>
      <p
        class="voyant"
        :class="`voyant--${voyant}`"
        role="status"
        data-testid="voyant-enveloppe"
      >
        <span
          class="pastille"
          aria-hidden="true"
        />
        <template v-if="voyant === 'gris'">
          {{ t('budget.exercice_budgetaire.voyant.gris') }}
        </template>
        <template v-else>
          {{ t(`budget.exercice_budgetaire.voyant.${voyant}`, { ecart: formaterMontantK(ecartK ?? 0) }) }}
        </template>
      </p>
      <button
        type="button"
        class="lien"
        @click="emit('equipes')"
      >
        {{ t('budget.exercice_budgetaire.fenetre.voir_equipes') }}
      </button>
    </section>
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="dialogue?.fermer?.()"
      >
        {{ t('action.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
      >
        {{ t('action.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); display: flex; gap: 0.6rem; align-items: center; }
.badge { font-size: 0.75rem; font-weight: 600; padding: 0.1rem 0.55rem; border-radius: 99px; background: var(--surface-douce); }
.badge--ouverture { background: color-mix(in srgb, var(--statut-attente) 18%, var(--surface)); }
.badge--saisie { background: color-mix(in srgb, var(--statut-conforme) 18%, var(--surface)); }
.champ { display: grid; gap: 0.25rem; max-width: 14rem; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
.champ input { font: inherit; padding: 0.4rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); text-align: right; }
.rouge { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.staffing { margin-top: 1rem; padding: 0.75rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
.staffing p { margin: 0 0 0.4rem; }
.voyant { display: flex; align-items: center; gap: 0.5rem; font-weight: 600; }
.pastille { width: 0.8rem; height: 0.8rem; border-radius: 50%; background: var(--statut-brouillon); }
.voyant--vert .pastille { background: var(--statut-conforme); }
.voyant--rouge .pastille { background: var(--statut-ecart); }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); text-decoration: underline; cursor: pointer; }
.bouton { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
</style>
