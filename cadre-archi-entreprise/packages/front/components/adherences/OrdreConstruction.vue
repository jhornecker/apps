<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ArbreOrdreConstruction from '~/components/adherences/ArbreOrdreConstruction.vue'
import AttendOrdre from '~/components/adherences/AttendOrdre.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import type { InitiativeOrdonneeApi, OrdreConstructionApi } from '~/utils/adherences'

/**
 * MAQUETTE SEULEMENT (route `GET /adherences/ordre` servie, écran pas encore validé) : chargé par `__MAQUETTE__`, textes dans `locales/fr/maquette.json`.
 * Ordre de construction (remplace la matrice) : par défaut un arbre graphique (`ArbreOrdreConstruction`), ou, en « Vue liste » (`?rendu=liste`, équivalent accessible de l'arbre), une liste de niveaux successifs ; un niveau suit ceux dont il dépend. Les initiatives adhérentes
 * d'un même niveau forment un groupe « à construire ensemble » (une adhérence ne donne pas d'ordre) ; un cycle de dépendances est un groupe « bloqué, à trancher ».
 * Présentation seulement : niveaux, groupes et tris viennent du serveur.
 */
const rendu = defineModel<'arbre' | 'liste'>('rendu', { default: 'arbre' })
const optionsRendu = computed(() => [
  { cle: 'arbre', libelle: t('maquette.ordre.rendu.arbre') },
  { cle: 'liste', libelle: t('maquette.ordre.rendu.liste') },
])
const choisirRendu = (cle: string): void => {
  rendu.value = cle === 'liste' ? 'liste' : 'arbre'
}
const { t } = useI18n()
const api = useApi()
const ordre = ref<OrdreConstructionApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    ordre.value = await api.lire<OrdreConstructionApi>('adherences/ordre')
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
/** Les titres connus de la vue, pour nommer les prérequis. */
const titres = computed(() => {
  const o = ordre.value
  const toutes: InitiativeOrdonneeApi[] = o === undefined ? [] : [
    ...o.niveaux.flatMap((n) => n.elements.flatMap((e) => (e.type === 'ensemble' ? e.initiatives : [e.initiative]))),
    ...o.bloques.flatMap((b) => b.initiatives),
  ]
  return new Map(toutes.map((i) => [i.id, i.titre]))
})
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
      :etiquette="t('maquette.ordre.rendu.etiquette')"
      data-test="ordre-rendu"
      @update:model-value="choisirRendu"
    />
    <ArbreOrdreConstruction
      v-if="rendu === 'arbre'"
      :ordre="ordre"
      @liste="rendu = 'liste'"
    />
    <p
      v-if="rendu === 'liste'"
      class="intro"
    >
      {{ t('maquette.ordre.intro') }}
    </p>
    <ol
      v-if="rendu === 'liste'"
      class="niveaux"
    >
      <li
        v-for="n in ordre.niveaux"
        :key="n.rang"
        class="niveau"
        :aria-label="t('maquette.ordre.niveau', { n: n.rang })"
      >
        <h3>{{ t('maquette.ordre.niveau', { n: n.rang }) }}</h3>
        <ul class="elements">
          <li
            v-for="(e, k) in n.elements"
            :key="k"
          >
            <ul
              v-if="e.type === 'ensemble'"
              class="groupe ensemble"
              :aria-label="t('maquette.ordre.ensemble')"
            >
              <li class="etiquette">
                {{ t('maquette.ordre.ensemble') }}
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
    <section
      v-for="(b, k) in (rendu === 'liste' ? ordre.bloques : [])"
      :key="k"
      class="bloque"
      :aria-label="t('maquette.ordre.bloque')"
    >
      <h3>{{ t('maquette.ordre.bloque') }}</h3>
      <p>{{ t(`maquette.ordre.motif.${b.motif}`) }}</p>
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
.ordre > :deep([role=radiogroup]) { justify-self: start; max-width: 100%; }
.intro { margin: 0; color: var(--texte-secondaire); font-size: 0.9rem; }
ol, ul { list-style: none; margin: 0; padding: 0; }
.niveaux { display: grid; gap: 0.75rem; }
.niveau { display: grid; gap: 0.5rem; padding: 0.75rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); min-width: 0; }
.niveau h3, .bloque h3 { margin: 0; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--texte-secondaire); }
.elements { display: grid; gap: 0.5rem; padding-left: 1rem; border-left: 2px solid var(--bordure-forte); }
.groupe { display: grid; gap: 0.4rem; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); min-width: 0; }
.ensemble { border-style: dashed; border-color: var(--couleur-accent); }
.etiquette { font-size: 0.8rem; font-weight: 600; color: var(--couleur-accent); }
.initiative { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.6rem; min-width: 0; }
.attend { font-size: 0.8rem; color: var(--texte-secondaire); }
.bloque { display: grid; gap: 0.5rem; padding: 0.75rem 0.9rem; border: 1px solid var(--statut-ecart, var(--bordure-forte)); border-radius: var(--rayon); background: var(--surface-douce); }
.bloque h3 { color: var(--texte); }
.bloque p { margin: 0; font-size: 0.9rem; }
.bloque ul { display: grid; gap: 0.4rem; }
</style>
