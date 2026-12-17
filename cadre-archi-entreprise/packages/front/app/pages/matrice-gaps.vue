<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux } from '~/api/enjeux'
import BandeauGaps from '~/components/gaps/BandeauGaps.vue'
import FiltresGaps from '~/components/gaps/FiltresGaps.vue'
import GrilleGaps from '~/components/gaps/GrilleGaps.vue'
import RattacherInitiative from '~/components/gaps/RattacherInitiative.vue'
import ListeEcarts from '~/components/gaps/ListeEcarts.vue'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import LegendeGaps from '~/components/gaps/LegendeGaps.vue'
import type { ActionConfig } from '~/utils/actions'
import { criteresGapsDeUrl, parametresGaps, requeteGaps, nbFiltresGaps as compterFiltres, type ColonnesGaps, type MatriceGapsApi, type NiveauGap, type PorteeGaps } from '~/utils/matrice-gaps'

/**
 * Matrice des gaps (`GET /matrice-gaps`), dans le style de la matrice des adhérences : gaps en lignes fines groupés par enjeu, initiatives en colonnes,
 * point plein (réduit) ou demi-point (y contribue). Les critères (colonnes, gaps non traités, filtres) sont dans l'URL et envoyés au serveur, qui choisit
 * les colonnes, filtre, trie, met en avant les gaps sans initiative et calcule la couverture ; ce fichier ne fait que de la présentation.
 */
const { t } = useI18n()
const api = useApiEnjeux()
const route = useRoute()
const { aRole } = useSession()
const matrice = ref<MatriceGapsApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const action = ref<{ config: ActionConfig; idObjet: string } | undefined>(undefined)
const peutLier = computed(() => aRole('architecte'))

const initiaux = criteresGapsDeUrl(route.query)
const colonnes = ref<ColonnesGaps>(initiaux.colonnes)
const portee = ref<PorteeGaps>(initiaux.portee)
const portefeuilles = ref<string[]>(initiaux.portefeuilles)
const statuts = ref<string[]>(initiaux.statuts)
const priorites = ref<string[]>(initiaux.priorites)
const criteres = computed(() => ({ colonnes: colonnes.value, portee: portee.value, portefeuilles: portefeuilles.value, statuts: statuts.value, priorites: priorites.value }))
/** Écarts aux enjeux s'ouvre en liste (E26) ; la matrice reste en second (`?affichage=matrice`). */
const affichage = ref<'liste' | 'matrice'>(route.query['affichage'] === 'matrice' ? 'matrice' : 'liste')
const optionsAffichage = computed(() => [{ cle: 'liste', libelle: t('matrice.affichage_liste') }, { cle: 'matrice', libelle: t('matrice.affichage_matrice') }])
watch(affichage, (a) => { void navigateTo({ query: { ...route.query, affichage: a === 'matrice' ? 'matrice' : undefined } }, { replace: true }) })
/** « + Rattacher une initiative » : un formulaire direct (recherche par nom ou identifiant) ; le choix ouvre la commande habituelle, qui demande le niveau. */
const gapARattacher = ref<string | undefined>(undefined)
const infosGap = computed(() => matrice.value?.groupes.flatMap((g) => g.gaps).find((g) => g.id === gapARattacher.value))
const rattacher = (gap: string): void => { gapARattacher.value = gap }
const initiativeChoisie = (initiative: string): void => {
  const gap = gapARattacher.value
  gapARattacher.value = undefined
  if (gap !== undefined) cliquer(initiative, gap, undefined)
}
const filtresOuverts = ref(false)
const idFiltres = useId()
const nbFiltres = computed(() => compterFiltres(criteres.value))

