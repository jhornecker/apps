<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import type { LectureAtterrissageApi } from '~/api/budget.types'
import Carte from '~/components/socle/Carte.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { nomAffiche } from '~/utils/personnes'
import { lireMontantK, modulables, prevuEffectif, type TrimestreAtterrissage } from '~/utils/fiches/atterrissage'
import { lireTrimestre } from '~/utils/trimestres'
import FenetreModulation from './FenetreModulation.vue'
import FenetreRallonge from './FenetreRallonge.vue'

/**
 * Bloc « Consommé et atterrissage » de l'onglet Planning et budget (UX-E36). Tout vient du serveur (`GET /budget/initiatives/:id/landing`) : le prévu, le consommé, l'atterrissage,
 * l'écart, la rallonge et les gestes permis. Un relevé, une modulation ou une demande de rallonge sont des commandes ; la lecture est refaite après chacune. Un dépassement n'est jamais
 * absorbé tout seul : moduler les trimestres restants (le budget ne change pas) ou demander une rallonge au comité d'investissement, qui la rend. Le module marche sans exercice budgétaire.
 * Seul l'aperçu à la frappe des deux fenêtres (modulation, rallonge) est calculé ici, sur ce que le serveur a rendu ; l'enregistrement relit toujours le serveur.
 */
const props = defineProps<{ id: string; titre?: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, locale } = useI18n()
const api = useApiBudget()
const { envoi, erreur, executer } = useEnvoi()
const { formaterK, formaterMontantK, ecartK } = useFormatBudget()
const dateLue = (iso: string): string => new Date(`${iso}T12:00:00`).toLocaleDateString(locale.value)
const decisionOuverte = ref(false)

const lecture = ref<LectureAtterrissageApi | null>(null)
const relire = async (): Promise<void> => {
  try { lecture.value = await api.lireAtterrissage({ id: props.id }) } catch { lecture.value = null }
}
onMounted(relire)
watch(() => props.id, relire)
const gestes = computed(() => lecture.value?.gestes)
const peut = (g: 'relever' | 'moduler' | 'demanderRallonge' | 'retirerRallonge'): boolean => gestes.value?.[g].permis === true

const libelleTrimestre = (q: string): string => {
  const l = lireTrimestre(q)
  return l === undefined ? q : t('budget.trimestre', { rang: l.rang, annee: l.annee })
}
/** Code du trimestre (`2027-T1`) par libellé : les fenêtres se parlent en libellés, le serveur en codes. */
const codes = computed(() => Object.fromEntries((lecture.value?.trimestres ?? []).map((x) => [libelleTrimestre(x.trimestre), x.trimestre])))
const lignes = computed<TrimestreAtterrissage[]>(() => (lecture.value?.trimestres ?? []).map((x) => ({ libelle: libelleTrimestre(x.trimestre), prevu: x.prevu, module: x.module, consomme: x.consomme })))
// --- « Étaler » : une proposition du serveur (jamais écrite), éventuellement jusqu'à un autre trimestre que la fin prévue ---
const jusqua = ref('')
const lectureEtaler = ref<LectureAtterrissageApi | null>(null)
const choisirJusqua = async (code: string): Promise<void> => {
  jusqua.value = code
  lectureEtaler.value = null
  if (code === '') return
  try { lectureEtaler.value = await api.lireAtterrissage({ id: props.id, etalerJusqua: code }) } catch { lectureEtaler.value = null }
}
const proposition = computed(() => (lectureEtaler.value ?? lecture.value)?.etaler ?? null)
/** Lignes de la fenêtre : celles du serveur, plus les trimestres au-delà de la fin prévue que la proposition utilise (durée allongée). */
const lignesFenetre = computed<TrimestreAtterrissage[]>(() => {
  const connus = new Set(lignes.value.map((x) => x.libelle))
  const en_plus = Object.keys(proposition.value?.proposition ?? {}).map((c) => ({ libelle: libelleTrimestre(c), prevu: 0, module: null, consomme: null })).filter((x) => !connus.has(x.libelle))
  return [...lignes.value, ...en_plus]
})
const codesFenetre = computed(() => ({ ...Object.fromEntries(Object.keys(proposition.value?.proposition ?? {}).map((c) => [libelleTrimestre(c), c])), ...codes.value }))
const propositionLibelles = computed<Record<string, number> | null>(() => (proposition.value === null ? null : Object.fromEntries(Object.entries(proposition.value.proposition).map(([c, v]) => [libelleTrimestre(c), v]))))
const optionsJusqua = computed(() => (lecture.value?.jusquaPossibles ?? []).map((c) => ({ code: c, libelle: libelleTrimestre(c) })))

