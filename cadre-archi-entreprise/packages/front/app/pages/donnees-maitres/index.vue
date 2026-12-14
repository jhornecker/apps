<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleMaitre from '~/components/donnees-maitres/PastilleMaitre.vue'
import {
  applicationsDe, DONNEES_MAITRES, etatMaitre, filtrerDonnees, maitresDe, MAX_DONNEES_MAITRES, trouverDonnee, type DonneeMaitre,
} from '~/utils/donnees-maitres-simule'
import type { Ligne } from '~/utils/tableau'

/** Liste des données maîtres (UX-E23-F01, PNG 01). Données SIMULÉES dans la maquette (`utils/donnees-maitres-simule.ts`). */
const { t } = useI18n()
const router = useRouter()
definirEcran({ titre: t('donnees_maitres.titre') })
const recherche = ref('')
const donnees = computed(() => filtrerDonnees(DONNEES_MAITRES, recherche.value))
const colonnes = computed(() => [
  { cle: 'nom', libelle: t('donnees_maitres.colonne.nom'), tri: true, entete: true },
  { cle: 'description', libelle: t('donnees_maitres.colonne.description') },
  { cle: 'maitres', libelle: t('donnees_maitres.colonne.maitres') },
  { cle: 'domaine', libelle: t('donnees_maitres.colonne.domaine'), tri: true },
  { cle: 'applications', libelle: t('donnees_maitres.colonne.applications'), aligne: 'droite' as const, tri: true },
  { cle: 'circulation', libelle: t('donnees_maitres.colonne.circulation') },
])
const lignes = computed<Ligne[]>(() => donnees.value.map((d) => ({ id: d.id, nom: d.nom, description: d.resume, domaine: d.domaine, applications: applicationsDe(d) })))
const de = (l: Ligne): DonneeMaitre | undefined => trouverDonnee(String(l['id']))
const ouvrir = (l: Ligne): void => { void router.push(`/donnees-maitres/${String(l['id'])}`) }
</script>

<template>
  <div class="donnees">
    <p class="sous-titre">
      {{ t('donnees_maitres.sous_titre') }}
    </p>
    <p
      class="simulee"
      role="note"
    >
      {{ t('donnees_maitres.simulee') }}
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
        disabled
        :title="t('donnees_maitres.ajouter_aide')"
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
        </template>
        <template #cell-maitres="{ ligne }">
          <template v-if="de(ligne)">
            <PastilleMaitre
              :etat="etatMaitre(de(ligne) as DonneeMaitre)"
              :nombre="maitresDe(de(ligne) as DonneeMaitre).length"
            />
            <span class="noms">{{ maitresDe(de(ligne) as DonneeMaitre).map((f) => f.nom).join(' · ') }}</span>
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
      {{ t('donnees_maitres.plafond', { n: DONNEES_MAITRES.length, max: MAX_DONNEES_MAITRES }, DONNEES_MAITRES.length) }}
      {{ t('donnees_maitres.pied') }}
    </p>
  </div>
</template>

<style scoped>
.donnees { display: grid; gap: 0.9rem; }
.sous-titre, .pied { margin: 0; color: var(--texte-secondaire); }
.simulee { margin: 0; font-size: 0.875rem; color: var(--texte-secondaire); font-style: italic; }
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
