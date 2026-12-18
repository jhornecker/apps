<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { bornesPaliers, hauteurBarre, type VueLicenceApi } from '~/utils/licence'
import { couleurNiveauAlerte } from '~/utils/statuts'
import { pct } from '~/utils/pourcentage'

/**
 * Licence (L6-E01-F01, RG-TRV-01) : nombre courant de contributeurs actifs, palier et historique mensuel. Tout chiffre vient du serveur
 * (`GET /licence`) : ce composant ne fait que présenter. Aucune personne n'est nommée. Visible de l'architecte ; le rôle est contrôlé dans le use case.
 */
const { t, n, d } = useI18n()
const api = useApiParametrage()
const etat = ref<'chargement' | 'erreur' | 'refuse' | 'pret'>('chargement')
const vue = ref<VueLicenceApi | undefined>(undefined)

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    vue.value = await api.lireLicence()
    etat.value = 'pret'
  } catch (e) {
    const statut = lireErreurApi(e).statut
    etat.value = statut === 403 || statut === 401 ? 'refuse' : 'erreur'
  }
}
const maximum = (v: VueLicenceApi): number => Math.max(1, ...v.historique.map((p) => p.nombre))
const libelleMois = (mois: string): string => d(new Date(`${mois}-01T00:00:00Z`), 'moisCourt')
const libelleMoisBref = (mois: string): string => d(new Date(`${mois}-01T00:00:00Z`), 'moisBref')
const libelleAlerte = (a: { code: string; valeur?: number; seuil?: number }): string => t(`licence.alerte.${a.code}`, { valeur: n(a.valeur ?? 0), seuil: n(a.seuil ?? 0) })
const libelleBornes = (b: { min: number; plafond: number | null }): string =>
  b.plafond === null ? t('licence.palier_bornes_hors', { min: n(b.min) }) : t('licence.palier_bornes', { min: n(b.min), plafond: n(b.plafond) })

onMounted(charger)
</script>

<template>
  <Carte :titre="t('licence.titre')">
    <Chargement v-if="etat === 'chargement' && !vue" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <p
      v-else-if="etat === 'refuse'"
      class="aide"
    >
      {{ t('licence.refuse') }}
    </p>
    <template v-else-if="vue">
      <p class="aide">
        {{ t('licence.definition', { jours: vue.fenetreJours, depuis: d(new Date(`${vue.depuis}T00:00:00Z`), 'jourUtc') }) }}
      </p>
      <div class="synthese">
        <dl class="chiffre">
          <dt>{{ t('licence.courant') }}</dt>
          <dd data-testid="licence-courant">
            {{ n(vue.courant) }}
          </dd>
        </dl>
        <div class="palier">
          <Pill
            :libelle="vue.palier.horsPaliers ? t('licence.palier_hors') : t('licence.palier', { rang: vue.palier.rang })"
            :couleur="vue.palier.horsPaliers ? 'attente' : 'conforme'"
          />
          <span class="aide">{{ libelleBornes(vue.palier) }}</span>
          <span class="aide">{{ t('licence.objets_examines', { n: n(vue.objetsExamines) }) }}</span>
        </div>
      </div>

      <ul
        v-if="vue.alertes.length > 0"
        class="alertes"
      >
        <li
          v-for="a in vue.alertes"
          :key="a.code"
        >
          <Pill
            :libelle="t(`licence.gravite.${a.gravite}`)"
            :couleur="couleurNiveauAlerte(a.gravite)"
          />
          <span>{{ libelleAlerte(a) }}</span>
        </li>
      </ul>
      <p
        v-else
        class="aide"
      >
        {{ t('licence.aucune_alerte') }}
      </p>

      <h3 class="sous-titre">
        {{ t('licence.paliers') }}
      </h3>
      <ol class="paliers">
        <li
          v-for="b in bornesPaliers(vue.paliers)"
          :key="b.rang"
          :class="{ actuel: b.rang === vue.palier.rang }"
          :aria-current="b.rang === vue.palier.rang ? 'true' : undefined"
        >
          <strong>{{ b.plafond === null ? t('licence.palier_hors') : t('licence.palier', { rang: b.rang }) }}</strong>
          <span>{{ libelleBornes(b) }}</span>
        </li>
      </ol>

      <h3 class="sous-titre">
        {{ t('licence.historique') }}
      </h3>
      <p class="aide">
        {{ t('licence.historique_aide') }}
      </p>
      <ul
        class="barres"
        :aria-label="t('licence.historique')"
      >
        <li
          v-for="p in vue.historique"
          :key="p.mois"
          :class="{ encours: p.encours }"
        >
          <span class="valeur">{{ n(p.nombre) }}</span>
          <span class="colonne"><span
            class="barre"
            :style="{ height: pct(hauteurBarre(p.nombre, maximum(vue))) }"
          /></span>
          <span class="mois">{{ libelleMoisBref(p.mois) }}</span>
        </li>
      </ul>
      <Tableau
        :colonnes="[
          { cle: 'mois', libelle: t('licence.col_mois'), tri: false },
          { cle: 'nombre', libelle: t('licence.col_nombre'), tri: false },
          { cle: 'palier', libelle: t('licence.col_palier'), tri: false },
        ]"
        :lignes="vue.historique.map((p) => ({ cle: p.mois, mois: p.encours ? `${libelleMois(p.mois)} (${t('licence.en_cours')})` : libelleMois(p.mois), nombre: n(p.nombre), palier: t('licence.palier', { rang: p.palier }) }))"
        cle-ligne="cle"
      />
    </template>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.synthese { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.75rem 2rem; margin-bottom: 0.75rem; }
.chiffre { margin: 0; }
.chiffre dt { font-size: 0.8125rem; color: var(--texte-secondaire); }
.chiffre dd { margin: 0.1rem 0 0; font-size: 2.25rem; font-weight: 600; line-height: 1.1; }
.palier { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; }
.palier .aide { margin: 0; }
.alertes { list-style: none; margin: 0 0 0.75rem; padding: 0; display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { .alertes { grid-template-columns: minmax(0, 1fr); } }
.alertes li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; }
.sous-titre { margin: 1rem 0 0.5rem; font-size: 0.9375rem; font-weight: 600; }
.paliers { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(9.5rem, 100%), 1fr)); gap: 0.5rem; }
.paliers li { display: grid; gap: 0.1rem; padding: 0.5rem 0.65rem; align-content: start; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); font-size: 0.875rem; }
@media (max-width: 56.25rem) { .paliers li { grid-template-columns: minmax(0, 1fr); } }
.paliers li span { color: var(--texte-secondaire); }
.paliers li.actuel { border-color: var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); }
.barres { list-style: none; margin: 0 0 1rem; padding: 0; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 0.25rem; align-items: end; }
.barres li { display: grid; grid-template-rows: auto 6rem auto; gap: 0.2rem; justify-items: center; min-width: 0; }
.valeur, .mois { font-size: 0.75rem; color: var(--texte-secondaire); max-width: 100%; overflow: hidden; text-overflow: clip; white-space: nowrap; }
@media (max-width: 600px) { .valeur, .mois { font-size: 0.625rem; } }
.colonne { display: flex; align-items: flex-end; width: 100%; height: 100%; }
.barre { display: block; width: 100%; background: var(--couleur-accent); border-radius: 3px 3px 0 0; opacity: 0.7; }
.encours .barre { opacity: 1; }
.encours .valeur, .encours .mois { color: var(--texte); font-weight: 600; }
</style>
