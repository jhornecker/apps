<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BlocDependancesNonTenues from '~/components/dependances/BlocDependancesNonTenues.vue'
import type { Colonne } from '~/components/socle/Tableau.vue'

/** Flash classique (`GET /flash`, maquette 01) : repli tant que le serveur ne sert pas `GET /flash-profil` (Flash par profil). À retirer avec le dev serveur. */
type Flash = {
  indicateurs: {
    initiativesEnInstruction: number
    decisionsAArbitrer: { total: number; plusDe30Jours: number }
    revuesEcartsEchues: number
    ncOuvertes: { total: number; majeures: number }
    couvertureGaps: { couverts: number; total: number }
  }
  aArbitrer: { adr: string; titre: string; attenteJours: number; initiative: string | null; bloquant: boolean; requisAvant: string | null; reports: number }[]
  initiativesIncompletes: { id: string; titre: string; completude: number; questionsManquantes: string[] }[]
  dette: { assumee: number; subie: number; enResorption: number }
  /** Portefeuilles au-delà de leur plafond de P1 (L4-E05) : alerte permanente, jamais un blocage. */
  plafondsP1: { portefeuille: string; plafond: number; nombre: number; depasse: boolean; excedent: number }[]
}
const { t } = useI18n()
const { nombre } = useFormat()
const api = useApi()
const { libelle: libellePortefeuille, charger: chargerParametrage } = useParametrage()
const flash = ref<Flash | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    flash.value = await api.lire<Flash>('flash')
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(async () => {
  await chargerParametrage()
  await charger()
})

