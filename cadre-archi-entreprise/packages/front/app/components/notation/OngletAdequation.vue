<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, onMounted, ref, toRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AdequationFonctionnelleApi, AdequationTechniqueApi } from '~/api/adequation.types'
import FenetreEchange, { type BilanEchange } from '~/components/assistant/FenetreEchange.vue'
import AvisGeneral from '~/components/notation/AvisGeneral.vue'
import BandeauAssistant from '~/components/notation/BandeauAssistant.vue'
import BlocAdequation from '~/components/notation/BlocAdequation.vue'
import BlocARevoir from '~/components/notation/BlocARevoir.vue'
import BlocCriticite from '~/components/notation/BlocCriticite.vue'
import BlocSante from '~/components/notation/BlocSante.vue'
import ConformiteArchitecture from '~/components/notation/ConformiteArchitecture.vue'
import OuvrirNcVerdicts from '~/components/notation/OuvrirNcVerdicts.vue'
import ProposerAdequation from '~/components/notation/ProposerAdequation.vue'
import PanneauResultat from '~/components/notation/PanneauResultat.vue'
import SchemasApplication from '~/components/notation/SchemasApplication.vue'
import { useAdequationBrouillon, type Volet } from '~/composables/useAdequationBrouillon'
import type { OngletNotationApi } from '~/utils/notation'
import { estPremierGeste, type CritereProposeSimule } from '~/utils/assistant-d-abord'

/**
 * Onglets « Adéquation fonctionnelle » et « Adéquation technique » d'une application (UX-E19) : la saisie (critères, criticité, avis, retenue) est un brouillon local ; les verdicts de conformité s'écrivent au clic, l'aperçu du serveur se relance
 * à chaque changement ; « Enregistrer » envoie une seule commande (`noterAdequationFonctionnelle` ou `noterAdequationTechnique`), avis général obligatoire, puis la fiche se relit.
 * Le front n'affiche que ce que le serveur rend. Les technologies, les propositions de l'assistant et la provenance des critères viennent de la lecture de la notation.
 */
const props = defineProps<{ id: string; volet: Volet }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiNotation()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const lu = ref<AdequationFonctionnelleApi | AdequationTechniqueApi | null>(null)
const notation = ref<OngletNotationApi | null>(null)
const { brouillon, apercu, apercuAJour, modifie, erreurApercu, enregistrer, annuler, envoi, erreur, conformite: ecritureConformite } = useAdequationBrouillon(toRef(props, 'id'), toRef(props, 'volet'), lu)
const enregistre = ref(false)
/** Propositions de l'assistant rendues par le serveur (UX-E32) : critères et avis, jamais écrits avant « Enregistrer ». */
const simulee = ref<{ criteres: Record<string, CritereProposeSimule>; avis: string | null } | null>(null)
const messageAssistant = ref<string | null>(null)
const technique = computed(() => props.volet === 'technique')
/** Ce qui s'affiche : l'aperçu du brouillon (le serveur calcule), sinon la lecture. */
const vue = computed(() => apercu.value ?? lu.value)
const vueTechnique = computed(() => (technique.value ? (vue.value as AdequationTechniqueApi) : null))

