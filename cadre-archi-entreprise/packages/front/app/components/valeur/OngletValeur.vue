<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import AttenduValeur from '~/components/valeur/AttenduValeur.vue'
import AxesValeur from '~/components/valeur/AxesValeur.vue'
import CalculValeur from '~/components/valeur/CalculValeur.vue'
import RemplirValeurAssistant from '~/components/valeur/RemplirValeurAssistant.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useValeurBrouillon } from '~/composables/useValeurBrouillon'
import type { AxeValeur, InitiativeValeur } from '~/utils/valeur'

/**
 * Onglet Valeur de la fiche initiative (UX-E08-F03, maquette `docs/maquettes/valeur/index.html`, écran 1) : quatre notes sur 5, taille WSJF (1, 2, 3, 5, 8), nature et description libre,
 * carte « Calculé » rendue par l'aperçu serveur. Brouillon local ; « Enregistrer » envoie la seule commande `noterValeur`, puis la fiche se relit, même en cas
 * d'échec (le message reste). Hors droit d'écrire (annoncé par l'aperçu) : lecture seule, aucun bouton d'écriture. Ni horizon ni coût ici (F03 Q2).
 */
const props = defineProps<{ id: string; titre: string; portefeuille: string | null; initiative: InitiativeValeur; integre?: boolean; qualifiees?: number; qualifieesAvant?: number }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { libelle, charger } = useParametrage()
void charger()
const { brouillon, apercu, apercuLu, nbChangements, apercuAJour, modifie, erreurApercu, enregistrer, annuler, envoi, erreur } = useValeurBrouillon(toRef(props, 'id'), toRef(props, 'initiative'))
const modifiable = computed(() => apercu.value?.modifiable === true)
const enregistre = ref(false)
const noter = (axe: AxeValeur, note: number | null): void => {
  brouillon.notes[axe] = note
  enregistre.value = false
}
const tailler = (taille: number | null): void => {
  brouillon.taille = taille
  enregistre.value = false
}
const valider = async (): Promise<void> => {
  enregistre.value = await enregistrer()
  emit('change')
}
/** Dans l'onglet « Qualification et valeur », un seul bouton Enregistrer pour tout l'onglet : il pilote ce composant par ces membres. */
defineExpose({ valider, annuler, modifie, envoi, apercuAJour, modifiable, nbChangements })
</script>

<template>
  <div
    v-if="integre"
    class="valeur-integre"
  >
    <Carte :titre="t('valeur.integre.titre')">
      <template #action>
        <small class="indice">{{ modifiable ? t('valeur.integre.indice_modif') : '' }}</small>
      </template>
      <RemplirValeurAssistant
        v-if="apercu?.remplirAssistant"
        :geste="apercu.remplirAssistant"
      />
      <AxesValeur
        compact
        :notes="brouillon.notes"
        :taille="brouillon.taille"
        :modifiable="modifiable"
        @noter="noter"
        @taille="tailler"
      />
      <AttenduValeur
        v-model:nature="brouillon.nature"
        v-model:valeur-attendue="brouillon.valeurAttendue"
        integre
        :modifiable="modifiable"
      />
    </Carte>
    <Carte
      class="calcule"
      :titre="modifie ? t('valeur.integre.calcule_direct') : t('valeur.integre.calcule')"
    >
      <CalculValeur
        v-if="apercu"
        compact
        :apercu="apercu"
        :avant="modifie ? apercuLu : null"
        :qualifiees="qualifiees"
        :qualifiees-avant="qualifieesAvant"
        :taille="brouillon.taille"
      />
      <Chargement v-else-if="!erreurApercu" />
      <MessageErreur :message="erreurApercu" />
    </Carte>
    <MessageErreur :message="erreur" />
  </div>
  <div
    v-else
    class="valeur"
  >
    <Carte class="niveau">
      <header class="tete">
        <IdLink :id="id" />
        <h2>{{ titre }}</h2>
        <Pill
          v-if="portefeuille"
          :libelle="libelle(portefeuille)"
        />
        <span class="facultatives">{{ t('valeur.onglet.facultatives') }}</span>
        <RemplirValeurAssistant
          v-if="apercu?.remplirAssistant"
          :geste="apercu.remplirAssistant"
        />
      </header>
      <div class="corps">
        <span class="k">{{ t('valeur.onglet.niveau') }}</span>
        <AxesValeur
          :notes="brouillon.notes"
          :taille="brouillon.taille"
          :modifiable="modifiable"
          @noter="noter"
          @taille="tailler"
        />
      </div>
    </Carte>
    <div class="droite">
      <AttenduValeur
        v-model:nature="brouillon.nature"
        v-model:valeur-attendue="brouillon.valeurAttendue"
        :modifiable="modifiable"
      />
      <Carte :titre="t('valeur.calcul.titre')">
        <CalculValeur
          v-if="apercu"
          :apercu="apercu"
          :taille="brouillon.taille"
        />
        <Chargement v-else-if="!erreurApercu" />
        <MessageErreur :message="erreurApercu" />
      </Carte>
    </div>
    <div
      v-if="modifiable"
      class="actions"
    >
      <button
        type="button"
        class="bouton principal"
        :disabled="!modifie || !apercuAJour || envoi"
        @click="valider"
      >
        {{ t('valeur.onglet.enregistrer') }}
      </button>
      <button
        type="button"
        class="bouton"
        :disabled="!modifie || envoi"
        @click="annuler"
      >
        {{ t('valeur.onglet.annuler') }}
      </button>
      <span
        v-if="enregistre && !modifie"
        class="enregistre"
        role="status"
      >{{ t('valeur.onglet.enregistre') }}</span>
      <MessageErreur :message="erreur" />
    </div>
    <p
      v-else-if="apercu"
      class="lecture"
    >
      {{ t('valeur.onglet.lecture_seule') }}
    </p>
  </div>
</template>

<style scoped>
.valeur { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
.valeur-integre { display: grid; grid-template-columns: minmax(0, 1fr) minmax(16rem, 22rem); gap: 1rem; align-items: start; min-width: 0; }
.valeur-integre > :deep(.erreur), .valeur-integre > :deep([role='alert']) { grid-column: 1 / -1; }
.indice { color: var(--texte-secondaire); font-size: 0.84rem; }
@media (max-width: 52rem) { .valeur-integre { grid-template-columns: minmax(0, 1fr); } }
.valeur-integre :deep(.puces) { margin-bottom: 0.8rem; }
.calcule { background: var(--surface-douce); }
.droite { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .droite { grid-template-columns: minmax(0, 1fr); } }
.niveau { padding: 0; }
.tete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1rem; padding: 0.75rem 1.1rem; border-bottom: 1px solid var(--bordure); }
.tete h2 { margin: 0; font-size: 1rem; }
.facultatives { margin-left: auto; color: var(--texte-secondaire); font-size: 0.84rem; }
.corps { padding: 1rem 1.1rem; }
.k { display: block; margin-bottom: 0.3rem; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.actions { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.actions .erreur { margin: 0; }
.enregistre { color: var(--texte-secondaire); font-size: 0.875rem; }
.lecture { grid-column: 1 / -1; margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
@media (max-width: 52rem) { .valeur { grid-template-columns: minmax(0, 1fr); } }
</style>
