<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Chargement from '~/components/socle/Chargement.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import IdLink from '~/components/socle/IdLink.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { PassageExerciceApi, ResultatOuvertureApi } from '~/utils/passage'
import type { TjmGlobalApi } from '~/utils/tjm'

/**
 * Passage à l'exercice suivant (UX-E04-F10) : le bouton n'existe que si le serveur annonce `peutPasser` ; le dialogue montre l'aperçu tel que le serveur le calcule
 * (paramètres recopiés, run existant de l'exercice suivant, engagés reconduits, reste à faire projeté, non retenues, alertes) puis, au choix de l'architecte, ouvre
 * l'exercice par **une seule commande** (`ouvrirExerciceSuivant`) : snapshot de clôture, création, clôture, snapshot d'ouverture. `deja_ouvert` et `suivant_existant` : un message, pas de bouton.
 */
const props = defineProps<{ exercice: string; titre: string; peutPasser: boolean; annee: number; empreinte?: string | undefined; tjm?: TjmGlobalApi | undefined }>()
const emit = defineEmits<{ ouvert: [resultat: ResultatOuvertureApi] }>()
const { t } = useI18n()
const api = useApiBudget()
const f = useFormatBudget()
const { envoi, erreur, executer, dire } = useEnvoi()
const ouvre = ref(false)
const passage = ref<PassageExerciceApi | undefined>(undefined)
const titreSuivant = ref('')
const chargement = ref(false)

const ouvrir = async (): Promise<void> => {
  ouvre.value = true
  chargement.value = true
  erreur.value = ''
  try {
    passage.value = await api.lirePassageExercice({ exercice: props.exercice })
    titreSuivant.value = t('budget.passage.titre_defaut', { annee: passage.value.annee })
  } catch (e) {
    dire(e)
  } finally {
    chargement.value = false
  }
}
const fermer = (): void => {
  ouvre.value = false
  passage.value = undefined
  erreur.value = ''
}
const peutOuvrir = computed(() => passage.value?.etat === 'a_ouvrir' && titreSuivant.value.trim() !== '')
const confirmer = async (): Promise<void> => {
  if (!peutOuvrir.value) return
  let resultat: ResultatOuvertureApi | undefined
  const ok = await executer(async () => {
    resultat = await api.ouvrirExerciceSuivant({ exercice: props.exercice, ...(props.empreinte === undefined ? {} : { empreinte: props.empreinte }), titre: titreSuivant.value.trim() })
  })
  if (ok && resultat !== undefined) {
    fermer()
    emit('ouvert', resultat)
  }
}

const k = (v: number): string => f.formaterMontantK(v)
const colRun = computed<readonly Colonne[]>(() => [
  { cle: 'initiative', libelle: t('budget.passage.initiative'), entete: true }, { cle: 'nature', libelle: t('budget.passage.nature') }, { cle: 'annuel', libelle: t('budget.passage.par_an'), aligne: 'droite' },
])
const lignesRun = computed(() => (passage.value?.run.bascule ?? []).map((b) => ({ cle: b.initiative, id: b.initiative, titre: b.titre, nature: t(`budget.run_nature.${b.nature}`), annuel: k(b.annuel) })))
const colEngages = computed<readonly Colonne[]>(() => [
  { cle: 'initiative', libelle: t('budget.passage.initiative'), entete: true }, { cle: 'reste', libelle: t('budget.passage.reste_a_faire'), aligne: 'droite' },
  { cle: 'suivant', libelle: t('budget.passage.part_suivant', { annee: props.annee + 1 }), aligne: 'droite' }, { cle: 'audela', libelle: t('budget.passage.au_dela'), aligne: 'droite' },
])
const lignesEngages = computed(() => (passage.value?.engagesReconduits ?? []).map((x) => ({ cle: x.initiative, id: x.initiative, titre: x.titre, reste: k(x.resteAFaire), suivant: k(x.partSuivant), audela: k(x.auDela) })))
const colProjetes = computed<readonly Colonne[]>(() => [{ cle: 'initiative', libelle: t('budget.passage.initiative'), entete: true }, { cle: 'reste', libelle: t('budget.passage.reste_a_faire'), aligne: 'droite' }])
const lignesProjetes = computed(() => (passage.value?.projetes ?? []).map((x) => ({ cle: x.initiative, id: x.initiative, titre: x.titre, reste: k(x.resteAFaire) })))
const colNon = computed<readonly Colonne[]>(() => [{ cle: 'initiative', libelle: t('budget.passage.initiative'), entete: true }])
const lignesNon = computed(() => (passage.value?.nonRetenues ?? []).map((x) => ({ cle: x.initiative, id: x.initiative, titre: x.titre })))
const p = computed(() => passage.value?.parametres)
</script>

