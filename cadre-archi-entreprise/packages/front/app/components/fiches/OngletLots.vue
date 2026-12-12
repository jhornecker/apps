<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useApiParametrage } from '~/api/parametrage'
import { useApiRoadmap } from '~/api/roadmap'
import { useApiAdherences } from '~/api/adherences'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import AjoutDependanceRapide from './AjoutDependanceRapide.vue'
import CarteLot from './CarteLot.vue'
import ConsolidationLots from './ConsolidationLots.vue'
import DemarrageLots from './DemarrageLots.vue'
import EquipeInitiative from './EquipeInitiative.vue'
import FormulaireLot from './FormulaireLot.vue'
import FriseLots from './FriseLots.vue'
import PopupsLots from './PopupsLots.vue'
import type { DependancesInitiativeApi } from '~/utils/dependances'
import { alertesAffichees, type LotInitApi, type LotsInitiativeApi } from '~/utils/lots'
import type { ChampsLot } from '~/api/roadmap.types'
import { trimestreCourant, trimestresProposes } from '~/utils/trimestres'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Onglet « Lots » de la fiche d'une initiative : consolidation calculée par le serveur (période, avancement, état d'exécution, pire
 * alerte), mini-frise et tableau des lots (titre, statut, dépendances, période). L'étape de l'initiative et l'état d'exécution sont
 * affichés séparément. Aucune notion de charge : l'extension Capacité n'est pas active. Le serveur annonce ce qui est modifiable.
 */
const props = defineProps<{ id: string }>()
const { t } = useI18n()
/** Transport brut : reste pour `definirDemarrage` (budget), migré avec son domaine. */
const api = useApi()
const apiRoadmap = useApiRoadmap()
const apiParametrage = useApiParametrage()
const apiAdherences = useApiAdherences()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<LotsInitiativeApi | undefined>(undefined)
const formulaire = ref<{ lot?: LotInitApi } | undefined>(undefined)
const popup = ref<{ genre: 'livrables' | 'alertes'; lot?: LotInitApi } | undefined>(undefined)
const ajoutRapide = ref<{ lot: string; sens: 'depend_de' | 'requis_par' } | undefined>(undefined)
const liensEntrants = ref<DependancesInitiativeApi | undefined>(undefined)
const { erreur, envoi: occupe, executer } = useEnvoi()

const charger = async (): Promise<void> => {
  try {
    donnees.value = await apiRoadmap.lireLotsInitiative({ id: props.id })
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
    return
  }
  try {
    liensEntrants.value = await apiAdherences.lireDependancesInitiative({ id: props.id })
  } catch {
    liensEntrants.value = undefined
  }
}
onMounted(charger)
watch(() => props.id, () => { etat.value = 'chargement'; formulaire.value = undefined; void charger() })

const conso = computed(() => donnees.value?.consolidation)
/** Trimestres proposés à la saisie (aide de saisie, le serveur valide) : douze à partir du démarrage de l'initiative ou du trimestre courant, plus ceux déjà saisis. */
const trimestres = computed(() => {
  const d = donnees.value?.demarrage
  const depart = d ? { annee: Number(d.slice(0, 4)), trimestre: Number(d.slice(6)) } : trimestreCourant()
  return trimestresProposes(depart, 12, [...(d ? [d] : []), ...(donnees.value?.lots ?? []).flatMap((l) => (l.demarrage ? [l.demarrage] : []))])
})

