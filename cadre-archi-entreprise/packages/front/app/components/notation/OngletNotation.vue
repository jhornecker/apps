<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AvisGeneral from '~/components/notation/AvisGeneral.vue'
import BandeauAssistant from '~/components/notation/BandeauAssistant.vue'
import BlocAdequation from '~/components/notation/BlocAdequation.vue'
import BlocARevoir from '~/components/notation/BlocARevoir.vue'
import BlocCriticite from '~/components/notation/BlocCriticite.vue'
import BlocSante from '~/components/notation/BlocSante.vue'
import ConformiteArchitecture from '~/components/notation/ConformiteArchitecture.vue'
import PanneauResultat from '~/components/notation/PanneauResultat.vue'
import SchemasApplication from '~/components/notation/SchemasApplication.vue'
import { useNotationBrouillon } from '~/composables/useNotationBrouillon'
import { copieAdequation, ecrireAdequation, etatAdequation, noteGlobale, type EtatAdequation, type Volet } from '~/utils/fiches/adequation-simulee'
import type { OngletNotationApi } from '~/utils/notation'

/**
 * Onglets « Adéquation fonctionnelle » et « Adéquation technique » d'une application (UX-E19, remplacent l'onglet Notation) : la saisie est un brouillon local, l'aperçu du serveur
 * se relance à chaque changement ; « Enregistrer » envoie une seule commande (`noterApplication`), puis la fiche se relit. Le front n'affiche que ce que le serveur rend.
 * SIMULÉ en maquette : les verdicts d'architecture et leur cascade, l'avis général obligatoire par onglet, la date de mise à jour par onglet et les schémas (utils/fiches/adequation-simulee.ts).
 */
const props = defineProps<{ id: string; volet: Volet }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiNotation()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const lu = ref<OngletNotationApi | null>(null)
const { brouillon, apercu, apercuAJour, modifie, erreurApercu, enregistrer, annuler, envoi, erreur } = useNotationBrouillon(lu)
const enregistre = ref(false)
const technique = computed(() => props.volet === 'technique')

/** État simulé : l'enregistré, et le brouillon (copie) que l'écran modifie. */
const simule = ref<EtatAdequation>(copieAdequation(props.id))
const repartir = (): void => { simule.value = copieAdequation(props.id) }
const simuleModifie = computed(() => JSON.stringify({ a: simule.value.avis[props.volet], t: technique.value ? simule.value.technique : null }) !== JSON.stringify({ a: etatAdequation(props.id).avis[props.volet], t: technique.value ? etatAdequation(props.id).technique : null }))
const avis = computed({ get: () => simule.value.avis[props.volet], set: (v: string) => { simule.value.avis[props.volet] = v } })
const noteArchitecture = computed(() => noteGlobale(simule.value.technique).note)
/** La note globale d'architecture (simulée) est le critère « architecture » : elle alimente l'aperçu du serveur, sauf tant qu'elle n'a pas changé. */
watch(noteArchitecture, (n) => {
  if (n !== noteGlobale(etatAdequation(props.id).technique).note) brouillon.architecte = n === null ? '' : String(n)
})