<template>
  <span v-if="peutPasser">
    <button
      type="button"
      class="bouton-passer"
      data-testid="passer-exercice"
      @click="ouvrir"
    >
      {{ t('budget.passage.bouton') }}
    </button>
    <Dialogue
      v-if="ouvre"
      :titre="t('budget.passage.titre', { titre })"
      @ferme="fermer"
    >
      <Chargement v-if="chargement" />
      <template v-else-if="passage">
        <p
          v-if="passage.etat === 'deja_ouvert'"
          role="status"
          data-testid="passage-deja-ouvert"
        >
          {{ t('budget.passage.deja_ouvert', { suivant: passage.suivant }) }}
        </p>
        <p
          v-else-if="passage.etat === 'suivant_existant'"
          role="alert"
          data-testid="passage-suivant-existant"
        >
          {{ t('budget.passage.suivant_existant', { suivant: passage.suivant }) }}
        </p>
        <template v-else>
          <p class="note">
            {{ t('budget.passage.note', { depuis: titre, suivant: passage.suivant }) }}
          </p>
          <MessageErreur
            v-for="a in passage.alertes"
            :key="a"
            :message="t(`budget.passage.alerte.${a}`)"
          />
          <h4>{{ t('budget.passage.parametres') }}</h4>
          <ul
            v-if="p"
            data-testid="passage-parametres"
          >
            <li
              v-if="tjm !== undefined"
              data-testid="passage-tjm"
            >
              {{ tjm.externe === null ? t('budget.passage.p.tjm_interne', { interne: f.formaterNombre(tjm.interne, 0) }) : t('budget.passage.p.tjm', { interne: f.formaterNombre(tjm.interne, 0), externe: f.formaterNombre(tjm.externe, 0) }) }}
            </li>
            <li>{{ t('budget.passage.p.jours', { valeur: p.joursProductifsEtpAn }) }}</li>
            <li>{{ t('budget.passage.p.accompagnement', { valeur: f.formaterNombre(p.accompagnementExternePct, 0) }) }}</li>
            <li>{{ t('budget.passage.p.plafond', { valeur: f.formaterNombre(p.plafondMonteeChargePct, 0) }) }}</li>
            <li v-if="p.fraisStructure !== null">
              {{ t('budget.passage.p.structure', { valeur: k(p.fraisStructure) }) }}
            </li>
            <li>{{ t('budget.passage.p.portefeuilles', { n: p.portefeuilles.length }, p.portefeuilles.length) }}</li>
            <li>{{ t('budget.passage.p.transverses', { n: p.transverses.length }, p.transverses.length) }}</li>
            <li>{{ t('budget.passage.p.enveloppes_vides') }}</li>
          </ul>
          <h4>{{ t('budget.passage.run', { annee: passage.annee }) }}</h4>
          <p data-testid="passage-run">
            {{ t('budget.passage.run_total', { total: k(passage.run.runExistantSuivant), reconduit: k(passage.run.reconduit) }) }}
          </p>
          <Tableau
            v-if="lignesRun.length > 0"
            :colonnes="colRun"
            :lignes="lignesRun"
            cle-ligne="cle"
            dense
          >
            <template #cell-initiative="{ ligne }">
              <IdLink
                :id="String(ligne['id'])"
                :titre="String(ligne['titre'])"
              />
            </template>
          </Tableau>
          <h4>{{ t('budget.passage.engages') }}</h4>
          <p
            v-if="lignesEngages.length === 0"
            class="note"
          >
            {{ t('budget.passage.rien') }}
          </p>
          <Tableau
            v-else
            :colonnes="colEngages"
            :lignes="lignesEngages"
            cle-ligne="cle"
            dense
          >
            <template #cell-initiative="{ ligne }">
              <IdLink
                :id="String(ligne['id'])"
                :titre="String(ligne['titre'])"
              />
            </template>
          </Tableau>
          <template v-if="lignesProjetes.length > 0">
            <h4>{{ t('budget.passage.projetes') }}</h4>
            <Tableau
              :colonnes="colProjetes"
              :lignes="lignesProjetes"
              cle-ligne="cle"
              dense
            >
              <template #cell-initiative="{ ligne }">
                <IdLink
                  :id="String(ligne['id'])"
                  :titre="String(ligne['titre'])"
                />
              </template>
            </Tableau>
          </template>
          <template v-if="lignesNon.length > 0">
            <h4>{{ t('budget.passage.non_retenues') }}</h4>
            <Tableau
              :colonnes="colNon"
              :lignes="lignesNon"
              cle-ligne="cle"
              dense
            >
              <template #cell-initiative="{ ligne }">
                <IdLink
                  :id="String(ligne['id'])"
                  :titre="String(ligne['titre'])"
                />
              </template>
            </Tableau>
          </template>
          <label class="champ-titre">
            {{ t('budget.passage.titre_champ') }}
            <input
              v-model="titreSuivant"
              type="text"
              maxlength="120"
              class="champ"
              data-testid="passage-titre"
            >
          </label>
          <p class="note">
            {{ t('budget.passage.cloture') }}
          </p>
        </template>
      </template>
      <MessageErreur :message="erreur" />
      <template #pied>
        <button
          type="button"
          class="btn"
          @click="fermer"
        >
          {{ t('action.annuler') }}
        </button>
        <button
          v-if="passage?.etat === 'a_ouvrir'"
          type="button"
          class="btn primaire"
          :disabled="envoi || !peutOuvrir"
          data-testid="passage-confirmer"
          @click="confirmer"
        >
          {{ t('budget.passage.confirmer', { annee: passage.annee }) }}
        </button>
      </template>
    </Dialogue>
  </span>
</template>

<style scoped>
.bouton-passer { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
h4 { margin: 1rem 0 0.3rem; font-size: 0.95rem; }
ul { margin: 0; padding-left: 1.1rem; }
.note { margin: 0.4rem 0; color: var(--texte-secondaire); }
.champ-titre { display: grid; gap: 0.3rem; margin-top: 1rem; }
@media (max-width: 56.25rem) { .champ-titre { grid-template-columns: minmax(0, 1fr); } }
.champ { font: inherit; padding: 0.4rem 0.6rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
</style>
