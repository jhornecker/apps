<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TAILLES, type GabaritApi, type ParametresCapaciteApi } from '~/utils/capacite'

/**
 * Paramétrage de la capacité (L5-E01-F01) : paramètres de dimensionnement, enveloppe de squads et gabarits du portefeuille du scénario
 * ouvert. Lecture seule : le fichier `parametrage/portefeuilles.yaml` fait foi et se recharge à chaud ; les chiffres (effectifs, CAF
 * par trimestre) sont calculés par le serveur.
 */
const props = defineProps<{ donnees: ParametresCapaciteApi; portefeuille: string; libelle: string }>()
const { t, n } = useI18n()

const courant = computed(() => props.donnees.portefeuilles.find((p) => p.code === props.portefeuille))
const p = computed(() => props.donnees.parametres)
const composition = (g: GabaritApi): string =>
  Object.entries(g.nominal).map(([profil, effectif]) => `${String(effectif)} ${t(`capacite.param.profil_${profil}`) === `capacite.param.profil_${profil}` ? profil : t(`capacite.param.profil_${profil}`)}`).join(', ')
const LIBELLE_PARAM: Readonly<Record<string, string>> = {
  devNominal: 'dev_nominal', devMax: 'dev_max', engagementMinMois: 'engagement_min', seuilOccupationNouvelleSquad: 'seuil', joursProductifsTrimestre: 'jours_productifs',
  focalisation: 'focalisation', toleranceRetardTrimestres: 'tolerance', taillesJh: 'tailles_titre',
}
const surcharges = (g: GabaritApi): string => {
  const s = Object.keys(g.parametresEffectifs).filter((k) => JSON.stringify((g.parametresEffectifs as Record<string, unknown>)[k]) !== JSON.stringify((p.value as Record<string, unknown>)[k]))
  return s.length === 0 ? t('capacite.param.aucune_surcharge') : s.map((k) => t(`capacite.param.${LIBELLE_PARAM[k] ?? 'surcharges'}`)).join(', ')
}
</script>

<template>
  <div class="param">
    <p
      v-if="donnees.erreur !== null"
      class="alerte"
      role="alert"
    >
      {{ t('capacite.param.fichier_invalide', { erreur: donnees.erreur }) }}
    </p>
    <Carte :titre="t('capacite.param.parametres_titre')">
      <p class="aide">
        {{ t('capacite.param.parametres_aide') }}
      </p>
      <dl class="liste">
        <div><dt>{{ t('capacite.param.dev_nominal') }}</dt><dd>{{ n(p.devNominal) }}</dd></div>
        <div><dt>{{ t('capacite.param.dev_max') }}</dt><dd>{{ n(p.devMax) }}</dd></div>
        <div><dt>{{ t('capacite.param.engagement_min') }}</dt><dd>{{ n(p.engagementMinMois) }}</dd></div>
        <div><dt>{{ t('capacite.param.seuil') }}</dt><dd>{{ n(p.seuilOccupationNouvelleSquad, 'pourcentage') }}</dd></div>
        <div><dt>{{ t('capacite.param.jours_productifs') }}</dt><dd>{{ n(p.joursProductifsTrimestre) }}</dd></div>
        <div><dt>{{ t('capacite.param.focalisation') }}</dt><dd>{{ n(p.focalisation, 'pourcentage') }}</dd></div>
        <div><dt>{{ t('capacite.param.tolerance') }}</dt><dd>{{ n(p.toleranceRetardTrimestres) }}</dd></div>
      </dl>
      <h3 class="sous-titre">
        {{ t('capacite.param.tailles_titre') }}
      </h3>
      <dl class="liste tailles">
        <div
          v-for="taille in TAILLES"
          :key="taille"
        >
          <dt>{{ t(`code.taille.${taille}`) }}</dt>
          <dd>{{ n(p.taillesJh[taille]) }}</dd>
        </div>
      </dl>
    </Carte>
    <Carte :titre="t('capacite.param.gabarits_titre', { portefeuille: libelle })">
      <p class="aide">
        <span v-if="courant?.enveloppeSquads !== null && courant?.enveloppeSquads !== undefined">{{ t('capacite.param.enveloppe', { nombre: courant.enveloppeSquads }) }}</span>
        <span v-else>{{ t('capacite.param.enveloppe_inconnue') }}</span>
        <span v-if="courant?.accompagnementPct !== null && courant?.accompagnementPct !== undefined"> · {{ t('capacite.param.accompagnement', { pct: courant.accompagnementPct }) }}</span>
      </p>
      <EtatVide
        v-if="(courant?.gabarits.length ?? 0) === 0"
        :titre="t('capacite.param.aucun_gabarit_titre')"
        :texte="t('capacite.param.aucun_gabarit')"
      />
      <div
        v-else
        class="defilement"
      >
        <table class="tableau">
          <thead>
            <tr>
              <th scope="col">
                {{ t('capacite.param.gabarit') }}
              </th>
              <th scope="col">
                {{ t('capacite.param.composition') }}
              </th>
              <th scope="col">
                {{ t('capacite.param.effectif') }}
              </th>
              <th scope="col">
                {{ t('capacite.param.caf') }}
              </th>
              <th scope="col">
                {{ t('capacite.param.cout_annuel') }}
              </th>
              <th scope="col">
                {{ t('capacite.param.cout_extension') }}
              </th>
              <th scope="col">
                {{ t('capacite.param.surcharges') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="g in courant?.gabarits ?? []"
              :key="g.code"
            >
              <th scope="row">
                {{ g.libelle ?? g.code }}
              </th>
              <td>{{ composition(g) }}</td>
              <td>{{ n(g.effectifNominal) }} / {{ n(g.effectifEtendu) }}</td>
              <td>{{ n(g.cafNominalJh) }} / {{ n(g.cafEtendueJh) }}</td>
              <td>{{ n(g.coutAnnuel) }}</td>
              <td>{{ n(g.coutExtensionPersonneAn) }}</td>
              <td>{{ surcharges(g) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Carte>
  </div>
</template>

<style scoped>
.param { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.alerte { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); background: var(--surface-douce); border: 1px solid var(--statut-attente); }
.liste { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 0.6rem 1.5rem; margin: 0; }
.liste div { display: flex; justify-content: space-between; gap: 1rem; border-bottom: 1px solid var(--bordure); padding-bottom: 0.3rem; }
.liste dt { color: var(--texte-secondaire); }
.liste dd { margin: 0; font-weight: 600; }
.tailles { grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); }
.sous-titre { margin: 1rem 0 0.5rem; font-size: 0.95rem; }
.defilement { overflow-x: auto; }
.tableau { width: 100%; border-collapse: collapse; }
.tableau th, .tableau td { text-align: left; padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--bordure); }
.tableau thead th { font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
