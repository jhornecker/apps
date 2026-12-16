<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import IdLink from '~/components/socle/IdLink.vue'
import type { IssueRevueApi, RevueApi } from '~/api/revues.types'
import { eurosDepuisK } from '~/utils/revues-engagement'

/**
 * « Proposer la décision ▾ » d'une revue : un seul bouton qui ouvre la liste des issues du type (ou « À fixer par l'instance »). Les issues, leurs gestes et leurs raisons
 * sont annoncés par le serveur (`gestes.issuesProposables`) ; une décision déjà ouverte se remplace par « Ouvrir DEC-xxx ». Pour « réduit » et « suspendu », le serveur exige le
 * budget de l'issue : un petit formulaire le demande avant d'envoyer. Aucune règle ici.
 */
const props = defineProps<{ revue: RevueApi; occupe: boolean; avecMontant: boolean }>()
const emit = defineEmits<{ proposer: [issue: IssueRevueApi | null, montant: number | null, duree: number | null] }>()
const { t } = useI18n()
const ouvert = ref(false)
const attente = ref<IssueRevueApi | null>(null)
const montantK = ref('')
const duree = ref('')
const BUDGET_REQUIS: readonly IssueRevueApi[] = ['reduit', 'suspendu']
/** Où saisir ce qui manque : l'onglet de la fiche qui porte la saisie (la raison elle-même vient du serveur). Sans onglet, le libellé dit où (la carte « Validation budgétaire »). */
const ONGLET_DE_RAISON: Readonly<Partial<Record<string, string>>> = { valeur_non_declaree: 'qualification-valeur', qualification_vide: 'qualification-valeur' }
const lienManque = (raison: string | null): { onglet: string; libelle: string } | null => {
  const onglet = raison === null ? undefined : ONGLET_DE_RAISON[raison]
  return raison !== null && onglet !== undefined ? { onglet, libelle: t(`revue.proposer.aller.${raison}`) } : null
}
/** Ce qui manque, dit précisément : les axes de valeur sans note sont nommés (« Effet de levier non noté »), sinon la raison du serveur. */
const texteManque = (i: { geste: { raison: string | null }; manque?: readonly string[] | undefined }): string =>
  i.geste.raison === 'valeur_non_declaree' && (i.manque?.length ?? 0) > 0
    ? (i.manque ?? []).map((a) => t('revue.proposer.axe_non_note', { axe: t(`revue.proposer.axe.${a}`) })).join(' · ')
    : t(`notation.geste.raison.${i.geste.raison ?? 'role'}`)
const decisionOuverte = computed(() => (props.revue.decision !== null && (props.revue.decision.statut === 'brouillon' || props.revue.decision.statut === 'soumise') ? props.revue.decision : null))

const declencheur = ref<HTMLButtonElement | null>(null)
const liste = ref<HTMLUListElement | null>(null)
/** Menu au clavier (motif ARIA « menu ») : à l'ouverture, le focus va au premier article ; flèches, Début et Fin s'y déplacent ; Échap ferme et rend le focus au bouton. */
const articles = (): HTMLButtonElement[] => [...(liste.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])]
const focaliser = (i: number): void => {
  const b = articles()
  if (b.length > 0) b[((i % b.length) + b.length) % b.length]?.focus()
}
const basculer = async (): Promise<void> => {
  ouvert.value = !ouvert.value
  if (!ouvert.value) return
  await nextTick()
  focaliser(0)
}
const clavierListe = (e: KeyboardEvent): void => {
  const i = articles().indexOf(document.activeElement as HTMLButtonElement)
  if (e.key === 'ArrowDown') focaliser(i + 1)
  else if (e.key === 'ArrowUp') focaliser(i - 1)
  else if (e.key === 'Home') focaliser(0)
  else if (e.key === 'End') focaliser(articles().length - 1)
  else if (e.key === 'Tab') { ouvert.value = false; return }
  else return
  e.preventDefault()
}
const choisir = (issue: IssueRevueApi | null): void => {
  ouvert.value = false
  if (issue !== null && BUDGET_REQUIS.includes(issue)) {
    attente.value = issue
    return
  }
  emit('proposer', issue, null, null)
}
const envoyer = (): void => {
  const n = Number(duree.value)
  emit('proposer', attente.value, props.avecMontant ? eurosDepuisK(montantK.value) : null, Number.isInteger(n) && n > 0 ? n : null)
  attente.value = null
}
const echap = (e: KeyboardEvent): void => {
  if (e.key !== 'Escape') return
  const etaitOuvert = ouvert.value
  ouvert.value = false
  attente.value = null
  if (etaitOuvert) declencheur.value?.focus()
}
</script>

