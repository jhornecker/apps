<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useApiInstances } from '~/api/instances'
import { useApiObjets } from '~/api/objets'
import { useI18n } from 'vue-i18n'
import { lireErreurApi, type ActionConfig } from '~/utils/actions'
import { estId } from '~/utils/ids'
import type { FicheVue } from '~/utils/fiches/types'
import type { Reference } from '~/utils/references'
import { libellePersonne } from '~/utils/personnes'
import { configActionRevue, corpsRetraitAction, type ActionSuivi } from '~/utils/revues'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import BlocsDecisionsSeance from '~/components/fiches/BlocsDecisionsSeance.vue'
import CompteRenduPropose from '~/components/fiches/CompteRenduPropose.vue'
import CarteTranscription from '~/components/fiches/CarteTranscription.vue'
import ZoneMarkdown from '~/components/socle/ZoneMarkdown.vue'
import RechercheObjet from '~/components/socle/RechercheObjet.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import SeanceMep from '~/components/seance/SeanceMep.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import SeanceInvestissement from '~/components/seance/SeanceInvestissement.vue'

/**
 * Fiche séance : ordre du jour (proposé automatiquement, l'architecte retient et valide), ADR inscrits avec leur issue,
 * clôture avec actions et compte rendu. Les règles (ordre, ADR requis, issues) restent dans les commandes.
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { aRole } = useSession()
const apiInstances = useApiInstances()

const message = ref('')
const occupe = ref(false)
const inscrits = computed(() => props.fiche.sections.find((s) => s.cle === 'entrant_inscrit_a_decision')?.lignes ?? [])
const cloturee = computed(() => props.fiche.statut === 'close')
/** E22 : une séance encore à tenir dont la date est passée est « non tenue » : on le dit, avec les deux issues (valider l'ordre du jour puis la clore, ou la replanifier). */
const nonTenue = computed(() => {
  const jour = String(props.fiche.brut['date'] ?? '').slice(0, 10)
  return (props.fiche.statut === 'planifiee' || props.fiche.statut === 'ordre_du_jour_valide') && jour !== '' && jour < new Date().toISOString().slice(0, 10)
})
/** Statuts de la séance : l'ordre du jour se valide avant la séance ; on décide et on clôt une fois l'ordre du jour validé. */
const odjValide = computed(() => props.fiche.statut === 'ordre_du_jour_valide' || props.fiche.statut === 'tenue')
const lignesInscrits = computed(() =>
  inscrits.value.filter((l) => cloturee.value || l.type !== 'decision' || typeof l.champs.find((c) => c.cle === 'issue')?.valeur === 'string').map((l) => {
    const issue = l.champs.find((c) => c.cle === 'issue')?.valeur
    return {
      id: l.id, titre: l.titre ?? '', statut: l.statut, atteignables: l.atteignables, type: l.type, ordre: l.champs.find((c) => c.cle === 'ordre')?.valeur ?? '',
      issue: typeof issue === 'string' ? issue : '', issueTexte: typeof issue === 'string' && issue !== '' ? t(`code.lien_issue.${issue}`) : '', gestes: '',
    }
  }),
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
/**
 * Trois formats de séance (PNG instances-formats) selon le type de l'instance : comité d'architecture (décisions d'architecture seules), comité d'investissement
 * (demandes budgétaires et portes, servies par le serveur), comité MEP (initiatives et versions). Les autres instances gardent les blocs par type de décision.
 */
const typeInstance = computed(() => String(props.fiche.brut['typeInstance'] ?? ''))
const formatArchitecture = computed(() => typeInstance.value === 'revue_architecture')
const formatInvestissement = computed(() => typeInstance.value === 'comite_investissement')
const formatMep = computed(() => typeInstance.value === 'comite_mep')
/**
 * SIMULÉ (maquette) : la recherche d'inscription du comité d'architecture ne propose que des décisions d'architecture (ADR, avis). Le serveur ne sait pas encore filtrer
 * par type de décision à la recherche : l'écran lit les décisions d'architecture et écarte le reste.
 */
const idsArchitecture = ref<ReadonlySet<string> | null>(null)
onMounted(async () => {
  if (!formatArchitecture.value && !formatInvestissement.value) return
  const api = useApiObjets()
  try {
    const types = formatArchitecture.value ? ['adr', 'avis_architecture'] : ['porte']
    const lots = await Promise.all(types.map((typeDecision) => api.listerObjets<{ id: string }>({ type: 'decision', filtres: { typeDecision } })))
    idsArchitecture.value = new Set(lots.flat().map((d) => d.id))
  } catch {
    idsArchitecture.value = null
  }
})
const filtreArchitecture = computed(() => ((formatArchitecture.value || formatInvestissement.value) && idsArchitecture.value !== null ? (r: Reference): boolean => idsArchitecture.value?.has(r.id) === true : undefined))
/** Comité d'investissement : un seul bouton « Inscrire un sujet », puis le choix entre une demande budgétaire et une porte A ou B. */
const choixSujet = ref(false)
const demandes = ref<InstanceType<typeof SeanceInvestissement> | null>(null)
const choisirSujet = (quoi: 'demande' | 'porte'): void => {
  choixSujet.value = false
  if (quoi === 'demande') demandes.value?.ouvrir()
  else rechercheOuverte.value = true
}
const clePoints = computed(() => inscrits.value.map((l) => l.id).join(',') + props.fiche.statut)
const rechercheOuverte = ref(false)
/** Inscrire une décision : un clic, elle rejoint les décisions déjà inscrites en dernier point (`inscrireDecision` : les autres points et le statut de la séance ne bougent pas ; le serveur range le point dans son bloc). */
/** Décision déjà inscrite ailleurs (D2) : le refus propose de la déplacer vers cette séance (`replanifierPoint`), au lieu de renvoyer l'utilisateur chercher le geste ailleurs. */
const aDeplacer = ref<{ decision: string; de: string } | null>(null)
const deplacerVersCetteSeance = async (): Promise<void> => {
  const x = aDeplacer.value
  if (x === null) return
  occupe.value = true
  message.value = ''
  try {
    await apiInstances.replanifierPoint({ decision: x.decision, de: x.de, vers: props.fiche.id })
    aDeplacer.value = null
    emit('change')
  } catch (e) {
    erreur(e)
  } finally {
    occupe.value = false
  }
}
const inscrire = async (r: Reference): Promise<void> => {
  rechercheOuverte.value = false
  aDeplacer.value = null
  occupe.value = true
  message.value = ''
  try {
    await apiInstances.inscrireDecision({ revue: props.fiche.id, decision: r.id })
    emit('change')
  } catch (e) {
    erreur(e)
    if (lireErreurApi(e).detail === 'deja_inscrite') {
      try {
        const actuelle = (await apiInstances.lireGesteDecision({ id: r.id })).seance
        if (actuelle !== null && actuelle.id !== props.fiche.id) aDeplacer.value = { decision: r.id, de: actuelle.id }
      } catch { /* le message du refus suffit */ }
    }
  } finally {
    occupe.value = false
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
const erreur = (e: unknown): void => {
  const err = lireErreurApi(e)
  const detail = err.chemin?.split('.').find((m) => estId(m)) ?? err.chemin ?? ''
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  const texte = te(cle) ? t(cle, { champ: detail }) : t('erreur.generique')
  // L'objet refusé est nommé : « ADR-001 : … », pour savoir quoi décocher.
  message.value = err.id === undefined ? texte : `${err.id} : ${texte}`
}

/** Le refus de clore s'affiche près du bouton (B3), pas seulement en haut de page. */
const messageCloture = ref('')
const clore = async (): Promise<void> => {
  occupe.value = true
  message.value = ''
  messageCloture.value = ''
  try {
    await apiInstances.cloreRevue({ revue: props.fiche.id, actions: [] })
    emit('change')
  } catch (e) {
    erreur(e)
    messageCloture.value = message.value
    message.value = ''
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <div class="seance">
    <MessageErreur
      :message="message"
    />
    <p
      v-if="aDeplacer !== null"
      class="deplacer"
    >
      <button
        type="button"
        class="bouton plein"
        :disabled="occupe"
        data-testid="deplacer-vers-cette-seance"
        @click="deplacerVersCetteSeance"
      >
        {{ t('seance.deplacer_ici', { id: aDeplacer.decision }) }}
      </button>
    </p>
    <RechercheObjet
      v-if="rechercheOuverte"
      :titre="formatArchitecture ? t('comites.architecture.inscrire') : formatInvestissement ? t('comites.investissement.sujet_porte') : t('seance.inscrire_decision')"
      :aide="formatArchitecture ? t('comites.architecture.inscrire_aide') : t('seance.inscrire_aide')"
      :types="['decision']"
      pour="ordre_du_jour"
      :deja-pris="inscrits.map((l) => l.id)"
      :filtre="filtreArchitecture"
      @choisi="inscrire"
      @ferme="rechercheOuverte = false"
    >
      <p
        v-if="formatArchitecture"
        class="info"
      >
        {{ t('comites.architecture.creer_aide') }}
        <a
          href="#/decisions"
          target="_blank"
          rel="noopener"
        >{{ t('comites.architecture.lien_externe', { libelle: t('comites.architecture.creer') }) }}</a>
      </p>
    </RechercheObjet>
    <p
      v-if="nonTenue"
      class="erreur"
      role="status"
      data-testid="seance-non-tenue"
    >
      <strong>{{ t('seance.non_tenue') }}</strong> {{ t('seance.non_tenue_aide') }}
    </p>
    <SeanceMep
      v-if="formatMep"
      :revue="fiche.id"
      :cle="clePoints"
      :peut-gerer="peutGerer && fiche.statut !== 'tenue'"
    />
    <p
      v-if="formatInvestissement && peutGerer && fiche.statut !== 'tenue'"
      class="haut-invest"
    >
      <button
        type="button"
        :disabled="occupe"
        data-testid="inscrire-sujet"
        @click="choixSujet = true"
      >
        {{ t('comites.investissement.inscrire_sujet') }}
      </button>
    </p>
    <Dialogue
      v-if="choixSujet"
      :titre="t('comites.investissement.inscrire_sujet')"
      variante="simple"
      @ferme="choixSujet = false"
    >
      <p class="info">
        {{ t('comites.investissement.choix_aide') }}
      </p>
      <div class="choix-sujet">
        <button
          type="button"
          class="discret"
          data-testid="sujet-demande"
          @click="choisirSujet('demande')"
        >
          {{ t('comites.investissement.sujet_demande') }}
        </button>
        <button
          type="button"
          class="discret"
          data-testid="sujet-porte"
          @click="choisirSujet('porte')"
        >
          {{ t('comites.investissement.sujet_porte') }}
        </button>
      </div>
      <template #pied>
        <button
          type="button"
          class="discret"
          @click="choixSujet = false"
        >
          {{ t('action.annuler') }}
        </button>
      </template>
    </Dialogue>
    <SeanceInvestissement
      v-if="formatInvestissement"
      ref="demandes"
      sans-bouton
      :seance="fiche.id"
      :cle="clePoints"
      :peut-gerer="peutGerer && fiche.statut !== 'tenue'"
      :peut-reporter="peutGerer && fiche.statut === 'tenue'"
      @change="emit('change')"
    />
    <BlocsDecisionsSeance
      v-if="!formatMep && !cloturee"
      :revue="fiche.id"
      :cle="clePoints"
      :categories="formatArchitecture ? ['design_authority'] : formatInvestissement ? ['porte_a', 'porte_b'] : undefined"
      :aide="formatArchitecture ? t('comites.architecture.pied') : undefined"
      :retrait="peutGerer && fiche.statut !== 'tenue'"
      :occupe="occupe"
      :membres="Array.isArray(fiche.brut['membres']) ? fiche.brut['membres'] : []"
      :noms="fiche.noms"
      @retirer="retirerInscrit"
      @change="emit('change')"
    >
      <template
        v-if="peutGerer && fiche.statut !== 'tenue' && !formatInvestissement"
        #haut
      >
        <button
          type="button"
          :disabled="occupe"
          @click="rechercheOuverte = true"
        >
          {{ formatArchitecture ? t('comites.architecture.inscrire') : t('seance.inscrire_decision') }}
        </button>
      </template>
    </BlocsDecisionsSeance>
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
        <MessageErreur
          :message="messageCloture"
          data-testid="erreur-cloture"
        />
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
  </div>
</template>

<style scoped>
.seance { display: grid; gap: 1.25rem; }
@media (max-width: 56.25rem) { .seance { grid-template-columns: minmax(0, 1fr); } }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.info { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.tableau-odj { margin-bottom: 0.75rem; }
.sujets, ul { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { .sujets, ul { grid-template-columns: minmax(0, 1fr); } }
.sujets li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.issue { font-weight: 600; }
h3 { margin: 1rem 0 0.4rem; font-size: 0.95rem; }
.propositions ul { list-style: none; padding: 0; }
.cloture { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-top: 1rem; }
.cr-edition { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .cr-edition { grid-template-columns: minmax(0, 1fr); } }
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
.haut-invest { margin: 0; }
.choix-sujet { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 0.75rem; }
</style>
