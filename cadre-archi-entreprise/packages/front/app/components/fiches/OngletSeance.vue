<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SujetOrdreDuJourApi as Sujet } from '~/api/instances.types'
import { useApiInstances } from '~/api/instances'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { lireErreurApi, type ActionConfig } from '~/utils/actions'
import { estId, typeDeId } from '~/utils/ids'
import type { FicheVue } from '~/utils/fiches/types'
import type { Reference } from '~/utils/references'
import { avecGestesDecision, configDecision } from '~/utils/decision'
import { libellePersonne } from '~/utils/personnes'
import { configActionRevue, corpsRetraitAction, type ActionSuivi } from '~/utils/revues'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import PointsSeance from '~/components/decision/PointsSeance.vue'
import BlocsDecisionsSeance from '~/components/fiches/BlocsDecisionsSeance.vue'
import CompteRenduPropose from '~/components/fiches/CompteRenduPropose.vue'
import CarteTranscription from '~/components/fiches/CarteTranscription.vue'
import ZoneMarkdown from '~/components/socle/ZoneMarkdown.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Fiche séance : ordre du jour (proposé automatiquement, l'architecte retient et valide), ADR inscrits avec leur issue,
 * clôture avec actions et compte rendu. Les règles (ordre, ADR requis, issues) restent dans les commandes.
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { aRole } = useSession()
const api = useApiObjets()
const apiInstances = useApiInstances()