/** Tout vient du serveur, tel quel : le front n'arrondit ni ne recalcule (l'affichage seul est en k€). */
const sit = computed(() => {
  const l = lecture.value
  return { budget: l?.budget ?? 0, consomme: l?.consomme ?? 0, atterrissage: l?.atterrissage ?? 0, ecart: l?.ecart ?? 0, releves: l?.releves ?? 0 }
})
const budgetRetenu = computed(() => sit.value.budget)
const etat = computed(() => ({ dernierReleve: lecture.value?.dernierReleve == null ? null : { libelle: libelleTrimestre(lecture.value.dernierReleve.trimestre), montant: lecture.value.dernierReleve.euros, date: lecture.value.dernierReleve.le, auteur: nomAffiche(lecture.value.noms, lecture.value.dernierReleve.par) } }))
/** Rallonge de la décision du comité : « soumise » ou « brouillon » = en attente ; accordée = déjà dans le budget ; sinon refusée. */
const rallonge = computed(() => {
  const r = lecture.value?.rallonge
  if (r == null) return null
  const statut = r.statut === 'soumise' || r.statut === 'brouillon' ? 'attente' : r.statut === 'acceptee' ? 'accordee' : 'refusee'
  return { montant: r.montant, justification: r.justification, statut, decision: r.decision, auteur: nomAffiche(lecture.value?.noms, r.demandePar), date: r.demandeLe, budgetSiAccordee: r.budgetSiAccordee, ecartSiAccordee: r.ecartSiAccordee } as const
})
const depasse = computed(() => lecture.value?.enDepassement === true)
/** Écart d'un trimestre tel que le serveur le rend (nul sans relevé). */
const ecartServi = (l: TrimestreAtterrissage): number | null => lecture.value?.trimestres[lignes.value.indexOf(l)]?.ecart ?? null
const restants = computed(() => modulables(lignes.value))
const voies = computed(() => depasse.value && (rallonge.value === null || rallonge.value.statut === 'refusee'))
const premierDepassement = computed(() => lignes.value.find((l) => (ecartServi(l) ?? 0) > 0))
const etats = computed(() => (lecture.value?.trimestres ?? []).map((x) => x.etat))
const totalPrevu = computed(() => lecture.value?.totalPrevu ?? 0)
const restantProjete = computed(() => lecture.value?.restantProjete ?? 0)
const nouveauBudget = computed(() => rallonge.value?.budgetSiAccordee ?? budgetRetenu.value)
const unSeul = computed(() => lignes.value.filter((l) => (ecartServi(l) ?? 0) > 0).length === 1)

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
/** Écart d'un trimestre pendant la saisie : aperçu à la frappe, le serveur fait foi à l'enregistrement. */
const ecartSaisie = (l: TrimestreAtterrissage): number | null => {
  const v = nombre(brouillon.value[l.libelle])
  return typeof v === 'number' ? v - prevuEffectif(l) : null
}
/** Chaque commande reprend l'empreinte de l'initiative **lue avec l'atterrissage** : une modification faite entre-temps par quelqu'un d'autre est refusée (conflit), jamais écrasée.
 * Entre deux commandes d'un même enregistrement, la lecture est refaite pour reprendre l'empreinte que la première a changée. */
const empreinte = async (): Promise<string> => {
  if (lecture.value === null) throw new Error('atterrissage_non_lu')
  return lecture.value.empreinte
}
const apres = async (): Promise<void> => { await relire(); emit('change') }
const enregistrer = async (): Promise<void> => {
  if (invalide.value) return
  const ok = await executer(async () => {
    for (const l of lignes.value) {
      const v = nombre(brouillon.value[l.libelle])
      const euros = typeof v === 'number' ? v : null
      // Comparé au k€ affiché : un relevé à 40 400 € que l'on ne touche pas n'est pas réécrit à 40 000 €.
      if (euros === l.consomme || (euros !== null && l.consomme !== null && Math.round(euros / 1_000) === Math.round(l.consomme / 1_000))) continue
      await api.releverConsomme({ id: props.id, empreinte: await empreinte(), trimestre: codes.value[l.libelle] ?? l.libelle, euros })
      await relire()
    }
  })
  await apres()
  if (ok) enSaisie.value = false
}

