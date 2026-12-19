<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux } from '~/api/enjeux'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import ArbreEnjeux from '~/components/enjeux/ArbreEnjeux.vue'
import DialogueOperationnel from '~/components/enjeux/DialogueOperationnel.vue'
import DialogueRattacherGap from '~/components/enjeux/DialogueRattacherGap.vue'
import FenetreEnjeu from '~/components/enjeux/FenetreEnjeu.vue'
import GestesEnjeu from '~/components/enjeux/GestesEnjeu.vue'
import DialogueResultatCle from '~/components/enjeux/DialogueResultatCle.vue'
import DialogueStrategique from '~/components/enjeux/DialogueStrategique.vue'
import PanneauGap from '~/components/enjeux/PanneauGap.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import { nbAValider, nbOperationnels, type ArbreEnjeuxApi, type CibleResultat, type EnjeuOperationnelApi, type EnjeuStrategiqueApi, type OrigineGap } from '~/utils/enjeux-okr'
import { lienFiche } from '~/utils/ids'
import { datesIsoEnTexte } from '~/utils/dates'
import { nomAffiche } from '~/utils/personnes'
import { oublierCodesEnjeux } from '~/composables/useCodesEnjeux'

/**
 * Enjeux : carte compacte (stratégiques en colonnes, opérationnels en tuiles) sur `GET /enjeux/arbre` ; le clic sur une tuile ouvre le détail (résultats
 * clés, écarts rattachés, « Rattacher un écart »), « + » ajoute un enjeu opérationnel. Tant que le serveur ne porte pas cette route, la page retombe
 * sur la liste simple d'avant (`ListeObjets`). Les enjeux dépréciés (UX-E42) sont masqués, listés à part sous « Afficher les dépréciés (n) »
 * avec « Rétablir ». Présentation seulement : le serveur range, compte, dit si le plafond est atteint et décide des droits.
 */
const { t } = useI18n()
const api = useApiEnjeux()
const { aRole } = useSession()
const arbre = ref<ArbreEnjeuxApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret' | 'liste'>('chargement')
const operationnel = ref<EnjeuStrategiqueApi | undefined>(undefined)
const gap = ref<OrigineGap | undefined>(undefined)
const strategique = ref(false)
const resultat = ref<CibleResultat | undefined>(undefined)
const rattacher = ref<EnjeuOperationnelApi | undefined>(undefined)
/** Enjeu opérationnel dont la fenêtre de détail est ouverte (retrouvé dans l'arbre à chaque rechargement). */
const detailId = ref<string | undefined>(undefined)
const detail = computed(() => {
  for (const s of arbre.value?.strategiques ?? []) {
    const o = s.operationnels.find((x) => x.id === detailId.value)
    if (o !== undefined) return { strategique: s, enjeu: o }
  }
  return undefined
})
const message = ref('')
const voirDeprecies = ref(false)
const codeStrategique = (id: string | null): string => arbre.value?.strategiques.find((s) => s.id === id)?.code ?? id ?? ''
const apresGeste = async (m: string): Promise<void> => {
  oublierCodesEnjeux()
  message.value = m
  await charger()
}
const apresSuppression = async (): Promise<void> => {
  detailId.value = undefined
  await apresGeste(t('enjeux.depreciation.message_supprime'))
}
const peutAjouter = computed(() => aRole('architecte'))