const propositions = ref<readonly Sujet[]>([])
const retenus = ref<Record<string, boolean>>({})
const message = ref('')
const occupe = ref(false)
const decision = ref<{ config: ActionConfig; idObjet: string } | undefined>(undefined)
const inscrits = computed(() => props.fiche.sections.find((s) => s.cle === 'entrant_inscrit_a_decision')?.lignes ?? [])
const cloturee = computed(() => props.fiche.statut === 'close')
/** Statuts de la séance : l'ordre du jour se valide avant la séance ; on décide et on clôt une fois l'ordre du jour validé. */
const odjValide = computed(() => props.fiche.statut === 'ordre_du_jour_valide' || props.fiche.statut === 'tenue')
const nonPrets = ref<readonly string[]>([])
const colonnesInscrits = computed(() => [
  { cle: 'ordre', libelle: t('fiche.champ.ordre') },
  { cle: 'id', libelle: t('fiche.champ.id') },
  { cle: 'titre', libelle: t('fiche.champ.titre') },
  { cle: 'statut', libelle: t('fiche.champ.statut') },
  { cle: 'issueTexte', libelle: t('fiche.champ.issue') },
])
const lignesInscrits = computed(() =>
  inscrits.value.filter((l) => cloturee.value || l.type !== 'decision' || typeof l.champs.find((c) => c.cle === 'issue')?.valeur === 'string').map((l) => {
    const issue = l.champs.find((c) => c.cle === 'issue')?.valeur
    return {
      id: l.id, titre: l.titre ?? '', statut: l.statut, atteignables: l.atteignables, type: l.type, ordre: l.champs.find((c) => c.cle === 'ordre')?.valeur ?? '',
      issue: typeof issue === 'string' ? issue : '', issueTexte: typeof issue === 'string' && issue !== '' ? t(`code.lien_issue.${issue}`) : '', gestes: '',
    }
  }),
)
const colonnesPropositions = computed(() => [
  { cle: 'retenu', libelle: t('seance.retenir') },
  { cle: 'id', libelle: t('fiche.champ.id') },
  { cle: 'titre', libelle: t('fiche.champ.titre') },
  { cle: 'raisons', libelle: t('seance.raisons') },
  { cle: 'signal', libelle: '' },
])
const lignesPropositions = computed(() =>
  propositions.value.map((p) => ({ id: p.id, titre: p.titre, raisons: p.raisons.map((r) => t(`seance.raison.${r}`)).join(', '), signale: p.signale, retenu: '', signal: '' })),
)
/** Retirer un ADR de l'ordre du jour : le lien est porté par l'ADR, l'utilisateur n'a pas à le savoir. */
const retirerInscrit = async (adr: string): Promise<void> => {
  occupe.value = true
  message.value = ''
  try {
    await apiInstances.desinscrireAdr({ revue: props.fiche.id, id: adr })
    emit('change')
  } catch (e) {
    erreur(e)
  } finally {
    occupe.value = false
  }
}
const peutGerer = computed(() => aRole('architecte'))
/** Écran de recherche (bouton +) : un sujet choisi rejoint la liste proposée, coché, avant validation. */
/** L'écran de recherche commun, réglé pour l'ordre du jour : ADR décidables et initiatives actives, plusieurs ajouts de suite. */
const rechercheSujet = { titre: t('seance.ajouter_sujet_titre'), aide: t('seance.ajouter_sujet_aide'), types: ['decision', 'initiative'] as const, pour: 'ordre_du_jour' as const, multiple: true }
const ajoute = (r: Reference): void => {
  const type = typeDeId(r.id)
  if ((type === 'decision' || type === 'initiative') && !propositions.value.some((x) => x.id === r.id)) {
    propositions.value = [...propositions.value, { type, id: r.id, titre: r.titre, raisons: ['ajout_manuel'], reports: 0, signale: false }]
    retenus.value = { ...retenus.value, [r.id]: true }
  }
}
/** Actions de suivi : ajout, modification et suppression à tout moment (revue close comprise). */
const actionsSuivi = computed(() => (Array.isArray(props.fiche.brut['actions']) ? (props.fiche.brut['actions'] as ActionSuivi[]) : []))
const edition = ref<{ config: ActionConfig } | undefined>(undefined)
const colonnesActions = computed(() => [
  { cle: 'libelle', libelle: t('seance.col_action') },
  { cle: 'responsable', libelle: t('seance.col_responsable') },
  { cle: 'echeance', libelle: t('seance.col_echeance') },
  { cle: 'statut', libelle: t('seance.col_statut') },
])
const lignesActions = computed(() => actionsSuivi.value.map((a, rang) => ({ rang, libelle: a.libelle, responsable: libellePersonne(a.responsable, props.fiche.noms), echeance: a.echeance, statut: a.statut, action: a })))
/** Changer le statut d'une action se fait sur place, sans dialogue : c'est le geste le plus fréquent. */
const changerStatut = async (i: number, a: ActionSuivi, statut: string, champ: HTMLSelectElement): Promise<void> => {
  message.value = ''
  try {
    await apiInstances.gererActionRevue({ revue: props.fiche.id, operation: 'modifier', index: i, action: { ...a, statut } })
    emit('change')
  } catch (e) {
    champ.value = a.statut
    erreur(e)
  }
}
/** Compte rendu : lecture rendue en markdown ; « Modifier » ouvre la zone d'écriture (écrire / aperçu). */
const crEdition = ref(false)
const crTexte = ref('')
const ouvrirCr = (): void => {
  crTexte.value = props.fiche.corps ?? ''
  crEdition.value = true
}
const enregistrerCr = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  message.value = ''
  try {
    await apiInstances.redigerCompteRendu({ revue: props.fiche.id, compteRendu: crTexte.value })
    crEdition.value = false
    emit('change')
  } catch (e) {
    erreur(e)
  } finally {
    occupe.value = false
  }
}
const supprimer = async (index: number): Promise<void> => {
  message.value = ''
  try {
    await apiInstances.gererActionRevue(corpsRetraitAction(props.fiche.id, index))
    emit('change')
  } catch (e) {
    erreur(e)
  }
}
const peutDecider = computed(() => aRole('decideur'))
const erreur = (e: unknown): void => {
  const err = lireErreurApi(e)
  const detail = err.chemin?.split('.').find((m) => estId(m)) ?? err.chemin ?? ''
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  const texte = te(cle) ? t(cle, { champ: detail }) : t('erreur.generique')
  // L'objet refusé est nommé : « ADR-001 : … », pour savoir quoi décocher.
  message.value = err.id === undefined ? texte : `${err.id} : ${texte}`
}

