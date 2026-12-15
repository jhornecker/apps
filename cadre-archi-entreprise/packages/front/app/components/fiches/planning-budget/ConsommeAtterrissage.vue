<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import { prochainNumeroDecision, useConsommeSimule } from '~/composables/useConsommeSimule'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { ecartTrimestre, etatsTrimestres, identifiantDecision, lireMontantK, modulables, prevuEffectif, situation, type TrimestreAtterrissage } from '~/utils/fiches/atterrissage'
import FenetreModulation from './FenetreModulation.vue'
import FenetreRallonge from './FenetreRallonge.vue'

/**
 * SIMULÉ (maquette UX-E36) : bloc « Consommé et atterrissage » de l'onglet Planning et budget. Le prévu vient du phasage du serveur (en euros) ;
 * le consommé réel se saisit à la main (un relevé remplace l'ancien), l'atterrissage projeté = consommé des trimestres saisis + prévu des autres.
 * Un dépassement n'est jamais absorbé tout seul : deux voies, moduler les trimestres restants (le budget ne change pas) ou demander une rallonge
 * au comité (décision simulée DEC-0xx, accordée ou refusée depuis la maquette). Rien n'est enregistré côté serveur.
 */
declare const __MAQUETTE__: boolean | undefined
/** Les boutons qui jouent le comité n'existent qu'en maquette : jamais dans l'application construite pour de vrai. */
const enMaquette = typeof __MAQUETTE__ === 'undefined' || __MAQUETTE__
const props = withDefaults(defineProps<{ id: string; titre?: string; trimestres: readonly { libelle: string; prevu: number }[]; budget: number; peutModifier: boolean; dernierNumeroDecision?: number }>(), { titre: '', dernierNumeroDecision: 0 })
const { t, locale } = useI18n()
const { etat: session } = useSession()
const auteurCourant = computed(() => session.value.nom ?? t('fiche.planning_budget.consomme.auteur_inconnu'))
const aujourdhui = (): string => new Date().toISOString().slice(0, 10)
const dateLue = (iso: string): string => new Date(`${iso}T12:00:00`).toLocaleDateString(locale.value)
const { formaterK, formaterMontantK, ecartK } = useFormatBudget()
const decisionOuverte = ref(false)
const etat = useConsommeSimule(props.id)

const budgetRetenu = computed(() => props.budget + (etat.rallonge?.statut === 'accordee' ? etat.rallonge.montant : 0))
const lignes = computed<TrimestreAtterrissage[]>(() => props.trimestres.map((x) => ({ libelle: x.libelle, prevu: x.prevu, module: etat.modules[x.libelle] ?? null, consomme: etat.consommes[x.libelle] ?? null })))
/** L'écart se lit en k€ entiers, comme tout ce qui s'affiche et se saisit : moins de 500 € d'arrondi n'est ni dépassement ni marge. */
const sit = computed(() => { const s = situation(lignes.value, budgetRetenu.value); return { ...s, ecart: Math.round(s.ecart / 1_000) * 1_000 } })
const depasse = computed(() => sit.value.ecart > 0)
const restants = computed(() => modulables(lignes.value))
const rallonge = computed(() => etat.rallonge)
const voies = computed(() => depasse.value && (rallonge.value === null || rallonge.value.statut === 'refusee'))
const premierDepassement = computed(() => lignes.value.find((l) => (ecartTrimestre(l) ?? 0) > 0))
const etats = computed(() => etatsTrimestres(lignes.value))
const totalPrevu = computed(() => lignes.value.reduce((s, l) => s + prevuEffectif(l), 0))
const restantProjete = computed(() => sit.value.atterrissage - sit.value.consomme)
const nouveauBudget = computed(() => (rallonge.value === null ? budgetRetenu.value : budgetRetenu.value + rallonge.value.montant))
const unSeul = computed(() => lignes.value.filter((l) => (ecartTrimestre(l) ?? 0) > 0).length === 1)