// --- Fenêtres ---
const fenetre = ref<'modulation' | 'rallonge' | null>(null)
/** Pour la carte « Répartition dans le temps » : ouvrir cette même fenêtre, et savoir si le prévu a été modulé à la main. */
defineExpose({
  ouvrirModulation: (): void => { fenetre.value = 'modulation' },
  modulee: computed(() => (lecture.value?.trimestres ?? []).some((x) => x.module !== null)),
  modulable: computed(() => peut('moduler') && restants.value.length > 0),
})
const moduler = async (nouveaux: Record<string, number>): Promise<void> => {
  // Seuls les trimestres réellement changés (au k€ affiché) partent : un simple « Valider » ne fige rien à une valeur arrondie.
  const changes = Object.entries(nouveaux).filter(([lib, montant]) => {
    const l = lignes.value.find((x) => x.libelle === lib)
    return l === undefined || Math.round(montant / 1_000) !== Math.round(prevuEffectif(l) / 1_000)
  })
  if (changes.length === 0) return
  // Les codes sont lus AVANT tout `await` : la fermeture de la fenêtre remet « Étaler jusqu'à » à vide, et les trimestres ajoutés au-delà de la fin
  // (T1 2028…) perdraient leur code (5e passe Haiku, C2 : « Une valeur saisie est invalide : trimestres.3.trimestre »).
  const trimestres = changes.map(([lib, montant]) => ({ trimestre: codesFenetre.value[lib] ?? lib, montant }))
  await executer(async () => {
    await api.modulerTrimestres({ id: props.id, empreinte: await empreinte(), trimestres })
  })
  await apres()
}
const demander = async (s: { montant: number; justification: string; ventilation: { capex: number; opex: number } }): Promise<void> => {
  await executer(async () => {
    await api.demanderRallonge({ id: props.id, empreinte: await empreinte(), montant: s.montant, capex: s.ventilation.capex, justification: s.justification, decideur: null })
  })
  decisionOuverte.value = false
  await apres()
}
const retirer = async (): Promise<void> => {
  const r = rallonge.value
  if (r === null) return
  await executer(async () => { await api.retirerDemande({ decision: r.decision }) })
  await apres()
}
const deRallongeAModulation = (): void => { fenetre.value = 'modulation' }
</script>

