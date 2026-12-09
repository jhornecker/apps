<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ActionConfig } from '~/utils/actions'

/** Matrice des gaps (`GET /matrice-gaps`) : gaps en lignes groupés par enjeu, initiatives en colonnes, cellules réduit / contribue. */
type Niveau = 'reduit' | 'contribue'
type Matrice = {
  groupes: { enjeu: { id: string; titre: string } | null; gaps: { id: string; titre: string; statut: string; priorite: string; couverture: 'couvert' | 'partiel' | 'aucune'; cellules: Record<string, Niveau> }[] }[]
  initiatives: { id: string; titre: string; statut: string }[]
  alertes: { gapsSansInitiative: string[]; initiativesSansGap: string[]; gapsSurcharges: string[] }
}
const { t } = useI18n()
const api = useApi()
const { aRole } = useSession()
const matrice = ref<Matrice | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const action = ref<{ config: ActionConfig; idObjet: string } | undefined>(undefined)
const peutLier = computed(() => aRole('architecte'))

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    matrice.value = await api.lire<Matrice>('matrice-gaps')
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)

/** Clic sur une cellule : cellule vide → viser (choix du niveau) ; cellule remplie → retirer le lien. */
const cliquer = (initiative: string, gap: string, niveau: Niveau | undefined): void => {
  if (!peutLier.value) return
  action.value = niveau
    ? { idObjet: initiative, config: { cle: 'matrice_retirer', commande: 'lierInitiative', roles: ['architecte'], champs: [], constantes: { action: 'retirer', 'lien.type': 'vise', 'lien.cible': gap, 'lien.niveau': niveau } } }
    : { idObjet: initiative, config: { cle: 'matrice_ajouter', commande: 'lierInitiative', roles: ['architecte'], champs: [{ cle: 'lien.niveau', kind: 'choix', espace: 'lien_niveau', options: ['reduit', 'contribue'], requis: true }], constantes: { action: 'ajouter', 'lien.type': 'vise', 'lien.cible': gap } } }
}
const apresAction = (): void => {
  action.value = undefined
  void charger()
}
const alertes = computed(() => matrice.value?.alertes)
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !matrice"
    @reessayer="charger"
  />
  <div
    v-else
    class="matrice"
  >
    <div
      class="alertes"
      role="group"
      :aria-label="t('matrice.alertes')"
    >
      <Pill
        :libelle="t('matrice.sans_initiative', { n: alertes?.gapsSansInitiative.length ?? 0 }, alertes?.gapsSansInitiative.length ?? 0)"
        :couleur="(alertes?.gapsSansInitiative.length ?? 0) > 0 ? 'ecart' : 'conforme'"
      />
      <Pill
        :libelle="t('matrice.initiatives_sans_gap', { n: alertes?.initiativesSansGap.length ?? 0 }, alertes?.initiativesSansGap.length ?? 0)"
        :couleur="(alertes?.initiativesSansGap.length ?? 0) > 0 ? 'attente' : 'conforme'"
      />
      <Pill
        :libelle="t('matrice.surcharges', { n: alertes?.gapsSurcharges.length ?? 0 }, alertes?.gapsSurcharges.length ?? 0)"
        :couleur="(alertes?.gapsSurcharges.length ?? 0) > 0 ? 'attente' : 'conforme'"
      />
    </div>
    <ul
      class="legende"
      :aria-label="t('matrice.legende')"
    >
      <li><span class="case-legende n-reduit" />{{ t('matrice.legende_reduit') }}</li>
      <li><span class="case-legende n-contribue" />{{ t('matrice.legende_contribue') }}</li>
      <li><span class="case-legende n-vide" />{{ t('matrice.legende_vide') }}</li>
    </ul>
    <Carte>
      <EtatVide
        v-if="matrice.groupes.length === 0"
        :titre="t('matrice.vide_titre')"
        :texte="t('matrice.vide_texte')"
      />
      <div
        v-else
        class="defilement"
      >
        <table>
          <caption class="visuel-cache">
            {{ t('matrice.titre') }}
          </caption>
          <thead>
            <tr>
              <th scope="col">
                {{ t('matrice.gap') }}
              </th>
              <th scope="col">
                {{ t('matrice.couverture') }}
              </th>
              <th
                v-for="i in matrice.initiatives"
                :key="i.id"
                scope="col"
                class="colonne-initiative"
              >
                <IdLink
                  :id="i.id"
                  :titre="i.titre"
                />
              </th>
            </tr>
          </thead>
          <template
            v-for="g in matrice.groupes"
            :key="g.enjeu?.id ?? 'sans'"
          >
            <tbody>
              <tr class="groupe">
                <th
                  :colspan="matrice.initiatives.length + 2"
                  scope="colgroup"
                >
                  <span class="etiquette-groupe">
                    <template v-if="g.enjeu">
                      <IdLink :id="g.enjeu.id" /> {{ g.enjeu.titre }}
                    </template>
                    <template v-else>
                      {{ t('matrice.sans_enjeu') }}
                    </template>
                  </span>
                </th>
              </tr>
              <tr
                v-for="gap in g.gaps"
                :key="gap.id"
              >
                <th
                  scope="row"
                  class="colonne-gap"
                >
                  <IdLink :id="gap.id" /> {{ gap.titre }}
                </th>
                <td>
                  <Pill
                    :libelle="t(`matrice.couverture_${gap.couverture}`)"
                    :couleur="gap.couverture === 'couvert' ? 'conforme' : gap.couverture === 'partiel' ? 'attente' : 'ecart'"
                  />
                </td>
                <td
                  v-for="i in matrice.initiatives"
                  :key="i.id"
                  class="cellule"
                >
                  <button
                    type="button"
                    class="case"
                    :class="gap.cellules[i.id] ? `n-${gap.cellules[i.id]}` : 'n-vide'"
                    :disabled="!peutLier"
                    :aria-label="t('matrice.cellule', { gap: gap.id, initiative: i.id, niveau: gap.cellules[i.id] ? t(`code.lien_niveau.${gap.cellules[i.id]}`) : t('matrice.aucun_lien') })"
                    @click="cliquer(i.id, gap.id, gap.cellules[i.id])"
                  />
                </td>
              </tr>
            </tbody>
          </template>
        </table>
      </div>
    </Carte>
    <FormulaireCommande
      v-if="action"
      :action="action.config"
      :id-objet="action.idObjet"
      @fait="apresAction"
      @ferme="action = undefined"
    />
  </div>