// --- Saisie du consommé (relevé) ---
const enSaisie = ref(false)
const brouillon = ref<Record<string, string>>({})
const k = (euros: number): string => String(Math.round(euros / 1_000))
const ouvrirSaisie = (): void => {
  brouillon.value = Object.fromEntries(lignes.value.map((l) => [l.libelle, l.consomme === null ? '' : k(l.consomme)]))
  enSaisie.value = true
}
const nombre = lireMontantK
const invalide = computed(() => enSaisie.value && Object.values(brouillon.value).some((s) => nombre(s) === 'invalide'))
/** Écart d'un trimestre pendant la saisie : calculé à la frappe, sans attendre l'enregistrement. */
const ecartSaisie = (l: TrimestreAtterrissage): number | null => {
  const v = nombre(brouillon.value[l.libelle])
  return typeof v === 'number' ? v - prevuEffectif(l) : null
}
const enregistrer = (): void => {
  if (invalide.value) return
  let dernier: { libelle: string; montant: number } | null = null
  for (const l of lignes.value) {
    const v = nombre(brouillon.value[l.libelle])
    if (typeof v === 'number') {
      if (v !== l.consomme) dernier = { libelle: l.libelle, montant: v }
      etat.consommes[l.libelle] = v
    } else Reflect.deleteProperty(etat.consommes, l.libelle)
  }
  if (dernier !== null) etat.dernierReleve = { ...dernier, date: aujourdhui(), auteur: auteurCourant.value }
  enSaisie.value = false
}

// --- Fenêtres ---
const fenetre = ref<'modulation' | 'rallonge' | null>(null)
const moduler = (nouveaux: Record<string, number>): void => { for (const [lib, v] of Object.entries(nouveaux)) etat.modules[lib] = v }
const demander = (s: { montant: number; justification: string; ventilation: { capex: number; opex: number } }): void => {
  etat.rallonge = { ...s, statut: 'attente', decision: identifiantDecision(prochainNumeroDecision(props.dernierNumeroDecision)), auteur: auteurCourant.value, date: aujourdhui() }
  decisionOuverte.value = false
}
const repondre = (statut: 'accordee' | 'refusee'): void => { if (etat.rallonge !== null) etat.rallonge = { ...etat.rallonge, statut } }
const retirer = (): void => { etat.rallonge = null }
const deRallongeAModulation = (): void => { fenetre.value = 'modulation' }
</script>