<template>
  <p
    v-if="decisionOuverte"
    class="ouverte"
    data-testid="decision-ouverte"
  >
    {{ t('revue.proposer.ouvrir') }} <IdLink :id="decisionOuverte.id" />
  </p>
  <div
    v-else
    class="proposer"
    @keydown="echap"
  >
    <BoutonGeste
      v-if="!revue.gestes.proposerDecision.permis"
      :geste="revue.gestes.proposerDecision"
      :libelle="t('validation.onglet.proposer_decision')"
      :occupe="occupe"
    />
    <template v-else>
      <button
        ref="declencheur"
        type="button"
        class="bouton"
        aria-haspopup="menu"
        :aria-expanded="ouvert"
        :disabled="occupe"
        @click="basculer"
      >
        {{ t('validation.onglet.proposer_decision') }}
      </button>
      <ul
        v-if="ouvert"
        ref="liste"
        class="menu"
        role="menu"
        :aria-label="t('validation.porte.issue_proposee')"
        @keydown="clavierListe"
      >
        <li role="none">
          <button
            type="button"
            role="menuitem"
            @click="choisir(null)"
          >
            {{ t('validation.porte.issue_aucune') }}
          </button>
        </li>
        <li
          v-for="i in revue.gestes.issuesProposables"
          :key="i.issue"
          role="none"
        >
          <button
            type="button"
            role="menuitem"
            :aria-disabled="!i.geste.permis"
            :data-raison="i.geste.permis ? undefined : (i.geste.raison ?? 'role')"
            @click="i.geste.permis && choisir(i.issue)"
          >
            {{ t(`revue.issue.${i.issue}`) }}
            <small
              v-if="!i.geste.permis"
              class="manque"
            >{{ t('revue.proposer.il_manque') }} {{ texteManque(i) }}</small>
          </button>
          <NuxtLink
            v-if="!i.geste.permis && lienManque(i.geste.raison)"
            role="menuitem"
            class="aller"
            :to="{ query: { onglet: lienManque(i.geste.raison)?.onglet } }"
            @click="ouvert = false"
          >
            {{ lienManque(i.geste.raison)?.libelle }}
          </NuxtLink>
        </li>
      </ul>
      <form
        v-if="attente !== null"
        class="budget"
        @submit.prevent="envoyer"
      >
        <label v-if="avecMontant">{{ t(attente === 'suspendu' ? 'revue.proposer.montant_suspendu' : 'revue.proposer.montant_reduit') }}
          <input
            v-model="montantK"
            type="text"
            inputmode="numeric"
          > {{ t('revue.budget.unite') }}
        </label>
        <label>{{ t('revue.budget.duree') }}
          <input
            v-model="duree"
            type="text"
            inputmode="numeric"
          >
        </label>
        <button
          type="submit"
          class="bouton"
          :disabled="occupe"
        >
          {{ t('revue.proposer.valider', { issue: t(`revue.issue.${attente}`) }) }}
        </button>
      </form>
    </template>
  </div>
</template>

<style scoped>
.proposer { position: relative; display: inline-flex; flex-wrap: wrap; gap: 0.5rem; align-items: end; }
.ouverte { margin: 0; align-self: center; }
.menu { position: absolute; z-index: 5; top: 100%; left: 0; margin: 0.25rem 0 0; padding: 0.25rem; list-style: none; min-width: 12rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); box-shadow: 0 4px 14px rgb(0 0 0 / 12%); }
.menu button { display: block; width: 100%; text-align: left; font: inherit; padding: 0.35rem 0.6rem; border: 0; background: transparent; color: var(--texte); cursor: pointer; border-radius: var(--rayon-petit); }
.menu button:hover:not([aria-disabled='true']) { background: var(--surface-douce); }
.menu button[aria-disabled='true'] { color: var(--texte-secondaire); cursor: not-allowed; }
.menu small { display: block; color: var(--texte-secondaire); }
.menu small.manque { color: var(--texte); max-width: 22rem; white-space: normal; }
.menu .aller { display: block; padding: 0.15rem 0.6rem 0.4rem; font-size: 0.875rem; }
.budget { display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; align-items: end; }
.budget label { display: grid; gap: 0.2rem; font-size: 0.875rem; color: var(--texte-secondaire); }
@media (max-width: 56.25rem) { .budget label { grid-template-columns: minmax(0, 1fr); } }
.budget input { font: inherit; width: 7ch; padding: 0.2rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.bouton { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
</style>
