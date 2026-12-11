<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import AlertesValidation from './AlertesValidation.vue'
import CartePorte from './CartePorte.vue'
import MeteoGouvernance from './MeteoGouvernance.vue'
import ParcoursValidation from './ParcoursValidation.vue'
import DocumentsGouvernance from '~/components/mep/DocumentsGouvernance.vue'
import { mepDisponible } from '~/utils/mep'
import type { ValidationApi } from '~/utils/validation'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useGenerationDossier } from '~/composables/useGenerationDossier'

/**
 * Onglet « Gouvernance » de la fiche d'une initiative (maquette 10) : parcours, une carte par porte (attendus, score indicatif,
 * décision, avis de la design authority), alertes et complexité. Tout est calculé par le serveur ; rien ne bloque. Sans l'extension
 * Capacité, aucune notion de charge n'est affichée. Les gestes ne sont proposés que si le serveur annonce l'initiative modifiable.
 */
const props = defineProps<{ id: string }>()
const { t, te } = useI18n()
const api = useApi()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<ValidationApi | undefined>(undefined)
const { erreur, dire } = useEnvoi()
const message = ref('')
const occupe = ref(false)
const choix = ref('')
const justification = ref('')
const indisponible = ref(false)
const generation = useGenerationDossier(() => props.id)

