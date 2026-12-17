<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiChecklistMep } from '~/api/checklist-mep'
import Carte from '~/components/socle/Carte.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { deplacer, idPointDepuisLibelle, type PointChecklistApi, type QuiRemplitApi, type RubriqueMepApi, type VueChecklistMepApi } from '~/utils/checklist-mep'
import FenetrePointChecklist from './FenetrePointChecklist.vue'

/**
 * Paramétrage › Comité de mise en production (UX-E37, LLD seance-mep § 2.1) : le modèle de checklist propre au client. Le serveur sert le modèle, les points Cadre
 * et le geste `modifiable` (rôle et fichier valide) ; chaque geste envoie la liste complète des points, que le serveur revalide (ids, point Cadre non supprimable,
 * version +1). Ordre : flèches « monter » et « descendre » (clavier).
 */
const { t } = useI18n()
const api = useApiChecklistMep()
const { envoi, erreur, executer } = useEnvoi()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const vue = ref<VueChecklistMepApi | null>(null)
const message = ref('')
const fenetre = ref<'ajout' | PointChecklistApi | null>(null)
const reinit = ref(false)
const dialogueReinit = ref<InstanceType<typeof Dialogue> | null>(null)
const fenetrePoint = ref<InstanceType<typeof FenetrePointChecklist> | null>(null)