const charger = async (): Promise<void> => {
  try {
    arbre.value = await api.lireArbreEnjeux()
    etat.value = 'pret'
  } catch (e) {
    // Route absente (serveur pas encore à jour) : la liste simple reste utilisable ; toute autre panne est montrée.
    etat.value = (e as { statusCode?: number }).statusCode === 404 ? 'liste' : 'erreur'
  }
}
onMounted(charger)
const apresOperationnel = async (): Promise<void> => {
  operationnel.value = undefined
  await charger()
}
const ouvrirStrategique = (): void => {
  const a = arbre.value
  if (a?.plafondAtteint === true) message.value = t('enjeux.strategique_max', { max: a.maxStrategiques })
  else strategique.value = true
}
const apresStrategique = async (): Promise<void> => {
  strategique.value = false
  message.value = t('enjeux.message_strategique_cree')
  await charger()
}
const apresResultat = async (): Promise<void> => {
  resultat.value = undefined
  message.value = t('enjeux.message_resultat_enregistre')
  await charger()
}
const apresRattachement = async (): Promise<void> => {
  rattacher.value = undefined
  message.value = t('enjeux.rattacher.gap_rattache')
  await charger()
}
const creerDepuisRattacher = (): void => {
  const e = rattacher.value
  if (e === undefined) return
  rattacher.value = undefined
  gap.value = { enjeu: e, horizon: e.horizon ?? arbre.value?.strategiques.find((s) => s.operationnels.some((o) => o.id === e.id))?.horizon ?? null }
}
const apresGap = async (): Promise<void> => {
  gap.value = undefined
  message.value = t('enjeux.gap_cree')
  await charger()
}
</script>

