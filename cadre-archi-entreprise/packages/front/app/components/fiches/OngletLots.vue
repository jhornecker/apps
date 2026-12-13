<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useApiRoadmap } from '~/api/roadmap'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import FormulaireLot from './FormulaireLot.vue'
import PopupsLots from './PopupsLots.vue'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'
import { alertesAffichees, couleurStatutLot, dependances, livrablesDe, type LotInitApi, type LotsInitiativeApi } from '~/utils/lots'
import { lienFiche } from '~/utils/ids'
import { texteEquipe } from '~/utils/equipes'
import { partiesTrimestre } from '~/utils/trimestres'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Onglet « Lots » de la fiche d'une initiative : consolidation calculée par le serveur (période, avancement, état d'exécution, pire
 * alerte), mini-frise et tableau des lots (titre, statut, dépendances, période). L'étape de l'initiative et l'état d'exécution sont
 * affichés séparément. Aucune notion de charge : l'extension Capacité n'est pas active. Le serveur annonce ce qui est modifiable.
 */
const props = defineProps<{ id: string }>()
const { t } = useI18n()
const apiRoadmap = useApiRoadmap()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<LotsInitiativeApi | undefined>(undefined)
const formulaire = ref<{ lot?: LotInitApi } | undefined>(undefined)
const popup = ref<{ genre: 'livrables' | 'alertes'; lot?: LotInitApi } | undefined>(undefined)
const { erreur, envoi: occupe, executer } = useEnvoi()

const charger = async (): Promise<void> => {
  try {
    donnees.value = await apiRoadmap.lireLotsInitiative({ id: props.id })
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
    return
  }
}
onMounted(charger)
watch(() => props.id, () => { etat.value = 'chargement'; formulaire.value = undefined; void charger() })