const colonnes = computed<Colonne[]>(() => [
  { cle: 'adr', libelle: t('flash.colonne.adr') },
  { cle: 'titre', libelle: t('flash.colonne.decision') },
  { cle: 'initiative', libelle: t('flash.colonne.initiative') },
  { cle: 'attenteJours', libelle: t('flash.colonne.attente') },
])
const pourcentage = (c: { couverts: number; total: number }): number => (c.total === 0 ? 0 : c.couverts / c.total)
/** Part d'un segment de la barre de dette, en pourcentage de la largeur (attribut SVG : aucune style en ligne, la CSP l'interdit). */
const part = (n: number): number => (totalDette.value === 0 ? 0 : (n / totalDette.value) * 100)
const totalDette = computed(() => (flash.value ? flash.value.dette.assumee + flash.value.dette.subie + flash.value.dette.enResorption : 0))
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !flash"
    @reessayer="charger"
  />
  <div
    v-else
    class="flash"
  >
    <div class="tuiles">
      <Indicateur
        :libelle="t('flash.indicateur.instruction')"
        :valeur="nombre(flash.indicateurs.initiativesEnInstruction)"
      />
      <Indicateur
        :libelle="t('flash.indicateur.arbitrer')"
        :valeur="nombre(flash.indicateurs.decisionsAArbitrer.total)"
        :precision="t('flash.indicateur.arbitrer_precision', { n: flash.indicateurs.decisionsAArbitrer.plusDe30Jours })"
        couleur="attente"
      />
      <Indicateur
        :libelle="t('flash.indicateur.ecarts_a_revoir')"
        :valeur="nombre(flash.indicateurs.revuesEcartsEchues)"
        :precision="t('flash.indicateur.ecarts_a_revoir_precision')"
        couleur="ecart"
      />
      <Indicateur
        :libelle="t('flash.indicateur.nc')"
        :valeur="nombre(flash.indicateurs.ncOuvertes.total)"
        :precision="t('flash.indicateur.nc_precision', { n: flash.indicateurs.ncOuvertes.majeures })"
      />
      <Indicateur
        :libelle="t('flash.indicateur.couverture')"
        :valeur="t('flash.pourcentage', { n: Math.round(pourcentage(flash.indicateurs.couvertureGaps) * 100) })"
        :precision="t('flash.indicateur.couverture_precision', { n: flash.indicateurs.couvertureGaps.total - flash.indicateurs.couvertureGaps.couverts })"
        couleur="conforme"
      />
    </div>
    <section
      v-if="flash.plafondsP1.length > 0"
      class="plafond-p1"
      role="status"
      :aria-label="t('flash.plafond.titre')"
    >
      <strong>{{ t('flash.plafond.titre') }}</strong>
      <ul>
        <li
          v-for="p in flash.plafondsP1"
          :key="p.portefeuille"
        >
          {{ t('flash.plafond.ligne', { portefeuille: libellePortefeuille(p.portefeuille), nombre: p.nombre, plafond: p.plafond }) }}
          <NuxtLink to="/arbitrage">
            {{ t('flash.plafond.lien') }}
          </NuxtLink>
        </li>
      </ul>
    </section>
    <BlocDependancesNonTenues />
    <div class="grille">
      <Carte :titre="t('flash.arbitrer')">
        <template #action>
          <NuxtLink to="/instances">
            {{ t('flash.preparer_odj') }}
          </NuxtLink>
        </template>
        <Tableau
          :colonnes="colonnes"
          :lignes="flash.aArbitrer"
          cle-ligne="adr"
          :tri-initial="{ cle: 'attenteJours', sens: 'desc' }"
        >
          <template #cell-adr="{ valeur }">
            <IdLink :id="String(valeur)" />
          </template>
          <template #cell-initiative="{ valeur }">
            <IdLink
              v-if="valeur"
              :id="String(valeur)"
            />
            <span v-else>{{ t('flash.transverse') }}</span>
          </template>
          <template #cell-attenteJours="{ valeur, ligne }">
            <span :class="{ retard: Number(valeur) > 30 }">{{ t('flash.jours', { n: valeur }) }}</span>
            <Pill
              v-if="Number(ligne['reports']) >= 2"
              :libelle="t('flash.reports', { n: ligne['reports'] as number })"
              couleur="ecart"
            />
          </template>
        </Tableau>
      </Carte>
      <div class="colonne">
        <Carte :titre="t('flash.incompletes')">
          <EtatVide
            v-if="flash.initiativesIncompletes.length === 0"
            :titre="t('flash.aucune_incomplete')"
            :texte="''"
          />
          <ul class="incompletes">
            <li
              v-for="i in flash.initiativesIncompletes"
              :key="i.id"
            >
              <IdLink :id="i.id" />
              <span class="titre">{{ i.titre }}</span>
              <meter
                min="0"
                max="10"
                :value="i.completude"
                :aria-label="t('flash.completude', { n: i.completude })"
              />
              <span class="note">{{ t('fiche.note', { n: i.completude, max: 10 }) }}</span>
            </li>
          </ul>
        </Carte>
        <Carte :titre="t('flash.dette')">
          <svg
            class="barre"
            role="img"
            :aria-label="t('flash.dette')"
            viewBox="0 0 100 4"
            preserveAspectRatio="none"
          >
            <rect
              class="assumee"
              x="0"
              y="0"
              height="4"
              :width="part(flash.dette.assumee)"
            />
            <rect
              class="subie"
              y="0"
              height="4"
              :x="part(flash.dette.assumee)"
              :width="part(flash.dette.subie)"
            />
            <rect
              class="resorption"
              y="0"
              height="4"
              :x="part(flash.dette.assumee) + part(flash.dette.subie)"
              :width="part(flash.dette.enResorption)"
            />
          </svg>
          <p
            v-if="totalDette === 0"
            class="vide"
          >
            {{ t('flash.dette_vide') }}
          </p>
          <ul class="legende">
            <li>
              <Pill
                :libelle="String(flash.dette.assumee)"
                couleur="nuance"
              /> {{ t('flash.dette_assumee') }}
            </li>
            <li>
              <Pill
                :libelle="String(flash.dette.subie)"
                couleur="ecart"
              /> {{ t('flash.dette_subie') }}
            </li>
            <li>
              <Pill
                :libelle="String(flash.dette.enResorption)"
                couleur="conforme"
              /> {{ t('flash.dette_resorption') }}
            </li>
          </ul>
        </Carte>
      </div>
    </div>
  </div>
</template>

<style scoped>
.flash { display: grid; gap: 1.5rem; }
.tuiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 1rem; }
.grille { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 1.5rem; align-items: start; }
.colonne { display: grid; gap: 1.5rem; }
.plafond-p1 { display: grid; gap: 0.35rem; padding: 0.7rem 1rem; border: 1.5px solid color-mix(in srgb, var(--statut-attente) 60%, var(--surface)); border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
.plafond-p1 ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.2rem; }
.retard { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); font-weight: 600; }
.incompletes { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
.incompletes li { display: grid; grid-template-columns: auto 1fr 5rem auto; gap: 0.6rem; align-items: center; }
.titre { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.note { color: var(--texte-secondaire); }
meter { width: 100%; }
.barre { display: block; width: 100%; height: 0.8rem; border-radius: 999px; background: var(--bordure); }
.assumee { fill: var(--statut-nuance); }
.subie { fill: var(--statut-ecart); }
.resorption { fill: var(--statut-conforme); }
.legende { list-style: none; margin: 0.9rem 0 0; padding: 0; display: grid; gap: 0.4rem; }
.vide { color: var(--texte-secondaire); }
@media (max-width: 1100px) { .grille { grid-template-columns: minmax(0, 1fr); } }
</style>