<template>
  <Carte
    :titre="t('fiche.planning_budget.consomme.titre')"
    data-testid="consomme-atterrissage"
  >
    <template #action>
      <span class="etiquette">{{ t('fiche.planning_budget.consomme.etiquette_simule') }}</span>
      <button
        v-if="peutModifier && !enSaisie"
        type="button"
        class="bouton"
        data-testid="saisir-releve"
        @click="ouvrirSaisie"
      >
        {{ t('fiche.planning_budget.consomme.saisir') }}
      </button>
    </template>
    <p class="aide">
      {{ t('fiche.planning_budget.consomme.aide') }}
    </p>
    <div class="tuiles">
      <div class="tuile">
        <span class="lib">{{ t('fiche.planning_budget.consomme.budget') }}</span>
        <strong>{{ formaterMontantK(budgetRetenu) }}</strong>
        <small v-if="rallonge?.statut === 'accordee'">{{ t('fiche.planning_budget.consomme.budget_rallonge', { montant: formaterMontantK(rallonge.montant) }) }}</small>
        <small
          v-else-if="rallonge?.statut === 'attente'"
          data-testid="budget-si-accordee"
        >{{ t('fiche.planning_budget.consomme.budget_si_accordee', { budget: formaterK(budgetRetenu), montant: formaterK(rallonge.montant), nouveau: formaterMontantK(nouveauBudget) }) }}</small>
      </div>
      <div class="tuile">
        <span class="lib">{{ t('fiche.planning_budget.consomme.consomme') }}</span>
        <strong>{{ formaterMontantK(sit.consomme) }}</strong>
        <small>{{ sit.releves === 0 ? t('fiche.planning_budget.consomme.sans_releve') : t('fiche.planning_budget.consomme.releves', { n: sit.releves }, sit.releves) }}</small>
      </div>
      <div
        class="tuile"
        :class="{ 'tuile--rouge': depasse }"
      >
        <span class="lib">{{ t('fiche.planning_budget.consomme.atterrissage') }}</span>
        <strong data-testid="atterrissage">{{ formaterMontantK(sit.atterrissage) }}</strong>
        <small>{{ sit.ecart === 0 ? t('fiche.planning_budget.consomme.au_budget') : sit.ecart > 0 ? t('fiche.planning_budget.consomme.depasse_de', { montant: formaterMontantK(sit.ecart) }) : t('fiche.planning_budget.consomme.marge_de', { montant: formaterMontantK(-sit.ecart) }) }}</small>
      </div>
      <div
        class="tuile"
        data-testid="dernier-releve"
      >
        <span class="lib">{{ t('fiche.planning_budget.consomme.dernier_releve') }}</span>
        <strong v-if="etat.dernierReleve">{{ t('fiche.planning_budget.consomme.releve_valeur', { trimestre: etat.dernierReleve.libelle, montant: formaterK(etat.dernierReleve.montant) }) }}</strong>
        <strong v-else>—</strong>
        <small v-if="etat.dernierReleve">{{ t('fiche.planning_budget.consomme.releve_saisi', { date: dateLue(etat.dernierReleve.date), auteur: etat.dernierReleve.auteur }) }}</small>
      </div>
    </div>

    <div
      v-if="voies"
      class="bandeau bandeau--rouge"
      role="status"
      data-testid="bandeau-depassement"
    >
      <strong>{{ unSeul && premierDepassement ? t('fiche.planning_budget.consomme.alerte_titre', { trimestre: premierDepassement.libelle, consomme: formaterMontantK(premierDepassement.consomme ?? 0), prevu: formaterMontantK(prevuEffectif(premierDepassement)), ecart: formaterMontantK(ecartTrimestre(premierDepassement) ?? 0) }) : t('fiche.planning_budget.consomme.alerte_titre_multi', { atterrissage: formaterMontantK(sit.atterrissage), budget: formaterMontantK(budgetRetenu), ecart: formaterMontantK(sit.ecart) }) }}</strong>
      <p>{{ t('fiche.planning_budget.consomme.alerte_texte', { atterrissage: formaterMontantK(sit.atterrissage), budget: formaterMontantK(budgetRetenu) }) }}</p>
      <div class="voies">
        <div class="voie">
          <strong>{{ t('fiche.planning_budget.consomme.voie_a') }}</strong>
          <p>{{ restants.length === 0 ? t('fiche.planning_budget.consomme.plus_de_restant') : t('fiche.planning_budget.consomme.voie_a_texte', { montant: formaterMontantK(sit.ecart) }) }}</p>
          <button
            type="button"
            class="bouton principal"
            :disabled="!peutModifier || restants.length === 0"
            data-testid="ouvrir-modulation"
            @click="fenetre = 'modulation'"
          >
            {{ t('fiche.planning_budget.consomme.voie_a_bouton') }}
          </button>
        </div>
        <div class="voie">
          <strong>{{ t('fiche.planning_budget.consomme.voie_b') }}</strong>
          <p>{{ t('fiche.planning_budget.consomme.voie_b_texte') }}</p>
          <button
            type="button"
            class="bouton"
            :disabled="!peutModifier"
            data-testid="ouvrir-rallonge"
            @click="fenetre = 'rallonge'"
          >
            {{ t('fiche.planning_budget.consomme.voie_b_bouton') }}
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="rallonge?.statut === 'attente'"
      class="bandeau bandeau--attente"
      role="status"
      data-testid="bandeau-rallonge-attente"
    >
      <strong>{{ t('fiche.planning_budget.consomme.attente_titre', { montant: formaterMontantK(rallonge.montant) }) }}</strong>
      <p>{{ t('fiche.planning_budget.consomme.attente_texte', { decision: rallonge.decision, date: dateLue(rallonge.date), auteur: rallonge.auteur, budget: formaterMontantK(budgetRetenu) }) }}</p>
      <dl
        v-if="decisionOuverte"
        class="decision"
        data-testid="decision-ouverte"
      >
        <dt>{{ t('fiche.planning_budget.consomme.decision_type') }}</dt>
        <dd>{{ rallonge.decision }} · {{ formaterMontantK(rallonge.montant) }}</dd>
        <dt>{{ t('fiche.planning_budget.consomme.decision_justification') }}</dt>
        <dd>{{ rallonge.justification }}</dd>
      </dl>
      <p class="aide">
        {{ t('fiche.planning_budget.consomme.attente_modulation') }}
      </p>
      <div class="actions">
        <button
          v-if="peutModifier && depasse && restants.length > 0"
          type="button"
          class="bouton"
          @click="fenetre = 'modulation'"
        >
          {{ t('fiche.planning_budget.consomme.voie_a_bouton') }}
        </button>
        <button
          type="button"
          class="bouton"
          data-testid="ouvrir-decision"
          :aria-expanded="decisionOuverte"
          @click="decisionOuverte = !decisionOuverte"
        >
          {{ t(decisionOuverte ? 'fiche.planning_budget.consomme.decision_fermer' : 'fiche.planning_budget.consomme.ouvrir_decision') }}
        </button>
        <button
          v-if="peutModifier"
          type="button"
          class="bouton"
          @click="retirer"
        >
          {{ t('fiche.planning_budget.consomme.retirer') }}
        </button>
        <span
          v-if="enMaquette"
          class="simule"
        >{{ t('fiche.planning_budget.consomme.simule_comite') }}</span>
        <button
          v-if="enMaquette"
          type="button"
          class="bouton"
          data-testid="accorder"
          @click="repondre('accordee')"
        >
          {{ t('fiche.planning_budget.consomme.simule_accorder') }}
        </button>
        <button
          v-if="enMaquette"
          type="button"
          class="bouton"
          data-testid="refuser"
          @click="repondre('refusee')"
        >
          {{ t('fiche.planning_budget.consomme.simule_refuser') }}
        </button>
      </div>
    </div>
    <div
      v-if="rallonge?.statut === 'attente'"
      class="deux-cartes"
      data-testid="cartes-comite"
    >
      <div class="carte-issue carte-issue--accorde">
        <strong>{{ t('fiche.planning_budget.consomme.carte_accorde') }}</strong>
        <p>{{ t('fiche.planning_budget.consomme.carte_accorde_texte', { nouveau: formaterMontantK(nouveauBudget), atterrissage: formaterMontantK(sit.atterrissage), ecart: ecartK(sit.atterrissage - nouveauBudget), montant: formaterMontantK(rallonge.montant) }) }}</p>
      </div>
      <div class="carte-issue carte-issue--refuse">
        <strong>{{ t('fiche.planning_budget.consomme.carte_refuse') }}</strong>
        <p>{{ t('fiche.planning_budget.consomme.carte_refuse_texte', { budget: formaterMontantK(budgetRetenu), ecart: formaterMontantK(Math.max(0, sit.ecart)) }) }}</p>
      </div>
    </div>
    <p
      v-if="rallonge?.statut === 'accordee'"
      class="bandeau bandeau--vert"
      role="status"
    >
      {{ t('fiche.planning_budget.consomme.accordee', { montant: formaterMontantK(rallonge.montant), decision: rallonge.decision, budget: formaterMontantK(budgetRetenu) }) }}
    </p>
    <p
      v-if="rallonge?.statut === 'refusee'"
      class="bandeau bandeau--attente"
      role="status"
    >
      {{ t('fiche.planning_budget.consomme.refusee', { montant: formaterMontantK(rallonge.montant), decision: rallonge.decision, budget: formaterMontantK(budgetRetenu) }) }}
    </p>

    <table class="trim">
      <thead>
        <tr>
          <th scope="col">
            {{ t('fiche.planning_budget.consomme.col_trimestre') }}
          </th>
          <th scope="col">
            {{ t('fiche.planning_budget.consomme.col_prevu') }}
          </th>
          <th scope="col">
            {{ t('fiche.planning_budget.consomme.col_consomme') }}
          </th>
          <th scope="col">
            {{ t('fiche.planning_budget.consomme.col_ecart') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="l in lignes"
          :key="l.libelle"
        >
          <th scope="row">
            {{ l.libelle }}
            <small class="etat">{{ t(`fiche.planning_budget.consomme.etat_${etats[lignes.indexOf(l)]}`) }}</small>
          </th>
          <td>
            {{ formaterK(prevuEffectif(l)) }}
            <small
              v-if="l.module !== null"
              class="aide"
            >{{ t('fiche.planning_budget.consomme.module') }}</small>
          </td>
          <td>
            <input
              v-if="enSaisie"
              v-model="brouillon[l.libelle]"
              type="text"
              inputmode="decimal"
              class="champ-k"
              :aria-label="t('fiche.planning_budget.consomme.champ', { trimestre: l.libelle })"
              :aria-invalid="nombre(brouillon[l.libelle]) === 'invalide'"
              :data-testid="`consomme-${l.libelle}`"
            >
            <template v-else>
              {{ l.consomme === null ? '—' : formaterK(l.consomme) }}
            </template>
          </td>
          <td
            v-if="enSaisie"
            :class="{ rouge: (ecartSaisie(l) ?? 0) > 0 }"
            data-testid="ecart-saisie"
          >
            {{ ecartSaisie(l) === null ? '—' : ecartK(ecartSaisie(l)) }}
          </td>
          <td
            v-else
            :class="{ rouge: (ecartTrimestre(l) ?? 0) > 0 }"
          >
            {{ ecartTrimestre(l) === null ? '—' : ecartK(ecartTrimestre(l)) }}
          </td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">
            {{ t('fiche.planning_budget.consomme.total') }}
          </th>
          <td>{{ formaterK(totalPrevu) }}</td>
          <td data-testid="total-consomme">
            {{ formaterK(sit.consomme) }}
          </td>
          <td />
        </tr>
        <tr v-if="sit.releves > 0">
          <th scope="row">
            {{ t('fiche.planning_budget.consomme.projete') }}
          </th>
          <td>{{ formaterK(budgetRetenu) }}</td>
          <td
            :class="{ rouge: depasse }"
            data-testid="detail-atterrissage"
          >
            {{ t('fiche.planning_budget.consomme.detail_atterrissage', { consomme: formaterK(sit.consomme), restant: formaterK(restantProjete), total: formaterK(sit.atterrissage) }) }}
          </td>
          <td :class="{ rouge: depasse }">
            {{ ecartK(sit.ecart) }}
          </td>
        </tr>
      </tfoot>
    </table>
    <p
      v-if="invalide"
      role="alert"
      class="rouge"
    >
      {{ t('fiche.planning_budget.consomme.saisie_invalide') }}
    </p>
    <div
      v-if="enSaisie"
      class="actions"
    >
      <span class="aide">{{ t('fiche.planning_budget.consomme.note_saisie') }}</span>
      <button
        type="button"
        class="bouton"
        @click="enSaisie = false"
      >
        {{ t('fiche.planning_budget.consomme.annuler') }}
      </button>
      <button
        type="button"
        class="bouton principal"
        :disabled="invalide"
        data-testid="enregistrer-releve"
        @click="enregistrer"
      >
        {{ t('fiche.planning_budget.consomme.enregistrer') }}
      </button>
    </div>

    <FenetreModulation
      v-if="fenetre === 'modulation'"
      :trimestres="lignes"
      :budget="budgetRetenu"
      :ecart-initial="Math.max(0, sit.ecart)"
      @valider="moduler"
      @ferme="fenetre = null"
    />
    <FenetreRallonge
      v-if="fenetre === 'rallonge'"
      :initiative="id"
      :titre="titre"
      :peut-moduler="restants.length > 0"
      :budget="budgetRetenu"
      :ecart="Math.max(0, sit.ecart)"
      :atterrissage="sit.atterrissage"
      @moduler="deRallongeAModulation"
      @valider="demander"
      @ferme="fenetre = null"
    />
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.9rem; }
.etiquette { font-size: 0.75rem; color: var(--texte-secondaire); border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); padding: 0.1rem 0.45rem; margin-right: 0.5rem; }
.tuiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); border: 1px solid var(--bordure); border-radius: var(--rayon); margin-bottom: 0.9rem; }
.tuile { display: grid; gap: 0.1rem; padding: 0.7rem 0.9rem; border-right: 1px solid var(--bordure); }
.tuile:last-child { border-right: 0; }
.tuile strong { font-size: 1.4rem; font-variant-numeric: tabular-nums; }
.tuile small { color: var(--texte-secondaire); }
.tuile--rouge strong, .tuile--rouge small { color: var(--statut-ecart); }
.lib { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); font-weight: 600; }
.bandeau { margin: 0.8rem 0; padding: 0.8rem 1rem; border: 1px solid; border-radius: var(--rayon); }
.bandeau p { margin: 0.3rem 0 0; }
.bandeau--rouge { border-color: var(--statut-ecart); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); }
.bandeau--attente { border-color: var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); }
.bandeau--vert { border-color: var(--statut-conforme); background: color-mix(in srgb, var(--statut-conforme) 10%, var(--surface)); }
.voies { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 0.8rem; margin-top: 0.7rem; }
.voie { padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); display: grid; gap: 0.3rem; align-content: start; }
.voie p { margin: 0 0 0.4rem; color: var(--texte-secondaire); font-size: 0.9rem; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-top: 0.6rem; }
.simule { color: var(--texte-secondaire); font-size: 0.85rem; margin-left: auto; }
.trim { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.trim th, .trim td { padding: 0.5rem 0.7rem; text-align: right; border-bottom: 1px solid var(--bordure); }
.trim th:first-child { text-align: left; font-weight: 600; }
.trim thead th { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); background: var(--surface-douce); }
.trim tfoot th, .trim tfoot td { font-weight: 700; }
.trim tfoot tr:first-child th, .trim tfoot tr:first-child td { border-top: 2px solid var(--bordure); }
.etat { font-weight: 400; color: var(--texte-secondaire); margin-left: 0.4rem; }
.decision { display: grid; grid-template-columns: auto 1fr; gap: 0.2rem 1rem; margin: 0.5rem 0 0; font-size: 0.9rem; }
.decision dt { color: var(--texte-secondaire); }
.decision dd { margin: 0; }
.deux-cartes { display: grid; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr)); gap: 0.8rem; margin: 0.8rem 0; }
.carte-issue { padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.carte-issue p { margin: 0.3rem 0 0; color: var(--texte-secondaire); font-size: 0.9rem; }
.carte-issue--accorde strong { color: var(--statut-conforme); }
.carte-issue--refuse strong { color: var(--statut-ecart); }
.champ-k { width: 5.5rem; font: inherit; text-align: right; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.rouge { color: var(--statut-ecart); font-weight: 700; }
</style>