const charger = async (): Promise<void> => {
  try {
    const [adequation, legacy] = await Promise.all([
      technique.value ? api.lireAdequationTechnique({ id: props.id }) : api.lireAdequationFonctionnelle({ id: props.id }),
      api.lireOngletNotation({ id: props.id }),
    ])
    lu.value = adequation
    notation.value = legacy
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => {
  simulee.value = null
  etat.value = 'chargement'
  void charger()
})
/**
 * « Proposer avec l'assistant » (UX-E32-F03) : le serveur demande les propositions (une seule demande pour critères et avis, citations vérifiées par le code),
 * puis critères et avis prennent la valeur proposée dans le brouillon, marquée « proposé » tant qu'elle n'est pas changée ; « Enregistrer » les écrit
 * (vraie commande), l'avis reste obligatoire. Écarter remet le brouillon d'avant.
 */
const avantProposition = ref<{ criteres: Record<string, string>; avis: string } | null>(null)
const premierGeste = computed(() => lu.value !== null && estPremierGeste(lu.value.criteres as Record<string, unknown>, lu.value.avis?.texte))
const enDemande = ref(false)
const fenetre = ref(false)
/** Le geste ouvre la fenêtre d'échange ; la demande part à l'envoi du message, et la réponse dit ce qui est arrivé dans l'écran. */
const echanger = async (): Promise<BilanEchange> => {
  await proposer()
  const propose = simulee.value
  if (propose === null) {
    const indispo = messageAssistant.value === t('assistant_d_abord.adequation.indisponible')
    return indispo
      ? { fait: t('echange_assistant.bilan.indisponible'), manque: [t('echange_assistant.bilan.reessayer'), t('echange_assistant.bilan.saisir_main')] }
      : { fait: t('echange_assistant.bilan.adequation_rien'), manque: [t('echange_assistant.bilan.adequation_manque_source')] }
  }
  const n = Object.keys(propose.criteres).length
  return {
    fait: t('echange_assistant.bilan.adequation_fait', { criteres: n, avis: propose.avis === null ? '' : t('echange_assistant.bilan.adequation_avis') }),
    manque: [t('echange_assistant.bilan.adequation_avis_obligatoire'), t('echange_assistant.bilan.valider')],
  }
}
const proposer = async (): Promise<void> => {
  messageAssistant.value = null
  enDemande.value = true
  try {
    const r = await api.demanderPropositionsNotation({ applications: [props.id] })
    if (r.degrade) { messageAssistant.value = t('assistant_d_abord.adequation.indisponible'); return }
    const [adequation, legacy] = await Promise.all([
      technique.value ? api.lireAdequationTechnique({ id: props.id }) : api.lireAdequationFonctionnelle({ id: props.id }),
      api.lireOngletNotation({ id: props.id }),
    ])
    // `lu` n'est pas réassigné : le brouillon de la personne serait remis à l'état du serveur (et les propositions effacées).
    notation.value = legacy
    const criteres: Record<string, CritereProposeSimule> = {}
    for (const p of legacy.propositions?.liste ?? []) {
      if (p.etat !== 'propose' || !(p.critere in brouillon.criteres)) continue
      const c = p.citations[0]
      criteres[p.critere] = { valeur: String(p.valeur), source: c?.source?.titre ?? c?.source?.nom ?? '', extrait: c?.extrait ?? '' }
    }
    const avis = adequation.avisPropose
    if (Object.keys(criteres).length === 0 && avis === null) { messageAssistant.value = t('assistant_d_abord.adequation.rien_a_proposer'); return }
    avantProposition.value = { criteres: { ...brouillon.criteres }, avis: brouillon.avis }
    for (const [c, v] of Object.entries(criteres)) brouillon.criteres[c] = v.valeur
    if (avis !== null) brouillon.avis = avis
    simulee.value = { criteres, avis }
  } catch {
    messageAssistant.value = t('assistant_d_abord.adequation.indisponible')
  } finally {
    enDemande.value = false
  }
}
const ecarter = (): void => {
  if (avantProposition.value !== null) {
    Object.assign(brouillon.criteres, avantProposition.value.criteres)
    brouillon.avis = avantProposition.value.avis
  }
  simulee.value = null
  avantProposition.value = null
}
const avisPropose = computed(() => (simulee.value?.avis != null && brouillon.avis === simulee.value.avis ? { source: '', extrait: '' } : null))
const avisSaisi = computed(() => (lu.value?.avis != null && lu.value.avis.texte === brouillon.avis ? { par: lu.value.avis.par, le: lu.value.avis.le, origine: lu.value.avis.origine } : null))
const relire = async (): Promise<void> => {
  simulee.value = null
  await charger()
  emit('change')
}
const valider = async (): Promise<void> => {
  enregistre.value = false
  // Écrit ou refusé, la fiche se relit : ce qui s'affiche est l'état du serveur (le message d'erreur reste).
  const ok = await enregistrer()
  enregistre.value = ok
  if (ok) await relire()
}
const marquage = ref(false)
const erreurMarquage = ref('')
/** « Marquer comme revue » : le serveur date l'onglet et garde qui l'a confirmé ; les notes ne bougent pas. */
const marquer = async (): Promise<void> => {
  marquage.value = true
  erreurMarquage.value = ''
  try {
    await api.marquerAdequationRevue({ id: props.id, onglet: props.volet })
    await relire()
  } catch {
    erreurMarquage.value = t('adequation.maj.marquer_erreur')
  } finally {
    marquage.value = false
  }
}
const modifiable = computed(() => lu.value?.gestes.noter.permis === true)
const peutEnregistrer = computed(() => !envoi.value && modifie.value && apercuAJour.value && brouillon.avis.trim() !== '')
const axe = computed(() => (technique.value ? 'sante' : 'adequation'))
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !lu || !vue || !notation"
    @reessayer="charger"
  />
  <div
    v-else
    class="notation"
  >
    <div class="grille">
      <div class="colonne">
        <ProposerAdequation
          :premier="premierGeste && simulee === null"
          :propose="simulee !== null"
          :en-cours="enDemande"
          :modifiable="modifiable"
          @proposer="fenetre = true"
          @ecarter="ecarter"
        />
        <p
          role="status"
          :class="{ lecture: enDemande || messageAssistant !== null }"
        >
          <template v-if="enDemande">
            {{ t('assistant_d_abord.adequation.en_cours') }}
          </template>
          <template v-else-if="messageAssistant !== null">
            {{ messageAssistant }}
          </template>
        </p>
        <BandeauAssistant
          v-if="(notation.propositions?.enAttente ?? 0) > 0"
          :discret="(notation.propositions?.enAttente ?? 0) === 0"
          :application="lu.application.id"
          :propositions="notation.propositions"
          :demander="notation.gestes.assistant"
          :retenir="notation.gestes.propositions"
          @change="relire"
        />
        <p
          v-if="!modifiable"
          class="lecture"
        >
          {{ t('notation.onglet.lecture_seule') }}
        </p>
        <template v-if="!vueTechnique">
          <BlocAdequation
            v-model:brouillon="brouillon"
            :lu="notation"
            :modifiable="modifiable"
            :simulee="simulee?.criteres ?? null"
            @change="relire"
          />
          <BlocCriticite
            v-model:criticite="brouillon.criticite"
            v-model:utilisateurs="brouillon.utilisateurs"
            :modifiable="modifiable"
            :trace-utilisateurs="notation.notation.nombreUtilisateurs"
            :noms="notation.noms"
          />
        </template>
        <template v-else>
          <BlocSante
            v-model:brouillon="brouillon"
            :lu="notation"
            :vue="vueTechnique"
            :modifiable="modifiable"
            :simulee="simulee?.criteres ?? null"
            @change="relire"
          />
          <ConformiteArchitecture
            v-model:brouillon="brouillon"
            :conformite="vueTechnique.conformite"
            :ecriture="ecritureConformite"
            :modifiable="modifiable"
            :application="lu.application.id"
            :propositions="(lu as AdequationTechniqueApi).propositionsVerdicts"
            :geste-propositions="(lu as AdequationTechniqueApi).gestes.propositions"
            @change="relire"
          >
            <OuvrirNcVerdicts
              :id="lu.application.id"
              :gestes="(lu as AdequationTechniqueApi).gestes"
              @change="relire"
            />
          </ConformiteArchitecture>
          <SchemasApplication
            :id="lu.application.id"
            :nom="lu.application.titre"
            :graphe="(lu as AdequationTechniqueApi).graphe"
            :gestes="(lu as AdequationTechniqueApi).gestes"
            :noms="lu.noms"
            @change="relire"
          />
        </template>
        <AvisGeneral
          v-model="brouillon.avis"
          :modifiable="modifiable"
          :propose="avisPropose"
          :saisi="avisSaisi"
          :noms="lu.noms"
          :aide="t(technique ? 'adequation.avis.aide_technique' : 'adequation.avis.aide_fonctionnelle')"
        />
        <div
          v-if="modifiable"
          class="pied"
        >
          <button
            type="button"
            class="bouton principal"
            :disabled="!peutEnregistrer"
            @click="valider"
          >
            {{ t('adequation.pied.enregistrer') }}
          </button>
          <button
            type="button"
            class="bouton"
            :disabled="envoi || !modifie"
            @click="annuler"
          >
            {{ t('adequation.pied.annuler') }}
          </button>
          <span
            v-if="enregistre && !modifie"
            role="status"
            class="ok"
          >{{ t('adequation.maj.enregistre') }}</span>
          <span class="espace" />
          <span class="discret">{{ t('adequation.pied.aide') }}</span>
          <MessageErreur :message="erreur" />
        </div>
      </div>
      <div class="colonne">
        <PanneauResultat
          v-model:retenue="brouillon.retenue"
          v-model:motif="brouillon.motifRetenue"
          :apercu="vue.apercu"
          :modifiable="modifiable"
          :axe="axe"
          :titre="t(technique ? 'adequation.note.titre_technique' : 'adequation.note.titre_fonctionnelle')"
        />
        <MessageErreur :message="erreurApercu ? t('notation.onglet.apercu_erreur', { erreur: erreurApercu }) : ''" />
        <BlocARevoir
          :revue="lu.revue"
          :avis="lu.avis"
          :noms="lu.noms"
          :peut-marquer="lu.gestes.marquerRevue.permis && !modifie"
          :occupe="marquage"
          :erreur="erreurMarquage"
          @marquer="marquer"
        />
      </div>
    </div>
    <FenetreEchange
      v-if="fenetre"
      :titre="t('echange_assistant.adequation.titre')"
      :accroche="t('echange_assistant.adequation.accroche')"
      fichiers-simules
      :envoyer="echanger"
      @ferme="fenetre = false"
    />
  </div>
</template>

<style scoped>
.notation { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .notation { grid-template-columns: minmax(0, 1fr); } }
.espace { flex: 1; }
.grille { display: grid; grid-template-columns: minmax(0, 1fr) 22rem; gap: 1rem; align-items: start; }
.colonne { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
.lecture { margin: 0; color: var(--texte-secondaire); font-size: 0.88rem; }
.pied { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; padding: 0.7rem 1.1rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.ok { color: color-mix(in srgb, var(--statut-conforme) 60%, var(--texte)); font-size: 0.85rem; font-weight: 600; }
@media (max-width: 62.5rem) { .grille { grid-template-columns: minmax(0, 1fr); } }
</style>
