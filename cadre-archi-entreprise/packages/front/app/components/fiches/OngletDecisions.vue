<script setup lang="ts">
import { computed, ref } from 'vue'
import { useApiInstances } from '~/api/instances'
import { useI18n } from 'vue-i18n'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import { type ActionConfig } from '~/utils/actions'
import { configTache, corpsStatutTache, type EvenementAdrApi, type TacheAdrApi } from '~/utils/taches'
import type { FicheVue } from '~/utils/fiches/types'
import { libellePersonne, nomAffiche } from '~/utils/personnes'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Onglet « Décisions » d'un ADR : la **trace** de chaque issue et de chaque transition (qui, quand, de quoi à quoi, en séance ou
 * hors séance, pourquoi) et les **tâches d'instruction complémentaire** (todo, done, abandonnée) avec leur origine. Les tâches se
 * gèrent à tout moment, hors séance comme après un report ; on n'en supprime jamais, on les abandonne avec un motif.
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { aRole } = useSession()
const { date } = useFormat()
const api = useApiInstances()
const { erreur: message, dire } = useEnvoi()
const formulaire = ref<ActionConfig | undefined>(undefined)

const peutGerer = computed(() => aRole('architecte', 'decideur'))
const trace = computed(() => (Array.isArray(props.fiche.brut['trace']) ? (props.fiche.brut['trace'] as EvenementAdrApi[]) : []))
const taches = computed(() => (Array.isArray(props.fiche.brut['taches']) ? (props.fiche.brut['taches'] as TacheAdrApi[]) : []))
const statut = (s: string): string => (te(`statut.decision.${s}`) ? t(`statut.decision.${s}`) : s)
const origine = (revue: string | null): string => (revue === null ? t('fiche.decisions.hors_seance') : t('fiche.decisions.en_seance', { revue }))

const colonnesTrace = computed(() => [
  { cle: 'date', libelle: t('fiche.decisions.col_date') },
  { cle: 'auteur', libelle: t('fiche.decisions.col_auteur') },
  { cle: 'nature', libelle: t('fiche.decisions.col_nature') },
  { cle: 'changement', libelle: t('fiche.decisions.col_changement') },
  { cle: 'origine', libelle: t('fiche.decisions.col_origine') },
  { cle: 'motif', libelle: t('fiche.decisions.col_motif') },
])
const lignesTrace = computed(() =>
  [...trace.value].reverse().map((e, i) => ({
    rang: i,
    date: date(e.date),
    auteur: nomAffiche(props.fiche.noms, e.auteur),
    nature: e.nature === 'issue' && e.issue ? t('fiche.decisions.issue_nature', { issue: te(`code.lien_issue.${e.issue}`) ? t(`code.lien_issue.${e.issue}`) : e.issue }) : t('fiche.decisions.transition_nature'),
    changement: e.de === e.vers ? statut(e.vers) : `${statut(e.de)} → ${statut(e.vers)}`,
    origine: origine(e.revue),
    motif: e.motif,
  })),
)

const colonnesTaches = computed(() => [
  { cle: 'id', libelle: t('fiche.decisions.tache_id') },
  { cle: 'libelle', libelle: t('fiche.decisions.col_tache') },
  { cle: 'responsable', libelle: t('fiche.decisions.col_responsable') },
  { cle: 'echeance', libelle: t('fiche.decisions.col_echeance') },
  { cle: 'origine', libelle: t('fiche.decisions.col_origine') },
  { cle: 'statut', libelle: t('fiche.decisions.col_statut') },
])
/** Suivi d'une tâche clôturée : statut, date et auteur, puis le motif s'il existe. */
const suiviTache = (x: TacheAdrApi, clotureLe: string): string => {
  const statut = t(`code.statut_tache.${x.statut}`)
  const cloture = t('fiche.decisions.tache_cloturee', { statut, date: date(clotureLe), auteur: nomAffiche(props.fiche.noms, x.cloturePar) })
  return x.motif ? `${cloture} · ${t('fiche.decisions.tache_motif', { motif: x.motif })}` : cloture
}
const lignesTaches = computed(() =>
  taches.value.map((x) => ({
    id: x.id,
    libelle: x.libelle,
    responsable: libellePersonne(x.responsable, props.fiche.noms),
    echeance: date(x.echeance),
    origine: origine(x.revue),
    statut: x.statut,
    suivi:
      x.statut === 'todo' || x.clotureLe === null
        ? ''
        : suiviTache(x, x.clotureLe),
    tache: x,
  })),
)

