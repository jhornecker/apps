<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiSante } from '~/api/sante'
import Chiffre from '~/components/sante/Chiffre.vue'
import Duree from '~/components/sante/Duree.vue'
import { lireErreurApi } from '~/utils/actions'
import { couleurSante, FENETRES, part, type VueSanteApi } from '~/utils/sante'
import { couleurNiveauAlerte } from '~/utils/statuts'

/**
 * Santé de l'outil (L5-E02) : page réservée à l'administrateur (l'architecte). Tout chiffre vient du serveur
 * (`GET /observabilite/sante`) : cette page ne fait que présenter. Les mesures sont celles du processus, depuis son démarrage.
 */
const { t, n, d, te } = useI18n()
const api = useApiSante()
const etat = ref<'chargement' | 'erreur' | 'refuse' | 'pret'>('chargement')
const vue = ref<VueSanteApi | undefined>(undefined)
const fenetre = ref<number>(60)
let sequence = 0

const charger = async (): Promise<void> => {
  const moi = ++sequence
  etat.value = 'chargement'
  try {
    const lue = await api.lireSante({ fenetre: fenetre.value })
    if (moi !== sequence) return
    vue.value = lue
    etat.value = 'pret'
  } catch (e) {
    if (moi !== sequence) return
    const statut = lireErreurApi(e).statut
    etat.value = statut === 403 || statut === 401 ? 'refuse' : 'erreur'
  }
}
const heure = (iso: string): string => d(new Date(iso), 'heure')
const libelleModele = (m: string | null): string => m ?? t('sante.modele_inconnu')
const libelleAlerte = (a: { code: string; valeur?: number; seuil?: number }): string => t(`sante.alerte.${a.code}`, { valeur: n(a.valeur ?? 0), seuil: n(a.seuil ?? 0) })

onMounted(charger)
definirEcran({ titre: t('sante.titre') })
</script>

