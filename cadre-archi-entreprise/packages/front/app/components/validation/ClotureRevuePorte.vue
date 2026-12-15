<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import LienDossierPresente from '~/components/validation/LienDossierPresente.vue'
import DialogueRouvrirPorte from '~/components/validation/DialogueRouvrirPorte.vue'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import IdLink from '~/components/socle/IdLink.vue'
import type { LigneVoletApi, RevueApi } from '~/api/revues.types'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { libellePersonne, type NomsApi } from '~/utils/personnes'

/**
 * Porte tranchée, parcours des portes A et B : dossier de décision (aller, télécharger le dossier de choix, rouvrir sur demande), puis, pour la porte B seulement, le budget validé
 * lu dans l'instantané figé de la revue (`instantane.volet` : déjà accordé = avant, demande accordée = accordé sinon demande, budget du projet = après). Les réouvertures passées
 * (jamais retirées) sont listées. Aucun calcul ici : tout vient du serveur.
 */
const props = defineProps<{ revue: RevueApi; occupe: boolean; avecBudget: boolean; noms?: NomsApi | undefined }>()
const emit = defineEmits<{ rouverte: [nouvelle: string | undefined] }>()
const { t } = useI18n()
const { date: formaterDate } = useFormat()
const { formaterMontantK } = useFormatBudget()

const volet = computed(() => props.revue.instantane?.volet ?? null)
const dialogue = ref(false)
const ligne = (l: LigneVoletApi): string => [
  l.montant === null ? '' : formaterMontantK(l.montant),
  l.dureeTrimestres === null ? '' : t('revue.budget.trimestres', { n: l.dureeTrimestres }, l.dureeTrimestres),
].filter((x) => x !== '').join(' · ') || t('revue.budget.inchange')
const lignes = computed(() => {
  const v = volet.value
  return v === null ? [] : [
    { cle: 'deja', libelle: t('revue.porte_b.budget_deja'), valeur: ligne(v.avant) },
    { cle: 'accorde', libelle: t('revue.porte_b.budget_accorde'), valeur: ligne(v.accorde?.ecart ?? v.demande.ecart) },
    { cle: 'projet', libelle: t('revue.porte_b.budget_projet'), valeur: ligne(v.apres) },
  ]
})
const rouvrir = computed(() => props.revue.gestes.rouvrir)
const rouverte = (nouvelle: string | undefined): void => { dialogue.value = false; emit('rouverte', nouvelle) }
</script>

<template>
  <div
    v-if="revue.decision"
    class="cloture"
    data-testid="porte-b-cloturee"
  >
    <section
      v-if="avecBudget"
      data-testid="budget-valide"
    >
      <h3>
        <span
          class="coche"
          aria-hidden="true"
        />{{ t('revue.porte_b.budget_valide') }}
      </h3>
      <p class="note">
        {{ t('revue.porte_b.budget_valide_aide') }}
      </p>
      <dl
        v-if="lignes.length > 0"
        class="budget"
      >
        <template
          v-for="l in lignes"
          :key="l.cle"
        >
          <dt>{{ l.libelle }}</dt>
          <dd :data-testid="`budget-${l.cle}`">
            {{ l.valeur }}
          </dd>
        </template>
      </dl>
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
        <LienDossierPresente
          :geste="revue.gestes.telechargerDossier"
          :libelle="t('revue.dossier_decision.telecharger')"
          :occupe="occupe"
        />
        <BoutonGeste
          :geste="rouvrir"
          :libelle="t('revue.porte_b.rouvrir')"
          :occupe="occupe"
          @clic="dialogue = true"
        />
      </p>
      <div
        v-if="revue.reouvertures.length > 0"
        class="reouvertures"
        data-testid="reouvertures"
      >
        <h4>{{ t('revue.porte_b.reouvertures') }}</h4>
        <ul>
          <li
            v-for="r in revue.reouvertures"
            :key="`${r.ancienne}-${r.le}`"
          >
            <IdLink :id="r.ancienne" />
            · {{ t(`revue.issue.${r.issue}`) }} · {{ formaterDate(r.le) }} · {{ libellePersonne(r.par, noms) }} · {{ r.motif }}
          </li>
        </ul>
      </div>
    </section>
    <DialogueRouvrirPorte
      v-if="dialogue && rouvrir.decision !== null"
      :decision="rouvrir.decision"
      @ferme="dialogue = false"
      @rouverte="rouverte"
    />
  </div>
</template>

<style scoped>
.cloture { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; margin: 0.6rem 0; }
.cloture section { border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.6rem 0.9rem; }
.cloture h3 { margin: 0 0 0.4rem; font-size: 1rem; display: flex; align-items: center; gap: 0.5rem; }
.cloture h4 { margin: 0.6rem 0 0.2rem; font-size: 0.9rem; }
.note { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0; }
.coche::before { content: '\2714'; }
.coche { display: inline-flex; align-items: center; justify-content: center; width: 1.4rem; height: 1.4rem; border-radius: 0.3rem; background: var(--statut-conforme); color: var(--surface); font-weight: 700; }
.budget { display: grid; grid-template-columns: max-content 1fr; gap: 0.3rem 1rem; margin: 0.5rem 0 0; }
.budget dt { color: var(--texte-secondaire); }
.budget dd { margin: 0; font-weight: 600; }
.actions-cloture { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.4rem 0 0; }
.avance { margin: 0; }
.reouvertures ul { margin: 0; padding-left: 1.1rem; font-size: 0.875rem; }
.completer { padding: 0.1rem 0.6rem; border: 1px solid var(--couleur-accent); border-radius: 99px; font-size: 0.82rem; white-space: nowrap; background: var(--surface); color: var(--couleur-accent); text-decoration: none; }
@media (max-width: 1100px) { .cloture { grid-template-columns: 1fr; } }
</style>