const charger = async (): Promise<void> => {
  try {
    donnees.value = await api.lire<ValidationApi>(`objets/${encodeURIComponent(props.id)}/validation`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => { etat.value = 'chargement'; void charger() })

const gouvernance = computed(() => donnees.value?.gouvernance)

const ecrire = async (commande: string, corps: Record<string, unknown>): Promise<unknown> => {
  if (occupe.value) return undefined
  occupe.value = true
  erreur.value = ''
  message.value = ''
  try {
    const r = await api.ecrire(`commandes/${commande}`, 'POST', corps)
    await charger()
    return r
  } catch (e) {
    dire(e)
    return undefined
  } finally {
    occupe.value = false
  }
}

const planifier = (porte: string, date: string | null): Promise<unknown> => ecrire('planifierPorte', { id: props.id, porte, prevue: date })
const attendu = (porte: string, code: string, statut: string): Promise<unknown> => ecrire('renseignerAttendu', { id: props.id, porte, code, statut })
const proposer = async (porte: string, issue: string | null): Promise<void> => {
  const r = (await ecrire('proposerPorte', { id: props.id, porte, issue })) as { id?: string } | undefined
  if (r?.id !== undefined) message.value = t('validation.action.porte_proposee', { id: r.id })
}
const demanderAvis = async (): Promise<void> => {
  if ((await ecrire('demanderAvisArchitecture', { id: props.id })) !== undefined) message.value = t('validation.action.avis_demande')
}
const proposerComplexite = async (): Promise<void> => {
  indisponible.value = false
  justification.value = ''
  const r = (await ecrire('proposerComplexite', { id: props.id })) as { propose: string | null; justification: string | null; mode: string } | undefined
  if (r === undefined) return
  indisponible.value = r.mode === 'indisponible'
  justification.value = r.justification ?? ''
  if (r.propose !== null) choix.value = r.propose
}
const validerComplexite = (): Promise<unknown> => (choix.value === '' ? Promise.resolve(undefined) : ecrire('validerComplexite', { id: props.id, complexite: choix.value }))
/** Porte à préparer : la première que l'initiative n'a pas franchie (la porte B une fois la porte A franchie). */
const porteSuivante = computed(() => donnees.value?.portes.find((p) => p.issue === null)?.code ?? 'b')
const avisADemander = computed(() => donnees.value?.portes.some((p) => p.avis !== null && p.avis.decision === null && p.avis.demande === null) === true)
const preparerDossier = async (): Promise<void> => {
  const porte = porteSuivante.value
  const r = (await generation.suivre(porte, () => ecrire('preparerDossierPorte', { initiative: props.id, porte }))) as { degrade: boolean; piece: { nom: string } } | undefined
  if (r === undefined) return
  message.value = t('validation.action.dossier_pret', { porte: porte.toUpperCase(), nom: r.piece.nom }) + (r.degrade ? ` ${t('validation.action.dossier_degrade')}` : '')
}
const libelleComplexite = (code: string): string => (te(`validation.complexite.niveau.${code}`) ? t(`validation.complexite.niveau.${code}`) : code)
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !donnees"
    @reessayer="charger"
  />
  <div
    v-else
    class="validation"
  >
    <MeteoGouvernance
      v-if="gouvernance"
      :synthese="gouvernance"
    />
    <div class="entete">
      <Pill
        :libelle="t(`validation.cycle.${donnees.validation}`)"
        :couleur="donnees.validation === 'abandonnee' ? 'ecart' : donnees.validation === 'ajournee' ? 'attente' : 'conforme'"
      />
      <Pill
        v-if="donnees.complexite.valeur"
        couleur="nuance"
        :libelle="t('validation.complexite.valeur', { valeur: libelleComplexite(donnees.complexite.valeur) })"
      />
      <span
        v-else
        class="meta"
      >{{ t('validation.complexite.non_renseignee') }}</span>
      <span class="gestes">
        <button
          v-if="donnees.modifiable && avisADemander"
          type="button"
          class="geste"
          :disabled="occupe"
          @click="demanderAvis"
        >
          {{ t('validation.avis.demander_titre') }}
        </button>
        <button
          v-if="donnees.modifiable"
          type="button"
          class="geste geste--principal"
          :disabled="occupe || generation.porteEnCours.value !== null"
          :aria-busy="generation.porteEnCours.value !== null"
          @click="preparerDossier"
        >
          {{ generation.porteEnCours.value !== null ? t('validation.action.dossier_en_cours_bouton') : t('validation.action.dossier', { porte: porteSuivante.toUpperCase() }) }}
        </button>
      </span>
    </div>

    <MessageErreur
      :message="erreur"
    />
    <p
      v-if="generation.porteEnCours.value !== null"
      class="encours"
      role="status"
    >
      <span
        class="rond"
        aria-hidden="true"
      />
      {{ t('validation.action.dossier_en_cours', { porte: generation.porteEnCours.value.toUpperCase() }) }}
    </p>
    <p
      v-if="message"
      class="message"
      role="status"
    >
      {{ message }}
    </p>

    <Carte :titre="t('validation.parcours.titre')">
      <ParcoursValidation
        :parcours="donnees.parcours"
        :portes="donnees.portes"
        :maturite="donnees.maturiteChiffrage"
      />
    </Carte>

    <DocumentsGouvernance
      v-if="mepDisponible()"
      :id="id"
    />

    <div class="colonnes">
      <CartePorte
        v-for="p in donnees.portes"
        :key="p.code"
        :porte="p"
        :modifiable="donnees.modifiable"
        :occupe="occupe"
        :valeur-declaree="p.code === 'b' ? donnees.valeurDeclaree : null"
        @planifier="planifier"
        @attendu="attendu"
        @proposer="proposer"
        @demander-avis="demanderAvis"
      />
      <div class="droite">
        <AlertesValidation
          :alertes="donnees.alertes"
          :initiative="id"
        />
        <Carte :titre="t('validation.complexite.titre')">
          <p
            v-if="donnees.complexite.proposee && !donnees.complexite.valeur"
            class="meta"
          >
            {{ t('validation.complexite.proposee', { valeur: libelleComplexite(donnees.complexite.proposee) }) }}
          </p>
          <p
            v-if="donnees.complexite.valeur && donnees.complexite.validePar"
            class="meta"
          >
            {{ libelleComplexite(donnees.complexite.valeur) }} · {{ t('validation.complexite.validee_par', { personne: donnees.complexite.validePar }) }}
          </p>
          <p
            v-if="justification"
            class="meta"
          >
            {{ t('validation.complexite.justification', { texte: justification }) }}
          </p>
          <p
            v-if="indisponible"
            class="meta"
          >
            {{ t('validation.complexite.indisponible') }}
          </p>
          <form
            v-if="donnees.modifiable"
            class="complexite"
            @submit.prevent="validerComplexite"
          >
            <label>
              {{ t('validation.complexite.choisir') }}
              <select
                v-model="choix"
                :disabled="occupe"
              >
                <option value="">{{ t('validation.complexite.aucune') }}</option>
                <option
                  v-for="c in donnees.complexite.choix"
                  :key="c"
                  :value="c"
                >{{ libelleComplexite(c) }}</option>
              </select>
            </label>
            <button
              type="submit"
              :disabled="occupe || choix === ''"
            >
              {{ t('validation.complexite.valider') }}
            </button>
            <button
              type="button"
              :disabled="occupe"
              @click="proposerComplexite"
            >
              {{ t('validation.complexite.proposer') }}
            </button>
          </form>
        </Carte>
      </div>
    </div>
  </div>
</template>

<style scoped>
.validation { display: grid; gap: 1.25rem; }
.entete { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; }
.gestes { margin-left: auto; display: flex; flex-wrap: wrap; gap: 0.6rem; }
.geste--principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
.colonnes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.25rem; align-items: start; }
.droite { display: grid; gap: 1.25rem; }
.meta { margin: 0 0 0.5rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.erreur, .message { margin: 0; }
.encours { display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem 0.85rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); color: var(--texte-secondaire); }
.rond { width: 1rem; height: 1rem; border: 2px solid var(--bordure); border-top-color: var(--couleur-accent); border-radius: 50%; animation: tour 0.9s linear infinite; }
@keyframes tour { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .rond { animation: none; } }
.message { color: color-mix(in srgb, var(--statut-conforme) 70%, var(--texte)); }
.complexite { display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem; }
.complexite label { display: grid; gap: 0.2rem; font-size: 0.875rem; color: var(--texte-secondaire); }
button, select { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { cursor: pointer; }
@media (max-width: 1100px) { .colonnes { grid-template-columns: 1fr; } }
</style>
