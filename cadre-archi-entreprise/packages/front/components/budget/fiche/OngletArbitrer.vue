<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import IdLink from '~/components/socle/IdLink.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { COULEURS_PRIORITE, useGrilleGestes } from '~/composables/useGrilleGestes'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { lireErreurApi } from '~/utils/actions'
import { ligneDeFiche, type FicheArbitrageApi } from '~/utils/fiche-arbitrage'

/**
 * Onglet « Arbitrer » de la fiche commune (UX-E04-F07) : priorité, démarrage, durée, build de l'exercice et annotation, chacun écrit dès le choix par la
 * commande existante (V7-4) ; le report et la durée effective sont ceux du serveur. Un contrôle n'est actif que si `edition` ET le droit annoncé.
 */
const props = defineProps<{ fiche: FicheArbitrageApi; edition: boolean }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const api = useApi()
const { formaterK } = useFormatBudget()
const ligne = computed(() => ligneDeFiche(props.fiche))
const a = computed(() => props.fiche.arbitrage)
const droits = computed(() => props.fiche.droits)
const gestes = useGrilleGestes(() => emit('modifie'), computed(() => props.edition), () => props.fiche.exercice)
const { refusBuild, valeurPriorite, optionsPriorite, libelleOption, editablePriorite, choisirPriorite, choisirDemarrage, choisirDuree, choisirBuild, libelleTrimestre, videDemarrage } = gestes
const annee = computed(() => Number(props.fiche.exercice.slice(-4)))
const k = (euros: number): string => formaterK(euros)

const annotation = ref(a.value.annotation ?? '')
watch(() => a.value.annotation, (v) => { annotation.value = v ?? '' })
const { erreur: erreurNote, executer } = useEnvoi()
const enregistrerNote = async (): Promise<void> => {
  const texte = annotation.value.trim()
  let conflit = false
  const ok = await executer(async () => {
    try {
      await api.ecrire('commandes/definirAnnotationArbitrage', 'POST', { id: props.fiche.initiative, empreinte: props.fiche.budget.empreinte, exercice: props.fiche.exercice, annotation: texte === '' ? null : texte })
    } catch (e) {
      conflit = lireErreurApi(e).code === 'conflit_modification'
      throw e
    }
  })
  // Conflit d'empreinte : le message reste affiché et la fiche est relue ; si la note a changé entre-temps, le champ reprend la note à jour.
  if (ok || conflit) emit('modifie')
}
const noteModifiee = computed(() => annotation.value.trim() !== (a.value.annotation ?? ''))
</script>