<template>
  <ListeObjets
    v-if="etat === 'liste'"
    rubrique="enjeux"
  />
  <Chargement v-else-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || arbre === undefined"
    @reessayer="charger"
  />
  <div
    v-else
    class="page"
  >
    <div class="barre">
      <span class="muted">{{ t('enjeux.intro') }}</span>
      <span class="espace" />
      <span class="muted">{{ t('enjeux.compteur', { n: arbre.strategiques.length, o: nbOperationnels(arbre), v: nbAValider(arbre) }) }}</span>
      <span class="muted">{{ t('enjeux.max', { n: arbre.strategiques.length, max: arbre.maxStrategiques }) }}</span>
      <BoutonExportSlide
        commande="exporterSlideEnjeux"
        :libelle="t('export.slide_enjeux')"
        testid="exporter-slide-enjeux"
      />
      <BoutonPlus
        v-if="peutAjouter"
        :libelle="t('enjeux.ajouter_strategique')"
        :infobulle="arbre.plafondAtteint ? t('enjeux.strategique_max', { max: arbre.maxStrategiques }) : undefined"
        :inactif="arbre.plafondAtteint"
        @click="ouvrirStrategique"
      />
    </div>
    <p
      v-if="arbre.plafondAtteint && peutAjouter"
      class="bandeau-plafond"
      data-testid="plafond-atteint"
    >
      {{ t('enjeux.plafond_atteint', { n: arbre.strategiques.length, max: arbre.maxStrategiques }) }}
    </p>
    <p
      v-if="message !== ''"
      class="message"
      role="status"
    >
      {{ message }}
    </p>
    <ArbreEnjeux
      :arbre="arbre"
      :peut-ajouter="peutAjouter"
      @operationnel="(s) => (operationnel = s)"
      @ouvrir="(o) => (detailId = o.id)"
    />
    <FenetreEnjeu
      v-if="detail !== undefined"
      :key="`${detail.enjeu.id}-${detail.enjeu.nbGaps}`"
      :arbre="arbre"
      :strategique="detail.strategique"
      :enjeu="detail.enjeu"
      :peut-ajouter="peutAjouter"
      @ferme="detailId = undefined"
      @resultat="(c) => (resultat = c)"
      @rattacher="(e) => (rattacher = e)"
      @change="apresGeste"
      @supprime="apresSuppression"
    />
    <Carte
      v-if="arbre.nonRattaches.length > 0"
      :titre="t('enjeux.non_rattaches.titre', { n: arbre.nonRattaches.length })"
    >
      <p class="muted">
        {{ t('enjeux.non_rattaches.texte') }}
      </p>
      <ul class="non-rattaches">
        <li
          v-for="e in arbre.nonRattaches"
          :key="e.id"
        >
          <NuxtLink
            :to="lienFiche(e.id)"
            :title="e.id"
          >
            {{ e.titre }}
          </NuxtLink>
          <Pill
            :libelle="t('enjeux.a_rattacher_court')"
            couleur="brouillon"
          />
        </li>
      </ul>
    </Carte>
    <div
      v-if="arbre.deprecies.length > 0"
      class="deprecies"
    >
      <button
        type="button"
        class="bouton lien"
        :aria-expanded="voirDeprecies"
        data-testid="afficher-deprecies"
        @click="voirDeprecies = !voirDeprecies"
      >
        {{ voirDeprecies ? t('enjeux.depreciation.masquer') : t('enjeux.depreciation.afficher', { n: arbre.deprecies.length }) }}
      </button>
      <Carte
        v-if="voirDeprecies"
        :titre="t('enjeux.depreciation.liste_titre')"
      >
        <ul class="liste-deprecies">
          <li
            v-for="e in arbre.deprecies"
            :key="e.id"
            data-testid="enjeu-deprecie"
          >
            <NuxtLink
              :to="lienFiche(e.id)"
              :title="e.id"
              class="titre-deprecie"
            >
              {{ e.titre }}
            </NuxtLink>
            <Pill
              :libelle="t('enjeux.depreciation.pastille')"
              couleur="brouillon"
            />
            <span
              v-if="e.strategique !== null"
              class="muted"
            >{{ t('enjeux.depreciation.sous', { strategique: codeStrategique(e.strategique) }) }}</span>
            <span class="muted">{{ t('enjeux.depreciation.le', { date: datesIsoEnTexte(e.depreciation.le), par: nomAffiche(arbre.noms, e.depreciation.par), motif: e.depreciation.motif }) }}</span>
            <GestesEnjeu
              :id="e.id"
              :titre="e.titre"
              :gestes="{ deprecier: false, retablir: peutAjouter, supprimer: false }"
              @change="apresGeste"
            />
          </li>
        </ul>
      </Carte>
    </div>
    <DialogueOperationnel
      v-if="operationnel !== undefined"
      :strategique="operationnel"
      @ferme="operationnel = undefined"
      @cree="apresOperationnel"
    />
    <DialogueStrategique
      v-if="strategique"
      @ferme="strategique = false"
      @cree="apresStrategique"
    />
    <DialogueResultatCle
      v-if="resultat !== undefined"
      :cible="resultat"
      @ferme="resultat = undefined"
      @enregistre="apresResultat"
    />
    <DialogueRattacherGap
      v-if="rattacher !== undefined"
      :enjeu="rattacher"
      @ferme="rattacher = undefined"
      @rattache="apresRattachement"
      @creer="creerDepuisRattacher"
    />
    <PanneauGap
      v-if="gap !== undefined"
      :origine="gap"
      @ferme="gap = undefined"
      @cree="apresGap"
    />
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .page { grid-template-columns: minmax(0, 1fr); } }
.barre { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
.espace { flex: 1; }
.muted { color: var(--texte-secondaire); font-size: 0.85rem; margin: 0; }
.message { margin: 0; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: var(--surface-douce); }
.non-rattaches { margin: 0.5rem 0 0; padding-left: 0; list-style: none; display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { .non-rattaches { grid-template-columns: minmax(0, 1fr); } }
.non-rattaches li { display: flex; align-items: center; gap: 0.6rem; }
.bandeau-plafond { margin: 0; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); border-left: 3px solid var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); font-size: 0.9rem; }
.deprecies { display: grid; gap: 0.6rem; justify-items: start; }
.deprecies .lien { border: 0; background: none; padding: 0; color: var(--couleur-accent); cursor: pointer; font: inherit; font-size: 0.88rem; text-decoration: underline; }
.liste-deprecies { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.liste-deprecies li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.7rem; color: var(--texte-secondaire); }
.titre-deprecie { color: var(--texte-secondaire); }
</style>
