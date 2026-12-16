<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiDonneesMaitres } from '~/api/donnees-maitres'
import type { FiltreStatutDonneesMaitres, LigneDonneeMaitreApi, ListeDonneesMaitresApi } from '~/api/donnees-maitres.types'
import DialogueDonneeMaitre from '~/components/donnees-maitres/DialogueDonneeMaitre.vue'
import PastilleMaitre from '~/components/donnees-maitres/PastilleMaitre.vue'
import type { Ligne } from '~/utils/tableau'

/**
 * Liste des données maîtres (UX-E23-F01, PNG 01). Le serveur filtre (recherche `q`, statut `?statut=` de l'URL, actives par défaut), compte, rend le plafond,
 * les domaines déjà utilisés et le geste « ajouter » (permis, ou refusé avec sa raison) ; l'écran n'en calcule rien.
 */
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const api = useApiDonneesMaitres()
definirEcran({ titre: t('donnees_maitres.titre') })
const recherche = ref('')
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const liste = ref<ListeDonneesMaitresApi | null>(null)
const creation = ref(false)
const statut = computed<FiltreStatutDonneesMaitres | undefined>(() => {
  const s = route.query['statut']
  return s === 'retiree' || s === 'toutes' ? s : undefined
})
const requete = (): string => {
  const p = new URLSearchParams()
  if (recherche.value.trim() !== '') p.set('q', recherche.value.trim())
  if (statut.value !== undefined) p.set('statut', statut.value)
  return p.toString()
}
let numero = 0
const charger = async (): Promise<void> => {
  numero += 1
  const moi = numero
  try {
    const lu = await api.listerDonneesMaitres({ requete: requete() })
    if (moi !== numero) return
    liste.value = lu
    etat.value = 'pret'
  } catch {
    if (moi === numero) etat.value = 'erreur'
  }
}
// La frappe n'appelle le serveur qu'une fois la saisie posée ; la liste affichée reste en place pendant l'appel.
let minuteur: ReturnType<typeof setTimeout> | undefined
watch(recherche, () => {
  clearTimeout(minuteur)
  minuteur = setTimeout(() => { void charger() }, 250)
})
onBeforeUnmount(() => { clearTimeout(minuteur) })
watch(statut, () => { void charger() }, { immediate: true })

const colonnes = computed(() => [
  { cle: 'nom', libelle: t('donnees_maitres.colonne.nom'), tri: true, entete: true },
  { cle: 'description', libelle: t('donnees_maitres.colonne.description') },
  { cle: 'maitres', libelle: t('donnees_maitres.colonne.maitres') },
  { cle: 'domaine', libelle: t('donnees_maitres.colonne.domaine'), tri: true },
  { cle: 'applications', libelle: t('donnees_maitres.colonne.applications'), aligne: 'droite' as const, tri: true },
  { cle: 'circulation', libelle: t('donnees_maitres.colonne.circulation') },
])
const lignes = computed<Ligne[]>(() => (liste.value?.lignes ?? []).map((d) => ({ id: d.id, nom: d.titre, description: d.resume, domaine: d.domaine, applications: d.applications })))
const de = (l: Ligne): LigneDonneeMaitreApi | undefined => liste.value?.lignes.find((x) => x.id === l['id'])
const nomsMaitres = (d: LigneDonneeMaitreApi): string => d.maitres.map((m) => m.titre ?? m.application ?? '').join(' · ')
const ouvrir = (l: Ligne): void => { void router.push(`/donnees-maitres/${String(l['id'])}`) }
const refus = computed(() => {
  const g = liste.value?.gestes.creer
  return g === undefined || g.permis ? '' : t(`donnees_maitres.refus.${g.raison ?? 'role'}`)
})
const cree = (id: string): void => {
  creation.value = false
  void router.push(`/donnees-maitres/${id}`)
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !liste"
    @reessayer="charger"
  />
  <div
    v-else
    class="donnees"
  >
    <p class="sous-titre">
      {{ t('donnees_maitres.sous_titre') }}
    </p>
    <div class="barre">
      <input
        v-model="recherche"
        type="search"
        class="champ"
        :placeholder="t('donnees_maitres.rechercher')"
        :aria-label="t('donnees_maitres.rechercher_libelle')"
      >
      <span class="legende">
        <span><i class="point unique" />{{ t('donnees_maitres.maitre.legende_unique') }}</span>
        <span><i class="point plusieurs" />{{ t('donnees_maitres.maitre.legende_plusieurs') }}</span>
      </span>
      <button
        type="button"
        class="bouton principal"
        :disabled="!liste.gestes.creer.permis"
        :title="refus === '' ? undefined : refus"
        @click="creation = true"
      >
        {{ t('donnees_maitres.ajouter') }}
      </button>
    </div>
    <Carte>
      <Tableau
        v-if="lignes.length > 0"
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="id"
        ouvrable
        lisible
        @ouvrir="ouvrir"
      >
        <template #cell-nom="{ ligne }">
          <b>{{ ligne['nom'] }}</b>
          <Pill
            v-if="de(ligne)?.statut === 'retiree'"
            couleur="brouillon"
            :libelle="t('donnees_maitres.fiche.retiree')"
          />
        </template>
        <template #cell-maitres="{ ligne }">
          <template v-if="de(ligne)">
            <PastilleMaitre
              :etat="de(ligne)?.etat ?? 'aucun'"
              :nombre="de(ligne)?.maitres.length ?? 0"
            />
            <span class="noms">{{ nomsMaitres(de(ligne) as LigneDonneeMaitreApi) }}</span>
          </template>
        </template>
        <template #cell-applications="{ ligne }">
          {{ t('donnees_maitres.applications', { n: ligne['applications'] }, Number(ligne['applications'])) }}
        </template>
        <template #cell-circulation="{ ligne }">
          <NuxtLink
            :to="`/donnees-maitres/${String(ligne['id'])}`"
            class="circulation"
            @click.stop
          >
            {{ t('donnees_maitres.voir_circulation') }}
          </NuxtLink>
        </template>
      </Tableau>
      <EtatVide
        v-else
        :texte="t('donnees_maitres.aucune')"
      />
    </Carte>
    <p class="pied">
      {{ t('donnees_maitres.plafond', { n: liste.total, max: liste.max }, liste.total) }}
      {{ t('donnees_maitres.pied') }}
    </p>
    <DialogueDonneeMaitre
      v-if="creation"
      :domaines="liste.domaines"
      @ferme="creation = false"
      @enregistre="cree"
    />
  </div>
</template>

<style scoped>
.donnees { display: grid; gap: 0.9rem; }
@media (max-width: 56.25rem) { .donnees { grid-template-columns: minmax(0, 1fr); } }
.sous-titre, .pied { margin: 0; color: var(--texte-secondaire); }
.barre { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; }
.barre input { width: 18rem; padding: 0.45rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); font: inherit; }
.barre .bouton { margin-left: auto; }
.legende { display: flex; gap: 1rem; font-size: 0.875rem; color: var(--texte-secondaire); }
.point { display: inline-block; width: 0.7rem; height: 0.7rem; border-radius: 3px; margin-right: 0.35rem; vertical-align: -1px; }
.point.unique { background: var(--statut-conforme); }
.point.plusieurs { background: var(--statut-attente); }
.circulation { display: inline-block; white-space: nowrap; padding: 0.25rem 0.7rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); font-size: 0.875rem; text-decoration: none; }
.circulation:hover { border-color: var(--couleur-accent); }
.noms { display: block; margin-top: 0.2rem; font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