/** Passer à « fait » ou « à faire » : sur place ; abandonner demande le motif (dialogue). */
const changerStatut = async (x: TacheAdrApi, vers: string, champ: HTMLSelectElement): Promise<void> => {
  message.value = ''
  // Le select ne montre que ce qui est enregistré : on le remet tant que le serveur n'a pas accepté (abandon en attente de motif, refus).
  const remettre = (): void => {
    champ.value = x.statut
  }
  if (vers === 'abandonnee') {
    remettre()
    formulaire.value = configTache('abandonner', x)
    return
  }
  try {
    await api.gererTacheAdr(corpsStatutTache(props.fiche.id, x.id, vers))
    emit('change')
  } catch (e) {
    remettre()
    dire(e)
  }
}
</script>

<template>
  <div class="decisions">
    <MessageErreur
      :message="message"
    />
    <p
      v-if="fiche.brut['validePar']"
      class="info"
    >
      {{ t('fiche.decisions.validePar', { auteur: nomAffiche(fiche.noms, String(fiche.brut['validePar'])) }) }}
    </p>
    <ListeGeree
      :titre="t('fiche.decisions.trace_titre')"
      :colonnes="colonnesTrace"
      :lignes="lignesTrace"
      cle-ligne="rang"
      :vide="{ titre: t('fiche.decisions.trace_vide_titre'), texte: t('fiche.decisions.trace_vide_texte') }"
    />
    <ListeGeree
      :titre="t('fiche.decisions.taches_titre')"
      :colonnes="colonnesTaches"
      :lignes="lignesTaches"
      cle-ligne="id"
      :ajout="peutGerer ? { libelle: t('fiche.decisions.tache_ajouter') } : undefined"
      :vide="{ titre: t('fiche.decisions.taches_vide_titre'), texte: t('fiche.decisions.taches_vide_texte') }"
      @ajouter="formulaire = configTache('ajouter')"
    >
      <template #cell-libelle="{ ligne }">
        <span :class="{ termine: ligne['statut'] !== 'todo' }">{{ ligne['libelle'] }}</span>
        <small
          v-if="ligne['suivi']"
          class="suivi"
        >{{ ligne['suivi'] }}</small>
      </template>
      <template #cell-statut="{ ligne }">
        <select
          v-if="peutGerer"
          :value="ligne['statut']"
          :aria-label="t('fiche.decisions.tache_statut_libelle', { id: String(ligne['id']) })"
          @change="changerStatut(ligne['tache'] as TacheAdrApi, ($event.target as HTMLSelectElement).value, $event.target as HTMLSelectElement)"
        >
          <option
            v-for="o in ['todo', 'done', 'abandonnee']"
            :key="o"
            :value="o"
          >
            {{ t(`choix.statut_tache.${o}`) }}
          </option>
        </select>
        <template v-else>
          {{ t(`code.statut_tache.${ligne['statut']}`) }}
        </template>
      </template>
      <template
        v-if="peutGerer"
        #gestes="{ ligne }"
      >
        <button
          v-if="ligne['statut'] === 'todo'"
          type="button"
          class="discret"
          :aria-label="t('fiche.decisions.tache_modifier_libelle', { id: String(ligne['id']) })"
          @click="formulaire = configTache('modifier', ligne['tache'] as TacheAdrApi)"
        >
          {{ t('fiche.decisions.tache_modifier') }}
        </button>
      </template>
    </ListeGeree>
    <FormulaireCommande
      v-if="formulaire"
      :action="formulaire"
      :id-objet="fiche.id"
      @fait="formulaire = undefined; emit('change')"
      @ferme="formulaire = undefined"
    />
  </div>
</template>

<style scoped>
.decisions { display: grid; gap: 1.25rem; }
@media (max-width: 56.25rem) { .decisions { grid-template-columns: minmax(0, 1fr); } }
.erreur { margin: 0; }
.info { margin: 0; color: var(--texte-secondaire); }
.termine { color: var(--texte-secondaire); text-decoration: line-through; }
.suivi { display: block; color: var(--texte-secondaire); font-size: 0.8125rem; }
select { font: inherit; padding: 0.25rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button.discret { font: inherit; padding: 0.2rem 0.7rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
</style>