const proposer = async (): Promise<void> => {
  occupe.value = true
  message.value = ''
  try {
    const r = await apiInstances.proposerOrdreDuJour({ revue: props.fiche.id })
    propositions.value = r.sujets
    retenus.value = Object.fromEntries(r.sujets.map((s) => [s.id, true]))
  } catch (e) {
    erreur(e)
  } finally {
    occupe.value = false
  }
}
const valider = async (): Promise<void> => {
  const sujets = propositions.value.filter((s) => retenus.value[s.id]).map((s, i) => ({ id: s.id, ordre: i + 1 }))
  occupe.value = true
  message.value = ''
  try {
    const r = await apiInstances.validerOrdreDuJour({ revue: props.fiche.id, sujets })
    nonPrets.value = r.adrNonPrets
    propositions.value = []
    emit('change')
  } catch (e) {
    erreur(e)
  } finally {
    occupe.value = false
  }
}
const clore = async (): Promise<void> => {
  occupe.value = true
  message.value = ''
  try {
    await apiInstances.cloreRevue({ revue: props.fiche.id, actions: [] })
    emit('change')
  } catch (e) {
    erreur(e)
  } finally {
    occupe.value = false
  }
}
/** Décider : le formulaire porte les gestes annoncés par le serveur (UX-E08-F02, RG-VPB-06) ; s'ils manquent, le serveur refusera à l'envoi. */
const decider = async (adr: string): Promise<void> => {
  const config = configDecision(props.fiche.id)
  try {
    decision.value = { idObjet: adr, config: avecGestesDecision(config, await api.lireGestesDecision({ id: adr })) }
  } catch {
    decision.value = { idObjet: adr, config }
  }
}
</script>

