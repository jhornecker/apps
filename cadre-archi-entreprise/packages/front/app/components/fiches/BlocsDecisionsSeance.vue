<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { CategoriePointApi, PointSeanceApi, SeanceGesteApi, SeancePossibleApi } from '~/api/instances.types'
import { pourcentDossier } from '~/composables/useDossierDecision'
import Pill from '~/components/socle/Pill.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import { libellePersonne, type NomsApi } from '~/utils/personnes'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { Ligne } from '~/utils/tableau'

/**
 * Le jour du comité, on ouvre d'abord la séance (PNG « seance-portes-b ») : un bloc par catégorie de point (Design Authority, Porte A, Porte B), toujours sur le même modèle
 * (dossier de décision, avancement, action), puis une place pour les autres points. La catégorie (`categorie`) et l'avancement du dossier sont servis par `lireSeanceGeste` ;
 * « Replanifier » déplace le point (`replanifierPoint`) vers l'une des séances possibles que la lecture du geste de la décision sert, pour toute décision.
 */
const props = defineProps<{ revue: string; cle: string; retrait: boolean; occupe: boolean; membres?: readonly unknown[]; noms?: NomsApi | undefined; categories?: readonly CategoriePointApi[]; aide?: string }>()
const emit = defineEmits<{ retirer: [id: string]; change: [] }>()
const { t } = useI18n()
const api = useApiInstances()
const { date: formaterDate } = useFormat()
const { erreur: erreurReplanif, dire } = useEnvoi()
const seance = ref<SeanceGesteApi | null>(null)
/** Replanifier : les séances possibles viennent du geste de la décision ; le serveur déplace le point (et la date de la porte, qui suit). */
const replanif = ref<{ decision: string; possibles: readonly SeancePossibleApi[]; refus: boolean } | null>(null)
const ouvrirReplanif = async (decision: string): Promise<void> => {
  if (replanif.value?.decision === decision) { replanif.value = null; return }
  try {
    replanif.value = { decision, possibles: (await api.lireGesteDecision({ id: decision })).seancesPossibles, refus: false }
  } catch {
    replanif.value = { decision, possibles: [], refus: true }
  }
}
const replanifier = async (vers: string): Promise<void> => {
  const decision = replanif.value?.decision
  if (decision === undefined) return
  try {
    await api.replanifierPoint({ decision, de: props.revue, vers })
    replanif.value = null
    emit('change')
  } catch (e) {
    dire(e)
    replanif.value = { decision, possibles: [], refus: true }
  }
}
const libelleSeance = (s: { typeInstance: string; date: string }): string => `${t(`validation.porte.instance.${s.typeInstance}`)} ${t('revue.decision.du', { date: formaterDate(s.date) })}`
const autresSeances = computed(() => (replanif.value?.possibles ?? []).filter((x) => x.id !== props.revue))
const capacite = computed(() => ({ prevu: seance.value?.dureePoints ?? 0, total: seance.value?.dureeMin ?? 0 }))
const deborde = computed(() => capacite.value.prevu > capacite.value.total)
const charger = async (): Promise<void> => {
  try {
    const lue = await api.lireSeanceGeste({ id: props.revue })
    seance.value = Array.isArray(lue.points) ? lue : null
  } catch {
    seance.value = null
  }
}
onMounted(charger)
watch(() => props.cle, charger)

const ORDRE: readonly CategoriePointApi[] = ['design_authority', 'porte_a', 'porte_b', 'autres']
const rendue = (p: PointSeanceApi): boolean => p.statut === 'acceptee' || p.statut === 'rejetee' || p.statut === 'ajournee'
const pourcent = (p: PointSeanceApi): number => (rendue(p) ? 100 : pourcentDossier(p.dossier.presents, p.dossier.attendus))
const regler = async (decision: string, e: Event): Promise<void> => {
  const v = Number((e.target as HTMLInputElement).value)
  if (!Number.isInteger(v) || v < 1 || v > 1440) return
  try {
    await api.reglerPointSeance({ revue: props.revue, decision, dureeMin: v })
    await charger()
  } catch {
    seance.value = null
  }
}
/** Démarrer demande confirmation et les présents : chaque membre est présent par défaut, on décoche les excusés (C5). */
const confirmation = ref(false)
const excusesCoches = ref<number[]>([])
const membresListe = computed(() => (props.membres ?? []).map((m, i) => ({ i, m, nom: libellePersonne(m, props.noms) })))
const basculerExcuse = (i: number): void => {
  excusesCoches.value = excusesCoches.value.includes(i) ? excusesCoches.value.filter((x) => x !== i) : [...excusesCoches.value, i]
}
const demander = (): void => { excusesCoches.value = []; confirmation.value = true }
const demarrer = async (): Promise<void> => {
  confirmation.value = false
  try {
    const presents = (props.membres ?? []).filter((_, i) => !excusesCoches.value.includes(i))
    const excuses = (props.membres ?? []).filter((_, i) => excusesCoches.value.includes(i))
    await api.demarrerSeance({ revue: props.revue, presents, excuses })
    emit('change')
  } catch (e) {
    // Le refus se dit près du bouton ; la page ne change pas (le tableau des décisions reste).
    dire(e)
  }
}
const blocs = computed(() => (props.categories ?? ORDRE).map((type) => ({ type, points: (seance.value?.points ?? []).filter((p) => p.categorie === type) })).filter((b) => b.points.length > 0 || b.type !== 'autres'))
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'decision', libelle: t('seance.blocs.col_decision') },
  { cle: 'dossier', libelle: t('seance.blocs.col_dossier') },
  { cle: 'avancement', libelle: t('seance.blocs.col_avancement') },
  { cle: 'duree', libelle: t('seance.blocs.col_duree') },
  { cle: 'action', libelle: t('seance.blocs.col_action') },
])
const pt = (l: Ligne): PointSeanceApi => (l as unknown as { p: PointSeanceApi }).p
const pretes = (l: readonly PointSeanceApi[]): number => l.filter((p) => p.dossier.complet || rendue(p)).length
</script>