<template>
  <div class="sante">
    <Chargement v-if="etat === 'chargement' && !vue" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <Carte v-else-if="etat === 'refuse'">
      <EtatVide
        :titre="t('sante.refuse_titre')"
        :texte="t('sante.refuse_texte')"
      />
    </Carte>
    <template v-else-if="vue">
      <Carte :titre="t('sante.statut.titre')">
        <template #action>
          <label class="fenetre">
            <span>{{ t('sante.fenetre.libelle') }}</span>
            <select
              v-model.number="fenetre"
              @change="charger"
            >
              <option
                v-for="f in FENETRES"
                :key="f"
                :value="f"
              >{{ t(`sante.fenetre.f${String(f)}`) }}</option>
            </select>
          </label>
          <button
            type="button"
            class="bouton"
            :disabled="etat === 'chargement'"
            @click="charger"
          >
            {{ t('sante.actualiser') }}
          </button>
        </template>
        <p class="ligne-statut">
          <Pill
            :libelle="t(`sante.statut.${vue.statut}`)"
            :couleur="couleurSante(vue.statut)"
          />
          <span class="aide">{{ t('sante.depuis_demarrage', { quand: heure(vue.demarreLe) }) }}</span>
        </p>
        <p
          v-if="!vue.mesuresActives"
          class="aide"
        >
          {{ t('sante.mesures_inactives') }}
        </p>
        <ul
          v-if="vue.alertes.length > 0"
          class="alertes"
        >
          <li
            v-for="a in vue.alertes"
            :key="a.code"
          >
            <Pill
              :libelle="t(`sante.gravite.${a.gravite}`)"
              :couleur="couleurNiveauAlerte(a.gravite)"
            />
            <span>{{ libelleAlerte(a) }}</span>
          </li>
        </ul>
        <p
          v-else
          class="aide"
        >
          {{ t('sante.aucune_alerte') }}
        </p>
      </Carte>

      <Carte :titre="t('sante.api.titre')">
        <dl class="chiffres">
          <Chiffre
            :libelle="t('sante.api.requetes')"
            :valeur="n(vue.observations.requetes.total)"
          />
          <Chiffre
            :libelle="t('sante.api.erreurs_serveur')"
            :valeur="n(vue.observations.requetes.erreursServeur)"
            :indice="t('sante.api.part', { part: n(part(vue.observations.requetes.erreursServeur, vue.observations.requetes.total), 'decimal') })"
          />
          <Chiffre
            :libelle="t('sante.api.erreurs_client')"
            :valeur="n(vue.observations.requetes.erreursClient)"
          />
          <Chiffre :libelle="t('sante.duree.mediane')">
            <Duree :ms="vue.observations.requetes.duree.p50Ms" />
          </Chiffre>
          <Chiffre :libelle="t('sante.duree.p95')">
            <Duree :ms="vue.observations.requetes.duree.p95Ms" />
          </Chiffre>
          <Chiffre :libelle="t('sante.duree.max')">
            <Duree :ms="vue.observations.requetes.duree.maxMs" />
          </Chiffre>
        </dl>
        <h3 class="sous-titre">
          {{ t('sante.api.routes') }}
        </h3>
        <EtatVide
          v-if="vue.observations.requetes.routes.length === 0"
          :titre="t('sante.vide.titre')"
          :texte="t('sante.vide.texte')"
        />
        <Tableau
          v-else
          :colonnes="[
            { cle: 'route', libelle: t('sante.api.col_route') },
            { cle: 'n', libelle: t('sante.api.col_n') },
            { cle: 'erreursServeur', libelle: t('sante.api.col_5xx') },
            { cle: 'moyenneMs', libelle: t('sante.duree.moyenne') },
            { cle: 'p95Ms', libelle: t('sante.duree.p95') },
            { cle: 'maxMs', libelle: t('sante.duree.max') },
          ]"
          :lignes="vue.observations.requetes.routes.map((r) => ({ ...r, cle: `${r.methode} ${r.route}`, route: `${r.methode} ${r.route}` }))"
          cle-ligne="cle"
          :tri-initial="{ cle: 'p95Ms', sens: 'desc' }"
        >
          <template #cell-route="{ ligne }">
            <code>{{ ligne['route'] }}</code>
          </template>
          <template #cell-moyenneMs="{ ligne }">
            <Duree :ms="Number(ligne['moyenneMs'])" />
          </template>
          <template #cell-p95Ms="{ ligne }">
            <Duree :ms="Number(ligne['p95Ms'])" />
          </template>
          <template #cell-maxMs="{ ligne }">
            <Duree :ms="Number(ligne['maxMs'])" />
          </template>
        </Tableau>
      </Carte>

      <Carte :titre="t('sante.ia.titre')">
        <p
          v-if="!vue.assistantActif"
          class="aide"
        >
          <Pill
            :libelle="t('sante.ia.inactif')"
            couleur="brouillon"
          />
          {{ t('sante.ia.inactif_texte') }}
        </p>
        <dl class="chiffres">
          <Chiffre
            :libelle="t('sante.ia.appels')"
            :valeur="n(vue.observations.ia.appels)"
          />
          <Chiffre
            :libelle="t('sante.ia.echecs')"
            :valeur="n(vue.observations.ia.echecs)"
          />
          <Chiffre
            :libelle="t('sante.ia.jetons_entree')"
            :valeur="n(vue.observations.ia.jetonsEntree)"
          />
          <Chiffre
            :libelle="t('sante.ia.jetons_sortie')"
            :valeur="n(vue.observations.ia.jetonsSortie)"
          />
          <Chiffre :libelle="t('sante.duree.mediane')">
            <Duree :ms="vue.observations.ia.duree.p50Ms" />
          </Chiffre>
          <Chiffre :libelle="t('sante.duree.p95')">
            <Duree :ms="vue.observations.ia.duree.p95Ms" />
          </Chiffre>
        </dl>
        <Tableau
          v-if="vue.observations.ia.modeles.length > 0"
          :colonnes="[
            { cle: 'modele', libelle: t('sante.ia.col_modele') },
            { cle: 'appels', libelle: t('sante.ia.appels') },
            { cle: 'echecs', libelle: t('sante.ia.echecs') },
            { cle: 'jetonsEntree', libelle: t('sante.ia.jetons_entree') },
            { cle: 'jetonsSortie', libelle: t('sante.ia.jetons_sortie') },
            { cle: 'dureeMoyenneMs', libelle: t('sante.duree.moyenne') },
          ]"
          :lignes="vue.observations.ia.modeles.map((m) => ({ ...m, modele: libelleModele(m.modele) }))"
          cle-ligne="modele"
        >
          <template #cell-dureeMoyenneMs="{ ligne }">
            <Duree :ms="Number(ligne['dureeMoyenneMs'])" />
          </template>
        </Tableau>
        <EtatVide
          v-else
          :titre="t('sante.vide.titre')"
          :texte="t('sante.vide.texte')"
        />
      </Carte>

      <Carte :titre="t('sante.rendu.titre')">
        <EtatVide
          v-if="vue.observations.rendu.documents.length === 0"
          :titre="t('sante.vide.titre')"
          :texte="t('sante.vide.texte')"
        />
        <Tableau
          v-else
          :colonnes="[
            { cle: 'document', libelle: t('sante.rendu.col_document') },
            { cle: 'generations', libelle: t('sante.rendu.generations') },
            { cle: 'echecs', libelle: t('sante.ia.echecs') },
            { cle: 'dureeMoyenneMs', libelle: t('sante.duree.moyenne') },
            { cle: 'dureeMaxMs', libelle: t('sante.duree.max') },
          ]"
          :lignes="vue.observations.rendu.documents.map((x) => ({ ...x, document: t(`sante.rendu.document.${x.document}`) }))"
          cle-ligne="document"
        >
          <template #cell-dureeMoyenneMs="{ ligne }">
            <Duree :ms="Number(ligne['dureeMoyenneMs'])" />
          </template>
          <template #cell-dureeMaxMs="{ ligne }">
            <Duree :ms="Number(ligne['dureeMaxMs'])" />
          </template>
        </Tableau>
      </Carte>

      <Carte :titre="t('sante.index.titre')">
        <EtatVide
          v-if="vue.observations.index.derniere === null"
          :titre="t('sante.vide.titre')"
          :texte="t('sante.index.aucune')"
        />
        <dl
          v-else
          class="chiffres"
        >
          <Chiffre
            :libelle="t('sante.index.derniere')"
            :valeur="heure(vue.observations.index.derniere.instant)"
          />
          <Chiffre
            :libelle="t('sante.index.objets')"
            :valeur="n(vue.observations.index.derniere.objets)"
          />
          <Chiffre :libelle="t('sante.index.duree')">
            <Duree :ms="vue.observations.index.derniere.dureeMs" />
          </Chiffre>
          <Chiffre
            :libelle="t('sante.index.reconstructions')"
            :valeur="n(vue.observations.index.reconstructions)"
            :indice="t('sante.index.echecs', { n: n(vue.observations.index.echecs) })"
          />
        </dl>
      </Carte>

      <Carte :titre="t('sante.erreurs.titre')">
        <EtatVide
          v-if="vue.observations.erreurs.length === 0"
          :titre="t('sante.erreurs.aucune_titre')"
          :texte="t('sante.erreurs.aucune_texte')"
        />
        <Tableau
          v-else
          :colonnes="[
            { cle: 'source', libelle: t('sante.erreurs.col_source') },
            { cle: 'code', libelle: t('sante.erreurs.col_code') },
            { cle: 'n', libelle: t('sante.api.col_n') },
            { cle: 'dernierLe', libelle: t('sante.erreurs.col_dernier') },
          ]"
          :lignes="vue.observations.erreurs.map((e) => ({ ...e, cle: `${e.source}|${e.code}`, source: t(`sante.erreurs.source.${e.source}`), dernierLe: heure(e.dernierLe) }))"
          cle-ligne="cle"
        >
          <template #cell-code="{ ligne }">
            {{ te(`sante.erreurs.code.${String(ligne['code'])}`) ? t(`sante.erreurs.code.${String(ligne['code'])}`) : ligne['code'] }}
          </template>
        </Tableau>
      </Carte>
    </template>
  </div>
</template>

<style scoped>
.sante { display: grid; gap: 1.25rem; max-width: 64rem; min-width: 0; }
@media (max-width: 56.25rem) { .sante { grid-template-columns: minmax(0, 1fr); } }
.aide { margin: 0.5rem 0 0; color: var(--texte-secondaire); }
.ligne-statut { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin: 0; }
.ligne-statut .aide { margin: 0; }
.alertes { list-style: none; margin: 0.75rem 0 0; padding: 0; display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .alertes { grid-template-columns: minmax(0, 1fr); } }
.alertes li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.6rem; }
.chiffres { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(9rem, 100%), 1fr)); gap: 1rem 1.5rem; margin: 0 0 1rem; }
.sous-titre { margin: 1rem 0 0.5rem; font-size: 1rem; }
.fenetre { display: inline-flex; align-items: center; gap: 0.5rem; font-size: 0.875rem; color: var(--texte-secondaire); }
.fenetre select { font: inherit; padding: 0.3rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
code { font-size: 0.8125rem; white-space: nowrap; }
/* Les tableaux défilent dans leur carte plutôt que de déborder de la page (390 px). */
.sante :deep(.tableau) { overflow-x: auto; }
.sante :deep(.tableau table) { min-width: 34rem; }
</style>