<template>
  <div class="seance">
    <MessageErreur
      :message="message"
    />
    <BlocsDecisionsSeance
      v-if="!cloturee"
      :revue="fiche.id"
      :cle="inscrits.map((l) => l.id).join(',') + fiche.statut"
    />
    <PointsSeance
      v-if="!cloturee"
      :revue="fiche.id"
      :cle="inscrits.map((l) => l.id).join(',') + fiche.statut"
      :retrait="peutGerer && fiche.statut !== 'tenue'"
      :occupe="occupe"
      @retirer="retirerInscrit"
      @change="emit('change')"
    />
    <ListeGeree
      :titre="t('seance.odj')"
      :colonnes="colonnesInscrits"
      :lignes="lignesInscrits"
      cle-ligne="id"
      :ajout="peutGerer && !cloturee ? { libelle: t('seance.ajouter_sujet_bouton'), recherche: rechercheSujet } : undefined"
      :vide="propositions.length === 0 && inscrits.length === 0 ? { titre: t('seance.odj_vide'), texte: t('seance.odj_vide_texte') } : undefined"
      :deja-pris="[...inscrits.map((l) => l.id), ...propositions.map((x) => x.id)]"
      @choisi="ajoute"
    >
      <template #avant>
        <p
          v-if="fiche.brut['ordreDuJourValideLe']"
          class="info"
        >
          {{ t('seance.odj_valide') }}
        </p>
        <p
          v-if="nonPrets.length > 0"
          class="erreur"
          role="status"
        >
          {{ t('seance.non_prets') }}
          <IdLink
            v-for="a in nonPrets"
            :id="a"
            :key="a"
          />
        </p>
      </template>
      <template #cell-id="{ valeur }">
        <IdLink :id="String(valeur)" />
      </template>
      <template #cell-statut="{ ligne }">
        <MenuStatut
          v-if="ligne['statut'] && ligne['type']"
          :id="String(ligne['id'])"
          :type="ligne['type'] as never"
          :statut="String(ligne['statut'])"
          :atteignables="ligne['atteignables'] as readonly string[]"
          @change="emit('change')"
        />
      </template>
      <template #cell-issueTexte="{ valeur }">
        <span class="issue">{{ valeur }}</span>
      </template>
      <template #gestes="{ ligne }">
        <button
          v-if="!ligne['issue'] && peutDecider && fiche.statut === 'ordre_du_jour_valide'"
          type="button"
          class="discret"
          @click="decider(String(ligne['id']))"
        >
          {{ t('seance.decider') }}
        </button>
        <button
          v-if="!ligne['issue'] && peutGerer && !cloturee && fiche.statut !== 'tenue'"
          type="button"
          class="discret danger"
          :aria-label="t('seance.retirer_sujet', { id: String(ligne['id']) })"
          :disabled="occupe"
          @click="retirerInscrit(String(ligne['id']))"
        >
          {{ t('seance.sujet_retirer') }}
        </button>
      </template>
      <template v-if="peutGerer && !cloturee">
        <div
          v-if="propositions.length > 0"
          class="propositions"
        >
          <h3>{{ t('seance.propositions') }}</h3>
          <Tableau
            class="tableau-odj"
            :colonnes="colonnesPropositions"
            :lignes="lignesPropositions"
            cle-ligne="id"
          >
            <template #cell-retenu="{ ligne }">
              <input
                v-model="retenus[String(ligne['id'])]"
                type="checkbox"
                :aria-label="t('seance.retenir_sujet', { id: String(ligne['id']) })"
              >
            </template>
            <template #cell-id="{ valeur }">
              <IdLink :id="String(valeur)" />
            </template>
            <template #cell-signal="{ ligne }">
              <Pill
                v-if="ligne['signale']"
                :libelle="t('seance.signale')"
                couleur="ecart"
              />
            </template>
          </Tableau>
          <button
            type="button"
            :disabled="occupe"
            @click="valider"
          >
            {{ t('seance.valider_odj') }}
          </button>
        </div>
        <button
          v-else
          type="button"
          :disabled="occupe"
          @click="proposer"
        >
          {{ t('seance.proposer_odj') }}
        </button>
      </template>
    </ListeGeree>
    <ListeGeree
      :titre="t('seance.actions')"
      :colonnes="colonnesActions"
      :lignes="lignesActions"
      cle-ligne="rang"
      :ajout="peutGerer ? { libelle: t('seance.action_ajouter') } : undefined"
      :vide="{ titre: t('seance.aucune_action'), texte: t('seance.actions_aide') }"
      @ajouter="edition = { config: configActionRevue('ajouter') }"
    >
      <template #cell-statut="{ ligne }">
        <select
          v-if="peutGerer"
          :value="ligne['statut']"
          :aria-label="t('seance.statut_action_libelle', { libelle: String(ligne['libelle']) })"
          @change="changerStatut(Number(ligne['rang']), ligne['action'] as ActionSuivi, ($event.target as HTMLSelectElement).value, $event.target as HTMLSelectElement)"
        >
          <option
            v-for="o in ['a_faire', 'fait', 'abandonne']"
            :key="o"
            :value="o"
          >
            {{ t(`choix.statut_action.${o}`) }}
          </option>
        </select>
        <template v-else>
          {{ te(`code.statut_action.${ligne['statut']}`) ? t(`code.statut_action.${ligne['statut']}`) : ligne['statut'] }}
        </template>
      </template>
      <template
        v-if="peutGerer"
        #gestes="{ ligne }"
      >
        <button
          type="button"
          class="discret"
          :aria-label="t('seance.action_modifier_libelle', { libelle: String(ligne['libelle']) })"
          @click="edition = { config: configActionRevue('modifier', ligne['action'] as ActionSuivi, Number(ligne['rang'])) }"
        >
          {{ t('seance.action_modifier') }}
        </button>
        <button
          type="button"
          class="discret danger"
          :aria-label="t('seance.action_supprimer_libelle', { libelle: String(ligne['libelle']) })"
          @click="supprimer(Number(ligne['rang']))"
        >
          {{ t('seance.action_supprimer') }}
        </button>
      </template>
    </ListeGeree>
    <CarteTranscription
      v-if="aRole('architecte') || (aRole('decideur') && fiche.statut !== 'planifiee')"
      :revue="fiche.id"
      :statut="fiche.statut"
      @change="emit('change')"
    />
    <CompteRenduPropose
      v-if="(aRole('architecte') || aRole('decideur')) && fiche.statut !== 'planifiee'"
      :revue="fiche.id"
      :titre="fiche.titre ?? ''"
      :corps="fiche.corps"
      :sujets="lignesInscrits.map((l) => ({ id: l.id, titre: l.titre }))"
      :peut-gerer="peutGerer"
      @change="emit('change')"
      @main="ouvrirCr"
    />
    <Carte :titre="t('seance.compte_rendu')">
      <template
        v-if="peutGerer && !crEdition"
        #action
      >
        <button
          type="button"
          class="discret"
          @click="ouvrirCr"
        >
          {{ t('seance.modifier_cr') }}
        </button>
      </template>
      <div
        v-if="crEdition"
        class="cr-edition"
      >
        <ZoneMarkdown
          id="compte-rendu"
          v-model="crTexte"
          :libelle="t('seance.compte_rendu')"
          :placeholder="t('seance.compte_rendu_aide')"
          @envoyer="enregistrerCr"
        />
        <div class="gestes-cr">
          <button
            type="button"
            :disabled="occupe"
            @click="enregistrerCr"
          >
            {{ t('seance.enregistrer_cr') }}
          </button>
          <button
            type="button"
            class="discret"
            @click="crEdition = false"
          >
            {{ t('seance.annuler_cr') }}
          </button>
        </div>
      </div>
      <Markdown
        v-else-if="fiche.corps"
        :source="fiche.corps"
      />
      <p
        v-else
        class="info"
      >
        {{ t('seance.cr_vide') }}
      </p>
      <div
        v-if="peutGerer && odjValide && !cloturee"
        class="cloture"
      >
        <button
          type="button"
          :disabled="occupe"
          @click="clore"
        >
          {{ t('seance.clore') }}
        </button>
      </div>
    </Carte>
    <FormulaireCommande
      v-if="edition"
      :action="edition.config"
      :id-objet="fiche.id"
      :noms="fiche.noms"
      @fait="edition = undefined; emit('change')"
      @ferme="edition = undefined"
    />
    <FormulaireCommande
      v-if="decision"
      :action="decision.config"
      :id-objet="decision.idObjet"
      @fait="decision = undefined; emit('change')"
      @ferme="decision = undefined"
    />
  </div>
