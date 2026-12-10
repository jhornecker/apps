<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import FenetreEquipe from '~/components/parametrage/FenetreEquipe.vue'
import PastilleEcartEquipes from '~/components/parametrage/PastilleEcartEquipes.vue'
import { useEcartEquipes } from '~/composables/useEcartEquipes'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { EquipeApi, EquipesApi } from '~/utils/equipes'

/**
 * Popin réutilisable « Équipes du portefeuille » : ouvrable depuis l'exercice budgétaire, le Paramétrage ou la Roadmap, pour ajouter ou modifier une
 * équipe sans quitter l'écran. Les équipes et le voyant sont lus au serveur (`GET /equipes`, `GET /equipes/ecart`) ; chaque enregistrement annonce `change`
 * pour que l'écran d'origine relise son propre voyant. Aucun calcul ici.
 */
const props = defineProps<{ portefeuille: string; libelle: string; trimestre: string }>()
const emit = defineEmits<{ change: []; ferme: [] }>()
const { t } = useI18n()
const api = useApi()
const { formaterMontantK } = useFormatBudget()
const { lignes: ecarts, charger: chargerEcart } = useEcartEquipes()
const donnees = ref<EquipesApi | undefined>(undefined)
const fenetre = ref<'creation' | EquipeApi | null>(null)
const erreur = ref(false)
const groupe = computed(() => donnees.value?.groupes.find((g) => g.portefeuille === props.portefeuille))
const portefeuilles = computed(() => (donnees.value?.groupes ?? []).flatMap((g) => (g.portefeuille === null ? [] : [{ code: g.portefeuille, libelle: g.libelle ?? g.portefeuille }])))
const colonnes = computed<Colonne[]>(() => [
  { cle: 'libelle', libelle: t('equipes.col.libelle'), tri: false, filtre: false, entete: true },
  { cle: 'etp', libelle: t('budget.exercice_budgetaire.popin.etp'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'cout', libelle: t('budget.exercice_budgetaire.popin.cout'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'periode', libelle: t('equipes.col.periode'), tri: false, filtre: false },
  { cle: 'actions', libelle: t('equipes.col.actions'), tri: false, filtre: false },
])
const lignes = computed(() => (groupe.value?.equipes ?? []).map((e) => ({
  code: e.code, libelle: e.libelle, etp: e.personnes, equipe: e,
  cout: e.coutInternes === null && e.coutExternes === null ? null : (e.coutInternes ?? 0) + (e.coutExternes ?? 0),
  periode: periode(e),
})))
const q = (v: string): string => v.split('-').toReversed().join(' ')
const periode = (e: EquipeApi): string => (e.debut === null && e.fin === null ? t('equipes.periode.toujours') : `${e.debut === null ? '…' : q(e.debut)} → ${e.fin === null ? '…' : q(e.fin)}`)
const charger = async (): Promise<void> => {
  try {
    donnees.value = await api.lire<EquipesApi>('equipes')
    erreur.value = false
  } catch {
    erreur.value = true
  }
  await chargerEcart(props.trimestre)
}
const fait = async (): Promise<void> => {
  await charger()
  emit('change')
}
onMounted(charger)
</script>

<template>
  <Dialogue
    :titre="t('budget.exercice_budgetaire.popin.titre', { portefeuille: libelle })"
    variante="simple"
    largeur="large"
    @ferme="emit('ferme')"
  >
    <p
      v-if="erreur"
      role="alert"
    >
      {{ t('equipes.chargement_erreur') }}
    </p>
    <template v-else>
      <p class="voyant">
        <PastilleEcartEquipes
          :ligne="ecarts.get(portefeuille)"
          :trimestre="trimestre"
        />
        <span
          v-if="ecarts.get(portefeuille)?.statut === 'aucune_equipe' || ecarts.get(portefeuille) === undefined"
          class="aide"
        >{{ t('budget.exercice_budgetaire.popin.aucune') }}</span>
      </p>
      <Tableau
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="code"
        data-testid="equipes-portefeuille"
      >
        <template #cell-libelle="{ ligne }">
          {{ ligne['libelle'] }}
        </template>
        <template #cell-etp="{ ligne }">
          {{ ligne['etp'] }}
        </template>
        <template #cell-cout="{ ligne }">
          {{ ligne['cout'] === null ? t('socle.cellule.vide') : formaterMontantK(ligne['cout'] as number) }}
        </template>
        <template #cell-periode="{ ligne }">
          {{ ligne['periode'] }}
        </template>
        <template #cell-actions="{ ligne }">
          <button
            v-if="donnees?.droits.declarer"
            type="button"
            class="crayon"
            :aria-label="t('equipes.modifier', { libelle: ligne['libelle'] })"
            :title="t('equipes.modifier', { libelle: ligne['libelle'] })"
            @click="fenetre = ligne['equipe'] as EquipeApi"
          >
            <span aria-hidden="true">{{ t('equipes.glyphe_modifier') }}</span>
          </button>
        </template>
      </Tableau>
      <BoutonPlus
        v-if="donnees?.droits.declarer"
        :libelle="t('equipes.nouvelle')"
        @click="fenetre = 'creation'"
      />
    </template>
    <FenetreEquipe
      v-if="fenetre !== null && donnees"
      :equipe="fenetre === 'creation' ? undefined : fenetre"
      :portefeuille="portefeuille"
      :portefeuilles="portefeuilles"
      @fait="fait"
      @ferme="fenetre = null"
    />
    <template #pied>
      <button
        type="button"
        class="bouton principal"
        @click="emit('ferme')"
      >
        {{ t('socle.dialogue.fermer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.85rem; }
.voyant { display: flex; gap: 0.5rem; align-items: center; margin: 0 0 0.75rem; }
.crayon { font: inherit; border: 0; background: none; color: var(--couleur-accent); cursor: pointer; }
.bouton { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
</style>