const conso = computed(() => donnees.value?.consolidation)
const ecrire = async (commande: () => Promise<unknown>): Promise<void> => {
  if (occupe.value) return
  await executer(commande)
  // Relire aussi après un refus : l'écran reprend l'état du serveur (un champ édité sur place ne doit pas garder la valeur refusée).
  await charger()
}
const changerStatut = (lot: LotInitApi, vers: string): Promise<void> => ecrire(() => apiRoadmap.changerStatutLot({ lot: lot.id, vers }))
const supprimer = async (lot: LotInitApi): Promise<void> => {
  if (globalThis.window !== undefined && !globalThis.window.confirm(t('lots.action.confirmer_suppression', { id: lot.id }))) return
  await ecrire(() => apiRoadmap.supprimerLot({ lot: lot.id }))
}
const fait = async (): Promise<void> => {
  formulaire.value = undefined
  await charger()
}
const alertes = computed(() => alertesAffichees(donnees.value?.lots ?? []))
const rouges = computed(() => alertes.value.filter((a) => a.niveau === 'rouge').length)
const trim = (q: string): string => t('lots.dates.trimestre_valeur', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
const periode = (p: { debut: string; fin: string } | null): string => (p === null ? '' : t('lots.periode_valeur', { debut: trim(p.debut), fin: trim(p.fin) }))
const optionsStatut = (l: LotInitApi): { valeur: string; libelle: string; couleur: ReturnType<typeof couleurStatutLot> }[] => l.statutsAtteignables.map((x) => ({ valeur: x, libelle: t(`lots.statut.${x}`), couleur: couleurStatutLot(x) }))
const court = (cible: string): string => (cible.startsWith(`${props.id}-`) ? cible.slice(props.id.length + 1) : cible)
const nonTenu = (l: LotInitApi, cible: string): boolean => (l.alertesDependances ?? []).some((a) => a.cible === cible)
const numero = (id: string): string => (id.includes('-') ? id.slice(id.lastIndexOf('-') + 1) : id)
const livrablesTexte = (l: LotInitApi): string => livrablesDe(l).join(', ')
const premiereRouge = computed(() => alertes.value.find((a) => a.niveau === 'rouge'))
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
    <p class="resume">
      <span>
        <strong>{{ t('lots.realisation.livres', { livres: conso.avancement.livres, total: conso.avancement.total }, conso.avancement.livres) }}</strong>
        <template v-if="conso.avancement.total > 0">&nbsp;· {{ t(`lots.etat_min.${conso.etat}`) }}</template>
        <template v-if="conso.periode">&nbsp;· {{ periode(conso.periode) }}</template>
      </span>
      <button
        v-if="rouges > 0"
        type="button"
        class="rouge"
        @click="popup = { genre: 'alertes' }"
      >
        {{ t('lots.realisation.alerte_rouge', { n: rouges }, rouges) }}<template v-if="premiereRouge?.cible">
          : {{ t('lots.realisation.prerequis', { cible: premiereRouge.cible }) }}
        </template>
      </button>
    </p>

    <section class="bloc">
      <MessageErreur :message="erreur" />
      <p
        v-if="donnees.lots.length === 0"
        class="vide"
      >
        {{ t('lots.vide') }}
      </p>
      <table
        v-else
        class="table-lots"
      >
        <caption class="sr-only">
          {{ t('lots.realisation.titre') }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {{ t('lots.realisation.col.lot') }}
            </th>
            <th scope="col">
              {{ t('lots.realisation.col.etat') }}
            </th>
            <th scope="col">
              {{ t('lots.realisation.col.periode') }}
            </th>
            <th scope="col">
              {{ t('lots.realisation.col.equipe') }}
            </th>
            <th scope="col">
              {{ t('lots.realisation.col.depend_de') }}
            </th>
            <th scope="col">
              {{ t('lots.realisation.col.livrables') }}
            </th>
            <th
              v-if="donnees.modifiable"
              scope="col"
            >
              <span class="sr-only">{{ t('lots.colonne.actions') }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in donnees.lots"
            :key="l.id"
          >
            <th scope="row">
              <code>{{ numero(l.id) }}</code> · {{ l.titre }}
            </th>
            <td>
              <PastilleEditable
                :couleur="couleurStatutLot(l.statut)"
                :libelle="t(`lots.statut.${l.statut}`)"
                :options="donnees.modifiable ? optionsStatut(l) : []"
                :etiquette="`${t('lots.action.changer_statut')} : ${t(`lots.statut.${l.statut}`)}`"
                :menu="t('lots.action.menu')"
                :occupe="occupe"
                @choisi="changerStatut(l, $event)"
              />
            </td>
            <td class="periode">
              {{ periode(l.periode) || t('lots.realisation.sans_periode') }}
              <span
                v-if="l.demarrage === null || l.demarrage === undefined || (l.suiteDe ?? null) !== null"
                class="suite"
              >{{ t('lots.realisation.a_la_suite') }}</span>
            </td>
            <td>{{ texteEquipe(l.equipeEffective) || '—' }}</td>
            <td>
              <template v-if="dependances(l).length > 0">
                <span
                  v-for="d in dependances(l)"
                  :key="d.cible"
                  class="dep"
                >
                  <NuxtLink
                    v-if="court(d.cible) !== d.cible"
                    :to="lienFiche(d.cible)"
                    class="id-link"
                  >{{ court(d.cible) }}</NuxtLink>
                  <IdLink
                    v-else
                    :id="d.cible"
                  />
                  <button
                    v-if="nonTenu(l, d.cible)"
                    type="button"
                    class="rouge"
                    @click="popup = { genre: 'alertes', lot: l }"
                  >· {{ t('lots.realisation.non_tenu') }}</button>
                </span>
              </template>
              <template v-else>
                {{ t('lots.realisation.aucune') }}
              </template>
            </td>
            <td class="discret">
              {{ livrablesTexte(l) || t('lots.realisation.aucun') }}
            </td>
            <td
              v-if="donnees.modifiable"
              class="actions"
            >
              <button
                type="button"
                class="geste bouton petit"
                :aria-label="`${t('lots.action.modifier')} ${l.id}`"
                :title="t('lots.action.modifier')"
                @click="formulaire = { lot: l }"
              >
                {{ t('lots.glyphe.modifier') }}
              </button>
              <button
                v-if="l.supprimable"
                type="button"
                class="geste bouton petit"
                :disabled="occupe"
                :aria-label="`${t('lots.action.supprimer')} ${l.id}`"
                :title="t('lots.action.supprimer')"
                @click="supprimer(l)"
              >
                {{ t('lots.glyphe.supprimer') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <p
        v-if="donnees.modifiable"
        class="boutons"
      >
        <button
          type="button"
          @click="formulaire = {}"
        >
          {{ t('lots.realisation.ajouter') }}
        </button>
      </p>
      <p
        v-if="conso.implicite"
        class="vide"
      >
        {{ t('lots.implicite_note') }}
      </p>
    </section>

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
  </div>
</template>

<style scoped>
.lots { display: grid; gap: 1rem; }
.resume { margin: 0; padding: 0.6rem 1rem; display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.bloc { padding: 0.5rem 1rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.vide { margin: 0.75rem 0 0; color: var(--texte-secondaire); }
.table-lots { width: 100%; border-collapse: collapse; }
.table-lots th, .table-lots td { text-align: left; padding: 0.5rem 0.5rem; border-bottom: 1px solid var(--bordure); vertical-align: middle; }
.table-lots thead th { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); font-weight: 600; }
.table-lots tbody th { font-weight: 400; }
.table-lots tbody th { min-width: 16rem; }
.periode { white-space: nowrap; }
.dep { margin-right: 0.5rem; white-space: nowrap; }
.discret, .suite { color: var(--texte-secondaire); }
.suite { margin-left: 0.4rem; font-size: 0.8125rem; }
.rouge { font: inherit; background: none; border: 0; padding: 0; margin-left: 0.4rem; color: var(--statut-ecart); font-weight: 600; cursor: pointer; }
.actions { white-space: nowrap; text-align: right; }
.boutons button { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.geste { margin-left: 0.25rem; }
.boutons { margin: 0.75rem 0 0; display: flex; gap: 0.5rem; }
.somme { margin: 0; display: flex; gap: 1rem; flex-wrap: wrap; color: var(--texte-secondaire); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