const charger = async (): Promise<void> => {
  if (matrice.value === undefined) etat.value = 'chargement'
  try {
    const m = await api.lireMatriceGaps({ requete: requeteGaps(criteres.value) })
    matrice.value = m
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(criteres, () => {
  void charger()
  // Les critères posés sont reportés dans l'URL (sans historique) ; le défaut n'y figure pas.
  void navigateTo({ query: { ...route.query, ...parametresGaps(criteres.value) } }, { replace: true })
})
const tousLesGaps = (): void => {
  portee.value = 'tous'
}
const toutVoir = (): void => {
  colonnes.value = 'toutes'
}

/** Clic sur une cellule : cellule vide → viser (choix du niveau) ; cellule remplie → retirer le lien. */
const cliquer = (initiative: string, gap: string, niveau: NiveauGap | undefined): void => {
  if (!peutLier.value) return
  action.value = niveau
    ? { idObjet: initiative, config: { cle: 'matrice_retirer', commande: 'lierInitiative', roles: ['architecte'], champs: [], constantes: { action: 'retirer', 'lien.type': 'vise', 'lien.cible': gap, 'lien.niveau': niveau } } }
    : { idObjet: initiative, config: { cle: 'matrice_ajouter', commande: 'lierInitiative', roles: ['architecte'], champs: [{ cle: 'lien.niveau', kind: 'choix', espace: 'lien_niveau', options: ['reduit', 'contribue'], requis: true }], constantes: { action: 'ajouter', 'lien.type': 'vise', 'lien.cible': gap } } }
}
const apresAction = (): void => {
  action.value = undefined
  void charger()
}
const optionsColonnes = computed(() => [
  { cle: 'visees', libelle: t('matrice.colonnes_visees') },
  { cle: 'toutes', libelle: t('matrice.colonnes_toutes') },
])
const nbGaps = computed(() => matrice.value?.groupes.reduce((n, g) => n + g.gaps.length, 0) ?? 0)
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !matrice"
    @reessayer="charger"
  />
  <div
    v-else
    class="page"
  >
    <header class="entete">
      <h1>{{ t('matrice.titre') }}</h1>
      <p>{{ t('matrice.sous_titre') }}</p>
      <BoutonExportSlide
        commande="exporterSlideGaps"
        :libelle="t('export.slide_gaps')"
        testid="exporter-slide-gaps"
      />
    </header>
    <Carte :titre="t('matrice.carte_titre')">
      <BandeauGaps
        v-model:portee="portee"
        v-model:filtres-ouverts="filtresOuverts"
        :alertes="matrice.alertes"
        :nb-filtres="nbFiltres"
        :id-filtres="idFiltres"
      />
      <p
        v-if="portee === 'non_traites'"
        class="note-portee"
        data-test="note-portee"
      >
        {{ t('matrice.seulement_non_traites') }}
        <button
          type="button"
          class="lien"
          @click="tousLesGaps"
        >
          {{ t('matrice.tous_les_gaps') }}
        </button>
      </p>
      <div class="colonnes">
        <InterrupteurChoix
          v-model="affichage"
          class="portee"
          :options="optionsAffichage"
          :etiquette="t('matrice.affichage')"
          pastilles
        />
        <InterrupteurChoix
          v-if="peutLier && affichage === 'matrice'"
          v-model="colonnes"
          class="portee"
          :options="optionsColonnes"
          :etiquette="t('matrice.colonnes')"
          pastilles
        />
        <span
          class="compte"
          role="status"
        >{{ t('matrice.colonnes_compte', { n: matrice.initiatives.length, total: matrice.totalInitiatives }, matrice.initiatives.length) }}</span>
      </div>
      <div
        v-show="filtresOuverts"
        :id="idFiltres"
        class="volet-filtres"
      >
        <FiltresGaps
          v-model:portefeuilles="portefeuilles"
          v-model:statuts="statuts"
          v-model:priorites="priorites"
          :choix-portefeuilles="matrice.portefeuilles"
          :choix-statuts="matrice.statuts"
        />
      </div>
      <EtatVide
        v-if="nbGaps === 0"
        :titre="portee === 'non_traites' ? t('matrice.vide_non_traites_titre') : t('matrice.vide_titre')"
        :texte="portee === 'non_traites' ? t('matrice.vide_non_traites_texte') : t('matrice.vide_texte')"
      >
        <template
          v-if="portee === 'non_traites'"
          #action
        >
          <button
            type="button"
            class="bouton"
            @click="tousLesGaps"
          >
            {{ t('matrice.tous_les_gaps') }}
          </button>
        </template>
      </EtatVide>
      <template v-else>
        <EtatVide
          v-if="affichage === 'matrice' && matrice.initiatives.length === 0"
          :titre="t('matrice.aucune_colonne_titre')"
          :texte="nbFiltres > 0 ? t('matrice.aucune_colonne_filtres') : peutLier ? t('matrice.aucune_colonne_texte') : t('matrice.aucune_colonne_lecture')"
          data-test="aucune-colonne"
        >
          <template
            v-if="peutLier && colonnes === 'visees'"
            #action
          >
            <button
              type="button"
              class="bouton"
              @click="toutVoir"
            >
              {{ t('matrice.colonnes_toutes') }}
            </button>
          </template>
        </EtatVide>
        <ListeEcarts
          v-if="affichage === 'liste'"
          :matrice="matrice"
          :peut-lier="peutLier"
          @rattacher="rattacher"
        />
        <template v-else>
          <GrilleGaps
            :matrice="matrice"
            :peut-lier="peutLier"
            @choisir="cliquer"
          />
          <LegendeGaps />
        </template>
      </template>
    </Carte>
    <RattacherInitiative
      v-if="gapARattacher !== undefined && infosGap"
      :gap="gapARattacher"
      :titre-gap="infosGap.titre"
      :deja-liees="Object.keys(infosGap.cellules)"
      @choisir="initiativeChoisie"
      @ferme="gapARattacher = undefined"
    />
    <FormulaireCommande
      v-if="action"
      :action="action.config"
      :id-objet="action.idObjet"
      @fait="apresAction"
      @ferme="action = undefined"
    />
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1.25rem; }
@media (max-width: 56.25rem) { .page { grid-template-columns: minmax(0, 1fr); } }
.entete h1 { margin: 0; font-size: 1.4rem; }
.entete p { margin: 0.2rem 0 0; color: var(--texte-secondaire); }
.colonnes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; margin-bottom: 1rem; }
.compte { font-size: 0.85rem; color: var(--texte-secondaire); }
.note-portee { margin: 0 0 0.9rem; font-size: 0.9rem; color: var(--texte-secondaire); }
.note-portee .lien { min-height: 1.75rem; margin-left: 0.4rem; }
.volet-filtres { margin-bottom: 1rem; padding: 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
</style>
