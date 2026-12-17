<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useApiAdherences } from '~/api/adherences'
import { useI18n } from 'vue-i18n'
import ArbreOrdreConstruction from '~/components/adherences/ArbreOrdreConstruction.vue'
import AttendOrdre from '~/components/adherences/AttendOrdre.vue'
import ConflitsOrdre from '~/components/adherences/ConflitsOrdre.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import type { InitiativeOrdonneeApi, OrdreConstructionApi } from '~/utils/adherences'

/**
 * Écran validé (11 décembre 2026), route `GET /adherences/ordre` ; textes dans `locales/fr/ordre.json`.
 * Ordre de construction (remplace la matrice) : par défaut un arbre graphique (`ArbreOrdreConstruction`), ou, en « Vue liste » (`?rendu=liste`, équivalent accessible de l'arbre), une liste de niveaux successifs ; un niveau suit ceux dont il dépend. Les initiatives adhérentes
 * d'un même niveau forment un groupe « à construire ensemble » (une adhérence ne donne pas d'ordre) ; un cycle de dépendances est un groupe « bloqué, à trancher ».
 * Présentation seulement : niveaux, groupes et tris viennent du serveur.
 */
const rendu = defineModel<'arbre' | 'liste'>('rendu', { default: 'arbre' })
const optionsRendu = computed(() => [
  { cle: 'arbre', libelle: t('ordre.rendu.arbre') },
  { cle: 'liste', libelle: t('ordre.rendu.liste') },
])
const choisirRendu = (cle: string): void => {
  rendu.value = cle === 'liste' ? 'liste' : 'arbre'
}
const { t } = useI18n()
const api = useApiAdherences()
const ordre = ref<OrdreConstructionApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    ordre.value = await api.lireOrdreConstruction()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
/** Les initiatives connues de la vue (avec celles sans lien), pour nommer les prérequis et dire leur démarrage. */
const connues = computed<InitiativeOrdonneeApi[]>(() => {
  const o = ordre.value
  return o === undefined ? [] : [
    ...o.niveaux.flatMap((n) => n.elements.flatMap((e) => (e.type === 'ensemble' ? e.initiatives : [e.initiative]))),
    ...o.bloques.flatMap((b) => b.initiatives),
    ...o.sansLien,
  ]
})
const titres = computed(() => new Map(connues.value.map((i) => [i.id, i.titre])))
const demarrages = computed(() => new Map(connues.value.map((i) => [i.id, i.demarrage])))
/** Par défaut, seules les initiatives liées sont montrées : celles sans aucun lien sont repliées (décision du porteur, 11 décembre 2026). */
const seulementLiees = ref(true)
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !ordre"
    @reessayer="charger"
  />
  <div
    v-else
    class="ordre"
    data-test="ordre"
  >
    <InterrupteurChoix
      :model-value="rendu"
      :options="optionsRendu"
      :etiquette="t('ordre.rendu.etiquette')"
      data-test="ordre-rendu"
      @update:model-value="choisirRendu"
    />
    <label
      v-if="ordre.sansLien.length > 0"
      class="liees"
    >
      <input
        v-model="seulementLiees"
        type="checkbox"
        data-test="ordre-seulement-liees"
      >
      {{ t('ordre.liees.etiquette') }}
    </label>
    <ConflitsOrdre
      partie="synthese"
      :ordre="ordre"
      :titres="titres"
      :demarrages="demarrages"
    />
    <GrapheEnGrand :titre="t('socle.graphe.titres.ordre_construction')">
      <ArbreOrdreConstruction
        v-if="rendu === 'arbre'"
        :ordre="ordre"
        :avec-sans-lien="!seulementLiees"
        @liste="rendu = 'liste'"
      />
    </GrapheEnGrand>
    <p
      v-if="rendu === 'liste'"
      class="intro"
    >
      {{ t('ordre.intro') }}
    </p>
    <ol
      v-if="rendu === 'liste'"
      class="niveaux"
    >
      <li
        v-for="n in ordre.niveaux"
        :key="n.rang"
        class="niveau"
        :aria-label="t('ordre.niveau', { n: n.rang })"
      >
        <h3>{{ t('ordre.niveau', { n: n.rang }) }}</h3>
        <ul class="elements">
          <li
            v-for="(e, k) in n.elements"
            :key="k"
          >
            <ul
              v-if="e.type === 'ensemble'"
              class="groupe ensemble"
              :aria-label="t('ordre.ensemble')"
            >
              <li class="etiquette">
                {{ t('ordre.ensemble') }}
              </li>
              <li
                v-for="i in e.initiatives"
                :key="i.id"
                class="initiative"
              >
                <PastillePriorite :priorite="i.priorite" />
                <IdLink
                  :id="i.id"
                  :titre="i.titre"
                />
                <AttendOrdre
                  v-if="i.attend.length > 0"
                  :ids="i.attend"
                  :titres="titres"
                />
              </li>
            </ul>
            <div
              v-else
              class="groupe seul"
            >
              <div class="initiative">
                <PastillePriorite :priorite="e.initiative.priorite" />
                <IdLink
                  :id="e.initiative.id"
                  :titre="e.initiative.titre"
                />
                <AttendOrdre
                  v-if="e.initiative.attend.length > 0"
                  :ids="e.initiative.attend"
                  :titres="titres"
                />
              </div>
            </div>
          </li>
        </ul>
      </li>
    </ol>
    <p
      v-if="ordre.sansLien.length > 0 && seulementLiees"
      class="repli"
      data-test="ordre-sans-lien-masques"
    >
      {{ t('ordre.liees.masquees', ordre.sansLien.length) }}
      <button
        type="button"
        class="lien"
        @click="seulementLiees = false"
      >
        {{ t('ordre.liees.afficher') }}
      </button>
    </p>
    <ConflitsOrdre
      partie="a_trancher"
      :ordre="ordre"
      :titres="titres"
      :demarrages="demarrages"
    />
    <section
      v-if="rendu === 'liste' && !seulementLiees && ordre.sansLien.length > 0"
      class="sans-lien"
      :aria-label="t('ordre.arbre.sans_lien')"
    >
      <h3>{{ t('ordre.arbre.sans_lien') }}</h3>
      <ul>
        <li
          v-for="i in ordre.sansLien"
          :key="i.id"
          class="initiative"
        >
          <PastillePriorite :priorite="i.priorite" />
          <IdLink
            :id="i.id"
            :titre="i.titre"
          />
        </li>
      </ul>
    </section>
    <section
      v-for="(b, k) in (rendu === 'liste' ? ordre.bloques : [])"
      :key="k"
      class="bloque"
      :aria-label="t('ordre.bloque')"
    >
      <h3>{{ t('ordre.bloque') }}</h3>
      <p>{{ t(`ordre.motif.${b.motif}`) }}</p>
      <ul>
        <li
          v-for="i in b.initiatives"
          :key="i.id"
          class="initiative"
        >
          <PastillePriorite :priorite="i.priorite" />
          <IdLink
            :id="i.id"
            :titre="i.titre"
          />
          <AttendOrdre
            v-if="i.attend.length > 0"
            :ids="i.attend"
            :titres="titres"
          />
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.ordre { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .ordre { grid-template-columns: minmax(0, 1fr); } }
.ordre > :deep([role=radiogroup]) { justify-self: start; max-width: 100%; }
.intro { margin: 0; color: var(--texte-secondaire); font-size: 0.9rem; }
ol, ul { list-style: none; margin: 0; padding: 0; }
.niveaux { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .niveaux { grid-template-columns: minmax(0, 1fr); } }
.niveau { display: grid; gap: 0.5rem; padding: 0.75rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); min-width: 0; }
@media (max-width: 56.25rem) { .niveau { grid-template-columns: minmax(0, 1fr); } }
.niveau h3, .bloque h3 { margin: 0; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--texte-secondaire); }
.elements { display: grid; gap: 0.5rem; padding-left: 1rem; border-left: 2px solid var(--bordure-forte); }
@media (max-width: 56.25rem) { .elements { grid-template-columns: minmax(0, 1fr); } }
.groupe { display: grid; gap: 0.4rem; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); min-width: 0; }
@media (max-width: 56.25rem) { .groupe { grid-template-columns: minmax(0, 1fr); } }
.ensemble { border-style: dashed; border-color: var(--couleur-accent); }
.etiquette { font-size: 0.8rem; font-weight: 600; color: var(--couleur-accent); }
.initiative { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.6rem; min-width: 0; }
.attend { font-size: 0.8rem; color: var(--texte-secondaire); }
.bloque { display: grid; gap: 0.5rem; padding: 0.75rem 0.9rem; border: 1px solid var(--statut-ecart, var(--bordure-forte)); border-radius: var(--rayon); background: var(--surface-douce); }
@media (max-width: 56.25rem) { .bloque { grid-template-columns: minmax(0, 1fr); } }
.bloque h3 { color: var(--texte); }
.liees { display: flex; align-items: center; gap: 0.4rem; justify-self: end; font-size: 0.9rem; }
.repli { margin: 0; text-align: center; color: var(--texte-secondaire); font-size: 0.9rem; border-top: 1px dashed var(--bordure-forte); padding-top: 0.6rem; }
.lien { font: inherit; padding: 0; border: 0; background: none; color: var(--couleur-accent); text-decoration: underline; cursor: pointer; }
.sans-lien { display: grid; gap: 0.5rem; padding: 0.75rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
@media (max-width: 56.25rem) { .sans-lien { grid-template-columns: minmax(0, 1fr); } }
.sans-lien h3 { margin: 0; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--texte-secondaire); }
.sans-lien ul { display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { .sans-lien ul { grid-template-columns: minmax(0, 1fr); } }
.bloque p { margin: 0; font-size: 0.9rem; }
.bloque ul { display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { .bloque ul { grid-template-columns: minmax(0, 1fr); } }
</style>