</template>

<style scoped>
.seance { display: grid; gap: 1.25rem; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.info { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.tableau-odj { margin-bottom: 0.75rem; }
.sujets, ul { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.6rem; }
.sujets li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.issue { font-weight: 600; }
h3 { margin: 1rem 0 0.4rem; font-size: 0.95rem; }
.propositions ul { list-style: none; padding: 0; }
.cloture { display: flex; margin-top: 1rem; }
.cr-edition { display: grid; gap: 0.75rem; }
.gestes-cr { display: flex; gap: 0.6rem; }
.actions-suivi { width: 100%; border-collapse: collapse; }
.actions-suivi th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); padding: 0.35rem 0.5rem; }
.actions-suivi td { padding: 0.55rem 0.5rem; border-top: 1px solid var(--bordure); vertical-align: middle; }
.actions-suivi .libelle { font-weight: 600; width: 40%; }
.actions-suivi tr.termine .libelle { font-weight: 400; color: var(--texte-secondaire); text-decoration: line-through; }
.gestes { white-space: nowrap; text-align: right; }
select { font: inherit; padding: 0.25rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { font: inherit; padding: 0.4rem 1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.discret { background: var(--surface); color: var(--couleur-accent); padding: 0.2rem 0.7rem; }
button.danger { border-color: color-mix(in srgb, var(--statut-ecart) 60%, var(--bordure)); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
button:disabled { opacity: 0.55; cursor: not-allowed; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