<template>
  <div
    class="arbitrer"
    data-testid="onglet-arbitrer"
  >
    <p
      v-if="!edition"
      class="discret"
      data-testid="fiche-lecture"
    >
      {{ t('budget.fiche.lecture') }}
    </p>
    <MessageErreur :message="refusBuild === null ? gestes.erreur.value : ''" />
    <dl class="champs">
      <dt>{{ t('budget.fiche.priorite') }}</dt>
      <dd>
        <PastilleValeur
          :valeur="valeurPriorite(ligne)"
          :options="optionsPriorite(ligne)"
          :libelles="libelleOption"
          :vide="t('budget.grille.non_retenue')"
          :couleurs="COULEURS_PRIORITE"
          :etiquette="t('budget.grille.changer_priorite', { id: fiche.initiative })"
          :menu="t('budget.grille.menu_priorite')"
          :modifiable="editablePriorite(ligne)"
          @choisi="(v) => choisirPriorite(ligne, v)"
        />
      </dd>
      <dt>{{ t('budget.fiche.demarrage') }}</dt>
      <dd>
        <PastilleValeur
          :valeur="a.demarrage"
          :options="fiche.options.demarrages"
          :libelles="libelleTrimestre"
          :vide="videDemarrage(ligne)"
          :etiquette="t('budget.grille.changer_demarrage', { id: fiche.initiative })"
          :menu="t('budget.grille.menu_demarrage')"
          :modifiable="edition && droits.planification"
          :effacable="a.demarrage !== null"
          @choisi="(v) => choisirDemarrage(ligne, v)"
        />
      </dd>
      <dt>{{ t('budget.fiche.duree') }}</dt>
      <dd>
        <PastilleValeur
          :valeur="String(a.dureeReference)"
          :options="fiche.options.durees.map(String)"
          :libelles="(c) => t('budget.grille.duree', { n: c })"
          :vide="''"
          :etiquette="t('budget.grille.changer_duree', { id: fiche.initiative })"
          :menu="t('budget.grille.menu_duree')"
          :modifiable="edition && droits.planification"
          @choisi="(v) => choisirDuree(ligne, v)"
        />
      </dd>
      <dt>{{ t('budget.fiche.build', { annee }) }}</dt>
      <dd>
        <ChampSaisie
          :model-value="a.buildExercice / 1000"
          :etiquette="t('budget.grille.changer_build', { id: fiche.initiative })"
          :modifiable="edition && droits.etalement"
          :erreur="refusBuild?.message ?? ''"
          effacable
          @valider="(v) => choisirBuild(ligne, v)"
        />
        <small class="discret">
          {{ t('budget.etaler.nominal', { montant: k(a.buildNominalExercice) }) }} · {{ t('budget.fiche.plafond', { montant: k(a.plafondBuildExercice) }) }}
        </small>
      </dd>
      <dt>{{ t('budget.fiche.report') }}</dt>
      <dd data-testid="fiche-report">
        {{ a.report > 0 ? k(a.report) : '—' }}
      </dd>
      <dt>{{ t('budget.fiche.duree_effective') }}</dt>
      <dd data-testid="fiche-duree-effective">
        {{ t('budget.grille.duree', { n: a.dureeEffective }) }}
        <small
          v-if="a.etalee && a.report > 0"
          class="discret"
        >{{ t('budget.grille.etalee', { de: a.dureeReference, a: a.dureeEffective }) }}</small>
      </dd>
    </dl>
    <section>
      <h4>{{ t('budget.fiche.alertes') }}</h4>
      <p
        v-if="a.alertes.length === 0"
        class="discret"
      >
        {{ t('budget.fiche.aucune_alerte') }}
      </p>
      <ul
        v-else
        class="alertes"
      >
        <li
          v-for="al in a.alertes"
          :key="al"
        >
          {{ t(`budget.grille.alerte.${al}`) }}
          <template v-if="al === 'dependance_non_tenue'">
            <IdLink
              v-for="d in a.dependancesNonTenues"
              :id="d"
              :key="d"
            />
          </template>
        </li>
      </ul>
    </section>
    <section>
      <label for="annotation-arbitrage"><h4>{{ t('budget.fiche.annotation') }}</h4></label>
      <textarea
        v-if="edition && droits.annotation"
        id="annotation-arbitrage"
        v-model="annotation"
        class="note"
        rows="3"
        maxlength="500"
        :placeholder="t('budget.fiche.annotation_placeholder')"
        data-testid="annotation"
      />
      <p
        v-else
        class="texte-note"
        data-testid="annotation-lecture"
      >
        {{ a.annotation ?? '—' }}
      </p>
      <template v-if="edition && droits.annotation">
        <small class="discret">{{ t('budget.fiche.annotation_compteur', { n: annotation.length }) }}</small>
        <MessageErreur :message="erreurNote" />
        <button
          type="button"
          class="bouton"
          :disabled="!noteModifiee"
          data-testid="annotation-enregistrer"
          @click="enregistrerNote"
        >
          {{ t('budget.fiche.annotation_enregistrer') }}
        </button>
      </template>
    </section>
  </div>
</template>

<style scoped>
.arbitrer { display: grid; gap: 1rem; min-width: 0; }
.champs { display: grid; grid-template-columns: minmax(8rem, auto) 1fr; gap: 0.6rem 1rem; margin: 0; align-items: center; }
.champs dt { color: var(--texte-secondaire); }
.champs dd { margin: 0; display: grid; gap: 0.2rem; justify-items: start; }
h4 { margin: 0 0 0.3rem; }
.discret { margin: 0; color: var(--texte-secondaire); font-size: 0.8rem; }
.alertes { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.25rem; }
.note { width: 100%; box-sizing: border-box; resize: vertical; font: inherit; padding: 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.texte-note { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.bouton { justify-self: start; font: inherit; padding: 0.4rem 1rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.bouton:disabled { opacity: 0.5; cursor: default; }
</style>