const ecrire = async (commande: () => Promise<unknown>): Promise<void> => {
  if (occupe.value) return
  await executer(commande)
  // Relire aussi après un refus : l'écran reprend l'état du serveur (un champ édité sur place ne doit pas garder la valeur refusée).
  await charger()
}
const changerStatut = (lot: LotInitApi, vers: string): Promise<void> => ecrire(() => apiRoadmap.changerStatutLot({ lot: lot.id, vers }))
const modifierDates = (lot: LotInitApi, champs: ChampsLot): Promise<void> => ecrire(() => apiRoadmap.modifierLot({ lot: lot.id, ...champs }))
const definirDemarrage = (demarrage: string | null): Promise<void> => ecrire(() => api.ecrire('commandes/definirDemarrage', 'POST', { id: props.id, demarrage }))
const affecterEquipe = (equipe: string | null): Promise<void> => ecrire(() => apiParametrage.affecterEquipeInitiative({ initiative: props.id, equipe }))
const supprimer = async (lot: LotInitApi): Promise<void> => {
  if (globalThis.window !== undefined && !globalThis.window.confirm(t('lots.action.confirmer_suppression', { id: lot.id }))) return
  await ecrire(() => apiRoadmap.supprimerLot({ lot: lot.id }))
}
const fait = async (): Promise<void> => {
  formulaire.value = undefined
  await charger()
}
const requisPar = (lot: string): readonly string[] => {
  const noeuds = liensEntrants.value?.noeuds ?? []
  return (noeuds.find((n) => n.noeud === lot)?.requisPar ?? []).map((d) => d.source)
}
const alertes = computed(() => alertesAffichees(donnees.value?.lots ?? []))
const rouges = computed(() => alertes.value.filter((a) => a.niveau === 'rouge').length)
const ajoutFait = async (): Promise<void> => {
  ajoutRapide.value = undefined
  await charger()
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !donnees || !conso"
    @reessayer="charger"
  />
  <div
    v-else
    class="lots"
  >
    <ConsolidationLots
      :conso="conso"
      :etape="donnees.etape"
    />

    <Carte :titre="t('lots.frise.titre')">
      <template #action>
        <button
          v-if="alertes.length > 0"
          type="button"
          class="synthese"
          @click="popup = { genre: 'alertes' }"
        >
          {{ t('lots.glyphe.alerte') }} {{ t('lots.alertes.synthese', { n: alertes.length }) }}<template v-if="rouges > 0">
            · {{ t('lots.alertes.rouges', { n: rouges }) }}
          </template>
        </button>
      </template>
      <DemarrageLots
        :demarrage="donnees.demarrage"
        :modifiable="donnees.modifiable"
        :occupe="occupe"
        :trimestres="trimestres"
        @definir="definirDemarrage"
        @ajouter="formulaire = {}"
      />
      <EquipeInitiative
        :equipe="donnees.equipeInitiative ?? null"
        :choix="donnees.choixEquipes ?? []"
        :modifiable="donnees.modifiable"
        :occupe="occupe"
        @definir="affecterEquipe"
      />
      <MessageErreur
        :message="erreur"
      />
      <p
        v-if="donnees.lots.length === 0"
        class="vide"
      >
        {{ t('lots.vide') }}
      </p>
      <ol
        v-else
        class="frise-cartes"
        :aria-label="t('lots.frise.titre')"
      >
        <CarteLot
          v-for="l in donnees.lots"
          :key="l.id"
          :lot="l"
          :modifiable="donnees.modifiable"
          :occupe="occupe"
          :requis-par="requisPar(l.id)"
          :trimestres="trimestres"
          :choix="donnees.choixEquipes ?? []"
          :equipe-initiative="donnees.equipeInitiative ?? null"
          :demarrage-initiative="donnees.demarrage"
          :reste="donnees.reste"
          :duree-initiative="donnees.dureeTrimestres"
          @statut="changerStatut(l, $event)"
          @modifier="formulaire = { lot: l }"
          @supprimer="supprimer(l)"
          @livrables="popup = { genre: 'livrables', lot: l }"
          @alertes="popup = { genre: 'alertes', lot: l }"
          @ajouter="ajoutRapide = { lot: l.id, sens: $event }"
          @dates="modifierDates(l, $event)"
        />
        <li
          v-if="donnees.modifiable"
          class="decouper"
        >
          <button
            type="button"
            @click="formulaire = {}"
          >
            {{ t('lots.frise.ajouter') }}
          </button>
        </li>
      </ol>
      <FriseLots
        v-if="donnees.lots.length > 0"
        :lots="donnees.lots"
      />
    </Carte>

    <Dialogue
      v-if="formulaire"
      variante="tiroir"
      :titre="formulaire.lot ? t('lots.formulaire.titre_modif', { id: formulaire.lot.id }) : t('lots.formulaire.titre_ajout')"
      @ferme="formulaire = undefined"
    >
      <p class="somme">
        {{ t('lots.panneau.somme', { somme: donnees.minimum, total: donnees.dureeTrimestres ?? donnees.minimum }) }}
        <strong v-if="donnees.reste > 0">{{ t('lots.panneau.reste', { n: donnees.reste }) }}</strong>
      </p>
      <FormulaireLot
        :initiative="id"
        :lot="formulaire.lot"
        :reste="donnees.reste"
        :duree-initiative="donnees.dureeTrimestres"
        :choix="donnees.choixEquipes ?? []"
        :equipe-initiative="donnees.equipeInitiative ?? null"
        :estimation-jours="donnees.estimationJours"
        :demarrage-initiative="donnees.demarrage"
        @fait="fait"
        @annule="formulaire = undefined"
      />
    </Dialogue>

    <PopupsLots
      v-if="popup"
      :popup="popup"
      :lots="donnees.lots"
      @ferme="popup = undefined"
    />
    <AjoutDependanceRapide
      v-if="ajoutRapide"
      :lot="ajoutRapide.lot"
      :sens="ajoutRapide.sens"
      :initiative="id"
      @fait="ajoutFait"
      @annule="ajoutRapide = undefined"
    />
  </div>
</template>

<style scoped>
.lots { display: grid; gap: 1.25rem; }

.vide { margin: 0.75rem 0 0; color: var(--texte-secondaire); }
.frise-cartes { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 0.75rem; }
.decouper { display: grid; place-items: center; min-height: 6rem; border: 2px dashed var(--bordure); border-radius: var(--rayon); }
.decouper button, .synthese { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.synthese { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); border-color: var(--statut-ecart); margin-right: 0.5rem; }
.somme { margin: 0; display: flex; gap: 1rem; flex-wrap: wrap; color: var(--texte-secondaire); }
</style>