const charger = async (): Promise<void> => {
  try {
    vue.value = await api.lireChecklistMep()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
const points = computed(() => vue.value?.modele.points ?? [])
const modifiable = computed(() => vue.value?.modifiable === true)
const estCadre = (id: string): boolean => vue.value?.pointsCadre.includes(id) === true

const colonnes = computed<Colonne[]>(() => [
  { cle: 'ordre', libelle: t('checklist_mep.colonne.ordre'), carte: 'masque' },
  { cle: 'rubrique', libelle: t('checklist_mep.colonne.rubrique'), carte: 'info' },
  { cle: 'libelle', libelle: t('checklist_mep.colonne.point'), entete: true, carte: 'titre' },
  { cle: 'qui', libelle: t('checklist_mep.colonne.qui'), carte: 'info' },
  { cle: 'actif', libelle: t('checklist_mep.colonne.actif'), carte: 'info' },
  { cle: 'gestes', libelle: t('checklist_mep.colonne.actions'), carte: 'masque' },
])
const lignes = computed(() => points.value.map((p, i) => ({ ...p, index: i })))
const pointDe = (ligne: Record<string, unknown>): PointChecklistApi | undefined => points.value.find((p) => p.id === ligne['id'])
const documentsDe = (p: PointChecklistApi): string[] => (p.remplissage.par === 'cadre' ? p.remplissage.documents : [])
const texteQui = (p: PointChecklistApi): string => {
  if (p.remplissage.par === 'manuel') return t(`checklist_mep.qui.${p.remplissage.qui}`)
  const docs = documentsDe(p)
  if (docs.length === 1) return t('checklist_mep.cadre_document', { document: t(`mep.documents.type.${docs[0] ?? ''}`) })
  return docs.length > 1 ? t('checklist_mep.cadre_documents') : ''
}

/** Envoie la liste complète ; le serveur rend le modèle écrit. */
const enregistrer = async (suivants: PointChecklistApi[]): Promise<boolean> => {
  message.value = ''
  const ok = await executer(async () => {
    const modele = await api.modifierChecklistMep({ points: suivants })
    if (vue.value !== null) vue.value = { ...vue.value, source: 'fichier', modele }
  })
  if (ok) message.value = t('checklist_mep.enregistre')
  return ok
}
const basculer = (p: PointChecklistApi): Promise<boolean> => enregistrer(points.value.map((x) => (x.id === p.id ? { ...x, actif: !x.actif } : x)))
const retirer = (p: PointChecklistApi): Promise<boolean> => enregistrer(points.value.filter((x) => x.id !== p.id))
const bouger = (index: number, sens: -1 | 1): Promise<boolean> => enregistrer(deplacer(points.value, index, sens))

const valider = async (v: { libelle: string; rubrique: RubriqueMepApi; qui: QuiRemplitApi }): Promise<void> => {
  const courant = fenetre.value
  const libelle = v.libelle.trim()
  let suivants: PointChecklistApi[]
  if (courant === 'ajout' || courant === null) {
    suivants = [...points.value, { id: idPointDepuisLibelle(libelle, points.value.map((p) => p.id)), rubrique: v.rubrique, libelle, remplissage: { par: 'manuel', qui: v.qui }, actif: true }]
  } else {
    suivants = points.value.map((p) => (p.id !== courant.id ? p : { ...p, libelle, rubrique: v.rubrique, remplissage: p.remplissage.par === 'manuel' ? { par: 'manuel', qui: v.qui } : p.remplissage }))
  }
  if (await enregistrer(suivants)) fenetrePoint.value?.fermer()
}
const reinitialiser = async (): Promise<void> => {
  message.value = ''
  const ok = await executer(async () => {
    const modele = await api.reinitialiserChecklistMep()
    if (vue.value !== null) vue.value = { ...vue.value, source: 'fichier', modele }
  })
  if (ok) {
    message.value = t('checklist_mep.enregistre')
    dialogueReinit.value?.fermer()
  }
}
</script>

<template>
  <div class="checklist-mep">
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <Carte
      v-else-if="vue"
      :titre="t('checklist_mep.titre')"
    >
      <p class="aide">
        {{ t('checklist_mep.aide') }} · {{ t('checklist_mep.version', { version: vue.modele.version }) }}
      </p>
      <p
        v-if="vue.erreur"
        class="alerte"
        role="alert"
      >
        {{ t('checklist_mep.fichier_invalide') }}
      </p>
      <p
        v-else-if="!modifiable"
        class="aide"
      >
        {{ t('checklist_mep.lecture_seule') }}
      </p>
      <div
        v-if="modifiable"
        class="gestes"
      >
        <button
          type="button"
          class="bouton"
          :disabled="envoi"
          @click="reinit = true"
        >
          {{ t('checklist_mep.reinitialiser') }}
        </button>
        <button
          type="button"
          class="bouton principal"
          :disabled="envoi"
          @click="fenetre = 'ajout'"
        >
          {{ t('checklist_mep.ajouter') }}
        </button>
      </div>
      <MessageErreur :message="erreur" />
      <p
        v-if="message && !erreur"
        class="ok"
        role="status"
      >
        {{ message }}
      </p>
      <Tableau
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="id"
        lisible
        deborde
        animee
      >
        <template #cell-ordre="{ ligne }">
          <span
            v-if="modifiable"
            class="ordre"
          >
            <button
              type="button"
              class="icone"
              :disabled="envoi || ligne['index'] === 0"
              :aria-label="t('checklist_mep.monter', { libelle: ligne['libelle'] })"
              @click="bouger(Number(ligne['index']), -1)"
            >{{ t('checklist_mep.symbole.monter') }}</button>
            <button
              type="button"
              class="icone"
              :disabled="envoi || ligne['index'] === points.length - 1"
              :aria-label="t('checklist_mep.descendre', { libelle: ligne['libelle'] })"
              @click="bouger(Number(ligne['index']), 1)"
            >{{ t('checklist_mep.symbole.descendre') }}</button>
          </span>
        </template>
        <template #cell-rubrique="{ ligne }">
          {{ t(`checklist_mep.rubrique.${ligne['rubrique']}`) }}
        </template>
        <template #cell-qui="{ ligne }">
          <template v-if="pointDe(ligne)">
            <Pill
              v-if="estCadre(String(ligne['id']))"
              :libelle="t('checklist_mep.cadre')"
              couleur="brouillon"
            />
            {{ texteQui(pointDe(ligne) as PointChecklistApi) }}
          </template>
        </template>
        <template #cell-actif="{ ligne }">
          <input
            type="checkbox"
            :checked="ligne['actif'] === true"
            :disabled="!modifiable || envoi"
            :aria-label="t('checklist_mep.actif_aria', { libelle: ligne['libelle'] })"
            @change="pointDe(ligne) && basculer(pointDe(ligne) as PointChecklistApi)"
          >
        </template>
        <template #cell-gestes="{ ligne }">
          <span
            v-if="modifiable && pointDe(ligne)"
            class="ordre"
          >
            <button
              type="button"
              class="icone"
              :disabled="envoi"
              :aria-label="t('checklist_mep.modifier', { libelle: ligne['libelle'] })"
              @click="fenetre = pointDe(ligne) ?? null"
            >{{ t('checklist_mep.symbole.modifier') }}</button>
            <button
              v-if="!estCadre(String(ligne['id']))"
              type="button"
              class="icone"
              :disabled="envoi"
              :aria-label="t('checklist_mep.retirer', { libelle: ligne['libelle'] })"
              @click="retirer(pointDe(ligne) as PointChecklistApi)"
            >{{ t('checklist_mep.symbole.retirer') }}</button>
          </span>
        </template>
      </Tableau>
      <p class="note">
        {{ t('checklist_mep.note') }}
      </p>
    </Carte>
    <FenetrePointChecklist
      v-if="fenetre !== null"
      ref="fenetrePoint"
      :point="fenetre === 'ajout' ? null : fenetre"
      :envoi="envoi"
      :erreur="erreur"
      @valide="valider"
      @ferme="fenetre = null"
    />
    <Dialogue
      v-if="reinit"
      ref="dialogueReinit"
      :titre="t('checklist_mep.reinitialiser')"
      variante="simple"
      soumettre
      @ferme="reinit = false"
      @soumet="reinitialiser"
    >
      <p>{{ t('checklist_mep.reinitialiser_confirme') }}</p>
      <template #pied>
        <PiedDialogue
          :valider="t('checklist_mep.reinitialiser_valider')"
          :envoi="envoi"
          @annule="dialogueReinit?.fermer()"
        />
      </template>
    </Dialogue>
  </div>
</template>

<style scoped>
.checklist-mep { max-width: 80rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.alerte { margin: 0 0 0.75rem; padding: 0.5rem 0.75rem; background: var(--surface-douce); border: 1px solid var(--statut-ecart); border-radius: var(--rayon-petit); }
.gestes { display: flex; justify-content: flex-end; gap: 0.5rem; margin-bottom: 0.75rem; }
.ok { margin: 0.5rem 0; color: var(--texte-secondaire); }
.note { margin: 0.75rem 0 0; font-size: 0.85rem; color: var(--texte-secondaire); }
.ordre { display: inline-flex; gap: 0.25rem; }
.icone { font: inherit; min-width: 1.75rem; min-height: 1.75rem; padding: 0; color: var(--texte); background: transparent; border: 1px solid transparent; border-radius: var(--rayon-petit); cursor: pointer; }
.icone:hover:not(:disabled) { border-color: var(--bordure-controle); }
.icone:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.icone:disabled { opacity: 0.35; cursor: default; }
</style>