<template>
  <div
    v-if="seance !== null || $slots['haut']"
    class="blocs"
    data-testid="blocs-decisions-seance"
  >
    <p
      v-if="(seance !== null && seance.peutDemarrer) || $slots['haut']"
      class="haut"
    >
      <slot name="haut" />
      <button
        v-if="seance !== null && seance.peutDemarrer"
        type="button"
        class="bouton plein"
        :disabled="occupe"
        data-testid="demarrer-seance"
        @click="demander"
      >
        {{ t('geste_decision.seance.demarrer') }}
      </button>
      <span
        v-if="seance !== null && seance.aVenir && seance.peutDemarrer"
        class="note"
        data-testid="demarrage-a-venir"
      >{{ t('seance.demarrage.a_venir', { date: formaterDate(seance.date) }) }}</span>
      <span
        v-if="erreurReplanif !== ''"
        class="note"
        role="alert"
        data-testid="erreur-demarrage"
      >{{ erreurReplanif }}</span>
    </p>
    <Dialogue
      v-if="confirmation"
      :titre="t('seance.demarrage.titre')"
      variante="simple"
      soumettre
      @ferme="confirmation = false"
      @soumet="demarrer"
    >
      <p class="note">
        {{ t('seance.demarrage.texte') }}
      </p>
      <ul
        v-if="membresListe.length > 0"
        class="presences"
        data-testid="presences"
      >
        <li
          v-for="x in membresListe"
          :key="x.i"
        >
          <label>
            <input
              type="checkbox"
              :checked="!excusesCoches.includes(x.i)"
              @change="basculerExcuse(x.i)"
            >
            {{ x.nom }}
            <span
              v-if="excusesCoches.includes(x.i)"
              class="note"
            >{{ t('seance.demarrage.excuse') }}</span>
          </label>
        </li>
      </ul>
      <p
        v-else
        class="note"
      >
        {{ t('seance.demarrage.aucun_membre') }}
      </p>
      <template #pied>
        <PiedDialogue
          :valider="t('seance.demarrage.confirmer')"
          @annule="confirmation = false"
        />
      </template>
    </Dialogue>
    <template v-if="seance !== null">
      <section
        v-for="b in blocs"
        :key="b.type"
        class="bloc"
        :data-type="b.type"
      >
        <header>
          <h3>{{ t(`seance.blocs.${b.type}`) }}</h3>
          <Pill
            v-if="b.points.length > 0"
            :libelle="t('seance.blocs.pretes', { n: pretes(b.points), total: b.points.length })"
            :couleur="pretes(b.points) === b.points.length ? 'conforme' : 'attente'"
          />
        </header>
        <p
          v-if="b.points.length === 0"
          class="note"
        >
          {{ t('seance.blocs.aucune') }}
        </p>
        <Tableau
          v-else
          :colonnes="colonnes"
          :lignes="b.points.map((p) => ({ id: p.decision, p }))"
          cle-ligne="id"
          lisible
          :classe-ligne="() => 'point-bloc'"
        >
          <template #cell-decision="{ ligne }">
            <strong>{{ pt(ligne).decision }}</strong> {{ pt(ligne).titre }}
          </template>
          <template #cell-dossier="{ ligne }">
            <Pill
              :libelle="rendue(pt(ligne)) ? t('seance.blocs.rendue') : pt(ligne).dossier.complet ? t('seance.blocs.complet') : t('seance.blocs.en_cours')"
              :couleur="rendue(pt(ligne)) || pt(ligne).dossier.complet ? 'conforme' : 'attente'"
            />
          </template>
          <template #cell-avancement="{ ligne }">
            <span class="avance">
              <progress
                :class="{ fini: pourcent(pt(ligne)) === 100 }"
                :value="pourcent(pt(ligne))"
                max="100"
                :aria-label="t('revue.dossier_decision.avancement', { n: pourcent(pt(ligne)) })"
              />
              {{ pourcent(pt(ligne)) }} %
            </span>
          </template>
          <template #cell-duree="{ ligne }">
            <input
              v-if="retrait && !rendue(pt(ligne))"
              class="duree"
              type="number"
              min="1"
              max="1440"
              :value="pt(ligne).dureeMin ?? ''"
              :disabled="occupe"
              :aria-label="t('geste_decision.seance.duree')"
              @change="regler(pt(ligne).decision, $event)"
            >
            <span v-else>{{ pt(ligne).dureeMin === null ? '—' : t('seance.blocs.minutes', { n: pt(ligne).dureeMin }) }}</span>
          </template>
          <template #cell-action="{ ligne }">
            <span class="actions">
              <button
                v-if="retrait && !rendue(pt(ligne))"
                type="button"
                class="bouton"
                :disabled="occupe"
                :aria-label="t('seance.retirer_sujet', { id: pt(ligne).decision })"
                @click="emit('retirer', pt(ligne).decision)"
              >
                {{ t('geste_decision.seance.retirer') }}
              </button>
              <button
                v-if="retrait && !rendue(pt(ligne))"
                type="button"
                class="bouton"
                :class="{ plein: deborde }"
                :disabled="occupe"
                @click="ouvrirReplanif(pt(ligne).decision)"
              >
                {{ t('seance.blocs.replanifier') }}
              </button>
              <NuxtLink
                class="bouton"
                :class="{ plein: pt(ligne).dossier.complet && !rendue(pt(ligne)) }"
                :to="`/fiches/${pt(ligne).decision}`"
              >
                {{ rendue(pt(ligne)) ? t('seance.blocs.voir') : pt(ligne).dossier.complet ? t('seance.blocs.rendre') : t('seance.blocs.ouvrir') }}
              </NuxtLink>
            </span>
            <span
              v-if="replanif?.decision === pt(ligne).decision"
              class="replanif"
            >
              <template v-if="!replanif.refus">
                <span class="note">{{ t('seance.blocs.replanifier_vers') }}</span>
                <span
                  v-if="autresSeances.length === 0"
                  class="note"
                >{{ t('seance.blocs.aucune_autre') }}</span>
                <button
                  v-for="x in autresSeances"
                  :key="x.id"
                  type="button"
                  class="bouton"
                  data-testid="replanifier-vers"
                  @click="replanifier(x.id)"
                >
                  {{ libelleSeance(x) }}
                </button>
              </template>
              <template v-else>
                <span
                  class="note"
                  role="status"
                >{{ t('seance.blocs.replanifier_refus') }}</span>
                <MessageErreur
                  :message="erreurReplanif"
                  balise="span"
                />
              </template>
            </span>
          </template>
        </Tableau>
      </section>
      <p class="note resume">
        {{ t('geste_decision.seance.avancement', { rendus: String(seance.avancement.rendus), total: String(seance.avancement.total) }, seance.avancement.rendus) }}
        · {{ t('geste_decision.seance.duree_totale', { n: String(seance.dureePoints), prevu: String(seance.dureeMin) }) }}
        <progress
          :class="{ depasse: deborde }"
          :value="Math.min(capacite.prevu, capacite.total)"
          :max="Math.max(capacite.total, 1)"
          :aria-label="t('seance.blocs.capacite')"
        />
        <strong
          v-if="seance.depassement !== null && seance.depassement > 0"
          class="depasse"
          role="status"
        >{{ t('geste_decision.seance.depassement', { n: String(seance.depassement) }) }}</strong>
      </p>
      <p class="note">
        {{ aide ?? t('seance.blocs.aide') }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.blocs { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .blocs { grid-template-columns: minmax(0, 1fr); } }
.presences { list-style: none; margin: 0.5rem 0 0; padding: 0; display: grid; gap: 0.35rem; }
@media (max-width: 56.25rem) { .presences { grid-template-columns: minmax(0, 1fr); } }
.haut { margin: 0; display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; }
.haut > :last-child { margin-left: auto; }
.bloc { overflow-x: auto; border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.75rem 1rem; background: var(--surface); }
header { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.4rem; }
h3 { margin: 0; font-size: 1.05rem; }
.avance { white-space: nowrap; }
input.duree { width: 4.5rem; font: inherit; padding: 0.2rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.depasse { color: var(--texte-ecart); }
progress.depasse { accent-color: var(--statut-ecart); }
.replanif { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; margin-top: 0.4rem; }
.actions { display: flex; flex-wrap: wrap; gap: 0.4rem; }
progress { width: 8rem; height: 0.5rem; accent-color: var(--couleur-accent); vertical-align: middle; }
progress.fini { accent-color: var(--statut-conforme); }
.resume { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
button.bouton { font: inherit; cursor: pointer; margin-right: 0.4rem; }
.note { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0; }
.bouton { padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); text-decoration: none; white-space: nowrap; }
.bouton.plein { background: var(--couleur-accent); color: var(--surface); }
</style>