const charger = async (): Promise<void> => {
  try {
    lu.value = await api.lireOngletNotation({ id: props.id })
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => {
  etat.value = 'chargement'
  repartir()
  void charger()
})
watch(() => props.volet, () => { enregistre.value = false })
const relire = async (): Promise<void> => {
  await charger()
  emit('change')
}
const valider = async (): Promise<void> => {
  enregistre.value = false
  // Écrit ou refusé, la fiche se relit : ce qui s'affiche est l'état du serveur (le message d'erreur reste).
  const ok = modifie.value ? await enregistrer() : true
  if (ok) {
    const suivant: EtatAdequation = JSON.parse(JSON.stringify(simule.value)) as EtatAdequation
    suivant.maj[props.volet] = { le: new Date().toISOString().slice(0, 10), par: 'A. Durand' }
    ecrireAdequation(props.id, suivant)
    repartir()
  }
  enregistre.value = ok
  await relire()
}
const annulerTout = (): void => {
  annuler()
  repartir()
}
const modifiable = computed(() => lu.value?.gestes.noter.permis === true)
const peutEnregistrer = computed(() => !envoi.value && (modifie.value || simuleModifie.value) && apercuAJour.value && avis.value.trim() !== '')
const axe = computed(() => (technique.value ? 'sante' : 'adequation'))
const dernier = computed(() => etatAdequation(props.id).maj[props.volet])
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !lu || !apercu"
    @reessayer="charger"
  />
  <div
    v-else
    class="notation"
  >
    <div class="grille">
      <div class="colonne">
        <BandeauAssistant
          :application="lu.application.id"
          :propositions="lu.propositions"
          :demander="lu.gestes.assistant"
          :retenir="lu.gestes.propositions"
          @change="relire"
        />
        <p
          v-if="!modifiable"
          class="lecture"
        >
          {{ t('notation.onglet.lecture_seule') }}
        </p>
        <template v-if="!technique">
          <BlocAdequation
            v-model:brouillon="brouillon"
            :lu="lu"
            :modifiable="modifiable"
            @change="relire"
          />
          <BlocCriticite
            v-model:criticite="brouillon.criticite"
            v-model:utilisateurs="brouillon.utilisateurs"
            :modifiable="modifiable"
            :trace-utilisateurs="lu.notation.nombreUtilisateurs"
          />
        </template>
        <template v-else>
          <BlocSante
            v-model:brouillon="brouillon"
            :lu="lu"
            :apercu="apercu"
            :modifiable="modifiable"
            :note-architecture="noteArchitecture"
            @change="relire"
          />
          <ConformiteArchitecture
            v-model:etat="simule.technique"
            :modifiable="modifiable"
          />
          <SchemasApplication
            :id="lu.application.id"
            :titre="lu.application.titre"
          />
        </template>
        <AvisGeneral
          v-model="avis"
          :modifiable="modifiable"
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
            :disabled="envoi || !(modifie || simuleModifie)"
            @click="annulerTout"
          >
            {{ t('adequation.pied.annuler') }}
          </button>
          <span
            v-if="enregistre && !modifie && !simuleModifie"
            role="status"
            class="ok"
          >{{ t('adequation.maj.enregistre') }}</span>
          <span class="espace" />
          <span class="discret">{{ t('adequation.pied.aide') }}</span>
          <MessageErreur :message="erreur" />
        </div>
        <p class="simule">
          {{ t('adequation.simule', { quoi: technique ? `${t('adequation.simule_verdicts')}, ${t('adequation.simule_schemas')}, ${t('adequation.simule_avis')}` : t('adequation.simule_avis') }) }}
        </p>
      </div>
      <div class="colonne">
        <PanneauResultat
          v-model:brouillon="brouillon"
          :apercu="apercu"
          :modifiable="modifiable"
          :seul="axe"
          :titre="t(technique ? 'adequation.note.titre_technique' : 'adequation.note.titre_fonctionnelle')"
        />
        <MessageErreur :message="erreurApercu ? t('notation.onglet.apercu_erreur', { erreur: erreurApercu }) : ''" />
        <BlocARevoir
          :application="lu.application.id"
          :revue="lu.notation.revue"
          :signaux="lu.signaux"
          :horizon-mois="lu.notation.seuils.horizonFinSupportMois"
          :geste="lu.gestes.revue"
          :maj="dernier"
          :delai-mois="lu.notation.seuils.delaiRevueMois"
          @change="relire"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.notation { display: grid; gap: 1rem; }
.espace { flex: 1; }
.grille { display: grid; grid-template-columns: minmax(0, 1fr) 22rem; gap: 1rem; align-items: start; }
.colonne { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
.lecture { margin: 0; color: var(--texte-secondaire); font-size: 0.88rem; }
.simule { margin: 0; padding: 0.5rem 0.8rem; font-size: 0.8rem; color: var(--texte-secondaire); border: 1px dashed var(--statut-attente); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 6%, var(--surface)); }
.pied { position: sticky; bottom: 0; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; padding: 0.7rem 1.1rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau); }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.ok { color: color-mix(in srgb, var(--statut-conforme) 60%, var(--texte)); font-size: 0.85rem; font-weight: 600; }
@media (max-width: 62.5rem) { .grille { grid-template-columns: minmax(0, 1fr); } }
</style>