<template>
  <Carte
    v-if="lecture !== null"
    :titre="t('fiche.planning_budget.consomme.titre')"
    data-testid="consomme-atterrissage"
  >
    <template #action>
      <button
        v-if="peut('relever') && !enSaisie"
        type="button"
        class="bouton"
        data-testid="saisir-releve"
        @click="ouvrirSaisie"
      >
        {{ t('fiche.planning_budget.consomme.saisir') }}
      </button>
    </template>
    <MessageErreur
      :message="erreur"
      classe="alerte"
    />
    <p class="aide">
      {{ t('fiche.planning_budget.consomme.aide') }}
    </p>
    <div class="tuiles">
      <div class="tuile">
        <span class="lib">{{ t(lecture?.nonRetenue ? 'fiche.planning_budget.consomme.budget_demande' : 'fiche.planning_budget.consomme.budget') }}</span>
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
      <strong>{{ unSeul && premierDepassement ? t('fiche.planning_budget.consomme.alerte_titre', { trimestre: premierDepassement.libelle, consomme: formaterMontantK(premierDepassement.consomme ?? 0), prevu: formaterMontantK(prevuEffectif(premierDepassement)), ecart: formaterMontantK(ecartServi(premierDepassement) ?? 0) }) : t('fiche.planning_budget.consomme.alerte_titre_multi', { atterrissage: formaterMontantK(sit.atterrissage), budget: formaterMontantK(budgetRetenu), ecart: formaterMontantK(sit.ecart) }) }}</strong>
      <p>{{ t('fiche.planning_budget.consomme.alerte_texte', { atterrissage: formaterMontantK(sit.atterrissage), budget: formaterMontantK(budgetRetenu) }) }}</p>
      <div class="voies">
        <div class="voie">
          <strong>{{ t('fiche.planning_budget.consomme.voie_a') }}</strong>
          <p>{{ restants.length === 0 ? t('fiche.planning_budget.consomme.plus_de_restant') : t('fiche.planning_budget.consomme.voie_a_texte', { montant: formaterMontantK(sit.ecart) }) }}</p>
          <button
            type="button"
            class="bouton principal"
            :disabled="!peut('moduler') || restants.length === 0"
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
            :disabled="!peut('demanderRallonge')"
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
          v-if="peut('moduler') && depasse && restants.length > 0"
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
          v-if="peut('retirerRallonge')"
          type="button"
          class="bouton"
          :disabled="envoi"
          @click="retirer"
        >
          {{ t('fiche.planning_budget.consomme.retirer') }}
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
        <p>{{ t('fiche.planning_budget.consomme.carte_accorde_texte', { nouveau: formaterMontantK(nouveauBudget), atterrissage: formaterMontantK(sit.atterrissage), ecart: ecartK(rallonge.ecartSiAccordee), montant: formaterMontantK(rallonge.montant) }) }}</p>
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

    <table
      v-cartes
      class="trim"
    >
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
            :class="{ rouge: (ecartServi(l) ?? 0) > 0 }"
          >
            {{ ecartServi(l) === null ? '—' : ecartK(ecartServi(l)) }}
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
        :disabled="invalide || envoi"
        data-testid="enregistrer-releve"
        @click="enregistrer"
      >
        {{ t('fiche.planning_budget.consomme.enregistrer') }}
      </button>
    </div>

    <FenetreModulation
      v-if="fenetre === 'modulation'"
      :trimestres="lignesFenetre"
      :proposition="propositionLibelles"
      :non-absorbe="proposition?.nonAbsorbe ?? 0"
      :options-jusqua="optionsJusqua"
      :jusqua="jusqua"
      :budget="budgetRetenu"
      :ecart-initial="Math.max(0, sit.ecart)"
      @jusqua="choisirJusqua"
      @valider="moduler"
      @ferme="fenetre = null; choisirJusqua('')"
    />
    <FenetreRallonge
      v-if="fenetre === 'rallonge'"
      :initiative="id"
      :titre="titre ?? ''"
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
.tuiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(10rem, 100%), 1fr)); border: 1px solid var(--bordure); border-radius: var(--rayon); margin-bottom: 0.9rem; }
.tuile { display: grid; gap: 0.1rem; padding: 0.7rem 0.9rem; border-right: 1px solid var(--bordure); }
@media (max-width: 56.25rem) { .tuile { grid-template-columns: minmax(0, 1fr); } }
.tuile:last-child { border-right: 0; }
.tuile strong { font-size: 1.4rem; font-variant-numeric: tabular-nums; }
.tuile small { color: var(--texte-secondaire); }
.tuile--rouge strong, .tuile--rouge small { color: var(--texte-ecart); }
.lib { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); font-weight: 600; }
.bandeau { margin: 0.8rem 0; padding: 0.8rem 1rem; border: 1px solid; border-radius: var(--rayon); }
.bandeau p { margin: 0.3rem 0 0; }
.bandeau--rouge { border-color: var(--statut-ecart); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); }
.bandeau--attente { border-color: var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); }
.bandeau--vert { border-color: var(--statut-conforme); background: color-mix(in srgb, var(--statut-conforme) 10%, var(--surface)); }
.voies { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: 0.8rem; margin-top: 0.7rem; }
.voie { padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); display: grid; gap: 0.3rem; align-content: start; }
@media (max-width: 56.25rem) { .voie { grid-template-columns: minmax(0, 1fr); } }
.voie p { margin: 0 0 0.4rem; color: var(--texte-secondaire); font-size: 0.9rem; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-top: 0.6rem; }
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
.deux-cartes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: 0.8rem; margin: 0.8rem 0; }
.carte-issue { padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.carte-issue p { margin: 0.3rem 0 0; color: var(--texte-secondaire); font-size: 0.9rem; }
.carte-issue--accorde strong { color: var(--statut-conforme); }
.carte-issue--refuse strong { color: var(--texte-ecart); }
.champ-k { width: 5.5rem; font: inherit; text-align: right; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.rouge { color: var(--texte-ecart); font-weight: 700; }
</style>
