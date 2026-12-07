<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BlocAdequation from '~/components/notation/BlocAdequation.vue'
import BlocARevoir from '~/components/notation/BlocARevoir.vue'
import BlocCriticite from '~/components/notation/BlocCriticite.vue'
import BlocSante from '~/components/notation/BlocSante.vue'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import PanneauResultat from '~/components/notation/PanneauResultat.vue'
import { useNotationBrouillon } from '~/composables/useNotationBrouillon'
import { useSignalRevue } from '~/composables/useSignalRevue'
import type { OngletNotationApi } from '~/utils/notation'

/**
 * Onglet Notation d'une application (UX-E10-F08, maquette 06) : la saisie est un brouillon local, l'aperçu du serveur se relance à
 * chaque changement ; « Enregistrer » envoie une seule commande (`noterApplication`), puis la fiche se relit, même en cas d'échec. Le front n'affiche que ce que le serveur rend.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { texteSignal } = useSignalRevue()
const api = useApi()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const lu = ref<OngletNotationApi | null>(null)
const vue = ref('application')
const { brouillon, apercu, apercuAJour, modifie, erreurApercu, enregistrer, annuler, envoi, erreur } = useNotationBrouillon(lu)
const enregistre = ref(false)

const charger = async (): Promise<void> => {
  try {
    lu.value = await api.lire<OngletNotationApi>(`applications/${encodeURIComponent(props.id)}/notation/onglet`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => {
  etat.value = 'chargement'
  void charger()
})
watch(vue, (v) => {
  if (v === 'parc') void navigateTo('/notation')
})
const relire = async (): Promise<void> => {
  await charger()
  emit('change')
}
const valider = async (): Promise<void> => {
  enregistre.value = false
  // Écrit ou refusé, la fiche se relit : ce qui s'affiche est l'état du serveur (le message d'erreur reste).
  enregistre.value = await enregistrer()
  await relire()
}
const modifiable = computed(() => lu.value?.gestes.noter.permis === true)
const vues = computed(() => [{ cle: 'application', libelle: t('notation.onglet.une_application') }, { cle: 'parc', libelle: t('notation.onglet.tout_le_parc') }])
/** Pastille d'état de la revue : le premier signal, ou l'état ; la date d'un signal est formatée ici. */
const pastilleRevue = computed(() => {
  const r = lu.value?.notation.revue
  if (r === undefined) return null
  const s = lu.value?.signaux[0]
  if (r.aRevoir && s !== undefined) return { libelle: t('notation.onglet.revue_a_revoir', { motif: texteSignal(s) }), couleur: 'attente' as const }
  return { libelle: t(`notation.onglet.revue_${r.statut}`), couleur: r.statut === 'a_jour' ? ('conforme' as const) : ('brouillon' as const) }
})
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
    <div class="outils">
      <InterrupteurChoix
        v-model="vue"
        :options="vues"
        :etiquette="t('notation.onglet.bascule')"
      />
      <span class="espace" />
      <Pill
        v-if="pastilleRevue"
        class="etat-revue"
        :libelle="pastilleRevue.libelle"
        :couleur="pastilleRevue.couleur"
      />
    </div>
    <div class="grille">
      <div class="colonne">
        <section class="assistant">
          <span class="titre">{{ t('notation.onglet.assistant_titre') }}</span>
          <small>{{ t('notation.onglet.assistant_texte') }}</small>
          <span class="espace" />
          <BoutonGeste
            :geste="lu.gestes.assistant"
            :libelle="t('notation.onglet.assistant_bouton')"
          />
        </section>
        <p
          v-if="!modifiable"
          class="lecture"
        >
          {{ t('notation.onglet.lecture_seule') }}
        </p>
        <BlocCriticite
          v-model:criticite="brouillon.criticite"
          v-model:utilisateurs="brouillon.utilisateurs"
          :modifiable="modifiable"
          :trace-utilisateurs="lu.notation.nombreUtilisateurs"
        />
        <BlocSante
          v-model:brouillon="brouillon"
          :lu="lu"
          :apercu="apercu"
          :modifiable="modifiable"
          @change="relire"
        />
        <BlocAdequation
          v-model:brouillon="brouillon"
          :lu="lu"
          :apercu="apercu"
          :modifiable="modifiable"
        />
        <div
          v-if="modifiable"
          class="pied"
        >
          <button
            type="button"
            class="bouton principal"
            :disabled="envoi || !modifie || !apercuAJour"
            @click="valider"
          >
            {{ t('notation.onglet.enregistrer') }}
          </button>
          <button
            type="button"
            class="bouton"
            :disabled="envoi || !modifie"
            @click="annuler"
          >
            {{ t('notation.onglet.annuler') }}
          </button>
          <span
            v-if="enregistre && !modifie"
            role="status"
            class="ok"
          >{{ t('notation.onglet.enregistre') }}</span>
          <span class="espace" />
          <span class="discret">{{ t('notation.onglet.pied_aide') }}</span>
          <MessageErreur :message="erreur" />
        </div>
      </div>
      <div class="colonne">
        <PanneauResultat
          v-model:brouillon="brouillon"
          :apercu="apercu"
          :modifiable="modifiable"
        />
        <MessageErreur :message="erreurApercu ? t('notation.onglet.apercu_erreur', { erreur: erreurApercu }) : ''" />
        <BlocARevoir
          :application="lu.application.id"
          :revue="lu.notation.revue"
          :signaux="lu.signaux"
          :horizon-mois="lu.notation.seuils.horizonFinSupportMois"
          :geste="lu.gestes.revue"
          @change="relire"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.notation { display: grid; gap: 1rem; }
.outils { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.espace { flex: 1; }
.etat-revue { white-space: normal; }
.grille { display: grid; grid-template-columns: minmax(0, 1fr) 22rem; gap: 1rem; align-items: start; }
.colonne { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
.assistant { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7rem; padding: 0.8rem 1.1rem; background: var(--provenance-assistant-fond); border: 1px solid color-mix(in srgb, var(--provenance-assistant-texte) 25%, var(--surface)); border-radius: var(--rayon); }
.assistant .titre { font-weight: 700; }
.assistant small { color: var(--texte-secondaire); font-size: 0.85rem; }
.lecture { margin: 0; color: var(--texte-secondaire); font-size: 0.88rem; }
.pied { position: sticky; bottom: 0; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; padding: 0.7rem 1.1rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau); }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.ok { color: color-mix(in srgb, var(--statut-conforme) 60%, var(--texte)); font-size: 0.85rem; font-weight: 600; }
@media (max-width: 62.5rem) { .grille { grid-template-columns: minmax(0, 1fr); } }
</style>
