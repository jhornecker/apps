<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import ChampSeuil from '~/components/parametrage/ChampSeuil.vue'
import EffetSeuils from '~/components/parametrage/EffetSeuils.vue'
import HistoriqueSeuils from '~/components/parametrage/HistoriqueSeuils.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { clesModifiees, corpsSeuils, requeteApercuSeuils, saisieDe, type ApercuSeuilsApi, type CleNumerique, type EcranSeuilsApi, type SaisieSeuils } from '~/utils/seuils'

/**
 * Seuils de la notation (onglet Qualification du paramétrage, maquette 08) : architecte seul, mêmes valeurs pour tout le parc. Chaque
 * changement relance l'aperçu serveur (dernier appel gagnant) ; « Enregistrer » envoie les seules clés modifiées et le motif facultatif.
 */
const { t, te, d } = useI18n()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const ecran = ref<EcranSeuilsApi | null>(null)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const saisie = ref<SaisieSeuils | null>(null)
const motif = ref('')
const apercu = ref<ApercuSeuilsApi | null>(null)
const apercuAJour = ref(false)
const message = ref('')
const charger = async (): Promise<void> => {
  try {
    ecran.value = await api.lireEcranSeuilsNotation()
    saisie.value = saisieDe(ecran.value.seuils)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
let numero = 0
let minuterie: ReturnType<typeof setTimeout> | undefined
const relancer = async (): Promise<void> => {
  if (saisie.value === null) return
  numero += 1
  const moi = numero
  try {
    const lu = await api.lireApercuSeuilsNotation({ requete: requeteApercuSeuils(saisie.value) })
    if (moi === numero) { apercu.value = lu; apercuAJour.value = true }
  } catch {
    if (moi === numero) apercuAJour.value = false
  }
}
watch(saisie, () => {
  apercuAJour.value = false
  clearTimeout(minuterie)
  minuterie = setTimeout(() => void relancer(), 250)
}, { deep: true })
const modifs = computed(() => (saisie.value && ecran.value ? clesModifiees(saisie.value, ecran.value.seuils) : []))
const lecture = computed(() => !ecran.value?.modifier.permis)
const erreurApercu = computed(() => {
  const e = apercu.value?.erreur
  if (!e) return ''
  return te(`erreur.detail.${e.detail}`) ? t(`erreur.detail.${e.detail}`) : t('erreur.validation', { champ: e.chemin })
})
const fautif = (c: CleNumerique): boolean => apercu.value?.erreur?.chemin.endsWith(c) === true
const etatTexte = computed(() => {
  if (message.value !== '' && modifs.value.length === 0) return message.value
  if (erreurApercu.value !== '') return t('parametrage.seuils.etat.erreur')
  return t('parametrage.seuils.etat.modifs', modifs.value.length)
})
const enregistrable = computed(() => modifs.value.length > 0 && apercuAJour.value && apercu.value?.erreur === null && !envoi.value)
const enregistrer = async (): Promise<void> => {
  if (!saisie.value || !enregistrable.value) return
  const corps = corpsSeuils(saisie.value, modifs.value, motif.value)
  if (await executer(() => api.modifierSeuilsNotation(corps))) {
    motif.value = ''
    message.value = t('parametrage.seuils.etat.enregistre')
    await charger()
  }
}
const poser = (s: EcranSeuilsApi['seuils']): void => {
  message.value = ''
  saisie.value = saisieDe(s)
}
const PRIORITE = ['adequationMax'] as const
const REVUE = ['delaiRevueMois', 'horizonFinSupportMois'] as const
const defaut = (c: CleNumerique): number => {
  const df = ecran.value?.defauts
  if (!df) return 0
  return c === 'delaiRevueMois' || c === 'horizonFinSupportMois' ? df[c] : df.prioriteRefonte[c]
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !ecran || !saisie"
    @reessayer="charger"
  />
  <div
    v-else
    class="seuils"
    data-testid="seuils"
  >
    <div class="formulaire">
      <p
        v-if="ecran.erreur"
        class="alerte"
        role="alert"
      >
        {{ t('parametrage.seuils.fichier_invalide') }}
      </p>
      <Carte :titre="t('parametrage.seuils.priorite.titre')">
        <p class="aide">
          {{ t('parametrage.seuils.priorite.aide') }}
        </p>
        <ChampSeuil
          v-for="c in PRIORITE"
          :key="c"
          v-model="saisie[c]"
          :cle="c"
          :defaut="defaut(c)"
          :modifie="modifs.includes(c)"
          :lecture="lecture"
          :invalide="fautif(c)"
        />
        <p
          v-if="erreurApercu"
          class="erreur"
          role="alert"
        >
          {{ erreurApercu }}
        </p>
      </Carte>
      <Carte :titre="t('parametrage.seuils.revue.titre')">
        <ChampSeuil
          v-for="c in REVUE"
          :key="c"
          v-model="saisie[c]"
          :cle="c"
          :defaut="defaut(c)"
          :modifie="modifs.includes(c)"
          :lecture="lecture"
          :invalide="fautif(c)"
        />
      </Carte>
      <Carte :titre="t('parametrage.seuils.eol.titre')">
        <div class="eol">
          <label class="interrupteur">
            <input
              v-model="saisie.synchronisationAuto"
              type="checkbox"
              role="switch"
              :aria-checked="saisie.synchronisationAuto"
              :disabled="lecture || ecran.synchronisation.verrouille"
              :class="{ modifie: modifs.includes('synchronisationAuto') }"
            >
            <span>
              <b>{{ t('parametrage.seuils.champ.synchronisationAuto.libelle') }}</b>
              <small>{{ t('parametrage.seuils.eol.aide') }}</small>
            </span>
          </label>
          <span class="etat-eol">
            <b>{{ t(`parametrage.seuils.eol.${saisie.synchronisationAuto && !ecran.synchronisation.verrouille ? 'activee' : 'desactivee'}`) }}</b>
            <small>{{ ecran.synchronisation.derniere ? t('parametrage.seuils.eol.derniere', { le: d(new Date(ecran.synchronisation.derniere), 'heure') }) : t('parametrage.seuils.eol.jamais') }}</small>
          </span>
        </div>
        <p
          v-if="ecran.synchronisation.verrouille"
          class="aide"
        >
          {{ t('parametrage.seuils.eol.verrouille') }}
        </p>
      </Carte>
      <label
        v-if="!lecture"
        class="motif"
      >
        {{ t('parametrage.seuils.motif') }} <small>{{ t('parametrage.seuils.motif_aide') }}</small>
        <textarea
          v-model="motif"
          maxlength="2000"
        />
      </label>
      <div class="pied">
        <BoutonGeste
          :geste="ecran.modifier"
          :libelle="t('parametrage.seuils.enregistrer')"
          principal
          :occupe="!enregistrable"
          @clic="enregistrer"
        />
        <BoutonGeste
          :geste="ecran.modifier"
          :libelle="t('parametrage.seuils.annuler')"
          :occupe="modifs.length === 0"
          @clic="poser(ecran.seuils)"
        />
        <BoutonGeste
          :geste="ecran.modifier"
          :libelle="t('parametrage.seuils.defauts')"
          @clic="poser(ecran.defauts)"
        />
        <span
          class="etat"
          role="status"
        >{{ etatTexte }}</span>
      </div>
      <MessageErreur :message="erreur" />
    </div>
    <div class="colonne">
      <EffetSeuils :apercu="apercu" />
      <HistoriqueSeuils
        :historique="ecran.historique"
        :noms="ecran.noms"
      />
      <p class="aide">
        {{ t('parametrage.seuils.reserve') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.seuils { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(16rem, 1fr); gap: 1rem; align-items: start; }
.formulaire, .colonne { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .formulaire, .colonne { grid-template-columns: minmax(0, 1fr); } }
.aide { margin: 0 0 0.4rem; color: var(--texte-secondaire); font-size: 0.84rem; }
.erreur, .alerte { margin: 0.4rem 0 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.86rem; }
.eol { display: flex; flex-wrap: wrap; gap: 1rem; justify-content: space-between; align-items: flex-start; }
.interrupteur { display: flex; gap: 0.6rem; align-items: flex-start; flex: 1 1 18rem; }
.interrupteur span, .etat-eol { display: grid; gap: 0.2rem; font-size: 0.88rem; }
@media (max-width: 56.25rem) { .interrupteur span, .etat-eol { grid-template-columns: minmax(0, 1fr); } }
.interrupteur input { margin-top: 0.2rem; width: 1.1rem; height: 1.1rem; accent-color: var(--couleur-accent); }
small { color: var(--texte-secondaire); font-size: 0.8rem; font-weight: 400; }
.motif { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { .motif { grid-template-columns: minmax(0, 1fr); } }
.motif textarea { font: inherit; font-weight: 400; min-height: 3.5rem; resize: vertical; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.pied { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.etat { color: var(--texte-secondaire); font-size: 0.85rem; }
@media (max-width: 960px) { .seuils { grid-template-columns: minmax(0, 1fr); } }
</style>