</template>

<style scoped>
.matrice { display: grid; gap: 1.25rem; }
.alertes { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.defilement { overflow-x: auto; }
/* Cases détachées (espacement) comme la matrice des adhérences : chaque croisement se lit seul. */
table { border-collapse: separate; border-spacing: 3px; min-width: 100%; }
th, td { padding: 0.55rem 0.7rem; text-align: left; }
thead th { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--texte-secondaire); background: var(--tableau-entete); border-radius: var(--rayon-petit); }
/* Colonne d'initiative : ID + libellé lisible (pas de majuscules forcées sur un libellé). */
thead th.colonne-initiative { text-transform: none; letter-spacing: 0; color: var(--texte); vertical-align: bottom; min-width: 8rem; }
.groupe th { background: var(--tableau-entete); color: var(--texte); font-weight: 700; border-left: 4px solid var(--couleur-accent); border-radius: var(--rayon-petit); padding: 0.6rem 0.9rem; }
tbody th[scope='row'] { font-weight: 400; background: var(--tableau-zebre); box-shadow: 4px 0 0 var(--surface); border-radius: var(--rayon-petit); }
.cellule { text-align: center; background: var(--tableau-zebre); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); transition: background-color var(--duree-effet) ease; }
.cellule:hover { background: var(--tableau-survol); }
.case { width: 1.9rem; height: 1.9rem; border-radius: 50%; border: 1px solid var(--bordure-forte); background: var(--surface); cursor: pointer; padding: 0; transition: box-shadow var(--duree-effet) ease; }
.case:not(:disabled):hover { box-shadow: 0 0 0 3px color-mix(in srgb, var(--couleur-accent) 35%, transparent); }
.case::after { font-size: 1rem; line-height: 1; }
.case:disabled { cursor: default; }
.n-reduit { background: var(--statut-conforme); border-color: var(--statut-conforme); }
.n-reduit::after { content: '●'; color: var(--couleur-sur-statut); }
/* Contribue : demi-disque dessiné (pas de glyphe, dont le rendu varie d'une police à l'autre). */
.n-contribue { background: linear-gradient(90deg, var(--statut-attente) 50%, var(--surface) 50%); border-color: var(--statut-attente); }
.legende { display: flex; flex-wrap: wrap; gap: 0.4rem 1.25rem; list-style: none; margin: 0; padding: 0; font-size: 0.85rem; color: var(--texte-secondaire); }
.legende li { display: flex; align-items: center; gap: 0.45rem; }
.case-legende { display: inline-block; width: 1.1rem; height: 1.1rem; border-radius: 50%; border: 1px solid var(--bordure-forte); background: var(--surface); }
/* Étiquette d'enjeu et colonne du gap restent visibles quand on fait défiler les initiatives (écran étroit). */
.etiquette-groupe { position: sticky; left: 0.9rem; display: inline-block; max-width: min(42rem, calc(100vw - 8rem)); }
tbody th.colonne-gap { position: sticky; left: 0; z-index: 1; min-width: 9rem; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
