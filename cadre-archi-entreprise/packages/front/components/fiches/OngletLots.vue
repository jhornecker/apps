<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'
import Pill from '~/components/socle/Pill.vue'
import FormulaireLot from './FormulaireLot.vue'
import FriseLots from './FriseLots.vue'
import SectionDependances from '~/components/dependances/SectionDependances.vue'
import { lireErreurApi } from '~/utils/actions'
import { couleurAlerte, couleurEtat, couleurStatutLot, dependances, estCibleLot, pourcentage, touches, type LotInitApi, type LotsInitiativeApi } from '~/utils/lots'

/**
 * Onglet « Lots » de la fiche d'une initiative : consolidation calculée par le serveur (période, avancement, état d'exécution, pire
 * alerte), mini-frise et tableau des lots (titre, statut, dépendances, période). L'étape de l'initiative et l'état d'exécution sont
 * affichés séparément. Aucune notion de charge : l'extension Capacité n'est pas active. Le serveur annonce ce qui est modifiable.
 */
const props = defineProps<{ id: string }>()
const { t, te } = useI18n()
const api = useApi()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<LotsInitiativeApi | undefined>(undefined)
const formulaire = ref<{ lot?: LotInitApi } | undefined>(undefined)
const erreur = ref('')
const occupe = ref(false)

const charger = async (): Promise<void> => {
  try {
    donnees.value = await api.lire<LotsInitiativeApi>(`objets/${encodeURIComponent(props.id)}/lots`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => { etat.value = 'chargement'; formulaire.value = undefined; void charger() })

const conso = computed(() => donnees.value?.consolidation)
const periodeTexte = (p: { debut: string; fin: string } | null): string => (p === null ? '' : t('lots.periode_valeur', { debut: p.debut, fin: p.fin }))

const ecrire = async (commande: string, corps: Record<string, unknown>): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    await api.ecrire(`commandes/${commande}`, 'POST', corps)
    await charger()
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    occupe.value = false
  }
}
const changerStatut = (lot: LotInitApi, vers: string): Promise<void> => ecrire('changerStatutLot', { lot: lot.id, vers })
const supprimer = async (lot: LotInitApi): Promise<void> => {
  if (globalThis.window !== undefined && !globalThis.window.confirm(t('lots.action.confirmer_suppression', { id: lot.id }))) return
  await ecrire('supprimerLot', { lot: lot.id })
}
const fait = async (): Promise<void> => {
  formulaire.value = undefined
  await charger()
}
const options = (lot: LotInitApi) => lot.statutsAtteignables.map((s) => ({ valeur: s, libelle: t(`lots.statut.${s}`), couleur: couleurStatutLot(s) }))
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !donnees || !conso"
    @reessayer="charger"
  />
  <div
    v-else
    class="lots"
  >
    <Carte :titre="t('lots.consolidation.titre')">
      <dl class="conso">
        <dt>{{ t('lots.consolidation.etape') }}</dt>
        <dd>
          <Pill
            type="initiative"
            :code="donnees.etape"
          />
        </dd>
        <dt>{{ t('lots.consolidation.etat') }}</dt>
        <dd>
          <Pill
            :couleur="couleurEtat(conso.etat)"
            :libelle="t(`lots.etat.${conso.etat}`)"
          />
        </dd>
        <dt>{{ t('lots.consolidation.avancement') }}</dt>
        <dd>
          <template v-if="conso.avancement.total > 0">
            {{ t('lots.avancement', { livres: conso.avancement.livres, total: conso.avancement.total }) }}
            <progress
              :value="conso.avancement.livres"
              :max="conso.avancement.total"
              :aria-label="t('lots.consolidation.avancement')"
            >
              {{ pourcentage(conso.avancement) }} %
            </progress>
          </template>
          <template v-else>
            {{ t('lots.avancement_vide') }}
          </template>
        </dd>
        <dt>{{ t('lots.consolidation.periode') }}</dt>
        <dd>{{ conso.periode ? periodeTexte(conso.periode) : t('lots.consolidation.periode_vide') }}</dd>
        <dt>{{ t('lots.consolidation.alerte') }}</dt>
        <dd>
          <Pill
            v-if="conso.alerte"
            :couleur="couleurAlerte(conso.alerte)"
            :libelle="t(`lots.alerte.${conso.alerte}`)"
          />
          <template v-else>
            {{ t('lots.consolidation.alerte_aucune') }}
          </template>
        </dd>
      </dl>
      <p
        v-if="conso.implicite"
        class="note"
      >
        {{ t('lots.implicite_note') }}
      </p>
    </Carte>

    <Carte :titre="t('lots.frise.titre')">
      <FriseLots :lots="donnees.lots" />
    </Carte>

    <Carte :titre="t('lots.titre')">
      <template #action>
        <BoutonPlus
          v-if="donnees.modifiable"
          :libelle="t('lots.action.ajouter')"
          @click="formulaire = {}"
        />
      </template>
      <FormulaireLot
        v-if="formulaire"
        :initiative="id"
        :lot="formulaire.lot"
        @fait="fait"
        @annule="formulaire = undefined"
      />
      <p
        v-if="erreur"
        class="erreur"
        role="alert"
      >
        {{ erreur }}
      </p>
      <p
        v-if="donnees.lots.length === 0"
        class="vide"
      >
        {{ t('lots.vide') }}
      </p>
      <div
        v-else
        class="defile"
      >
        <table>
          <thead>
            <tr>
              <th scope="col">
                {{ t('lots.colonne.id') }}
              </th>
              <th scope="col">
                {{ t('lots.colonne.titre') }}
              </th>
              <th scope="col">
                {{ t('lots.colonne.statut') }}
              </th>
              <th scope="col">
                {{ t('lots.colonne.livrables') }}
              </th>
              <th scope="col">
                {{ t('lots.colonne.duree') }}
              </th>
              <th scope="col">
                {{ t('lots.colonne.dependances') }}
              </th>
              <th scope="col">
                {{ t('lots.colonne.periode') }}
              </th>
              <th
                v-if="donnees.modifiable"
                scope="col"
              >
                {{ t('lots.colonne.actions') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="l in donnees.lots"
              :key="l.id"
            >
              <th scope="row">
                <code>{{ l.id }}</code>
              </th>
              <td>{{ l.titre }}</td>
              <td>
                <PastilleEditable
                  :couleur="couleurStatutLot(l.statut)"
                  :libelle="t(`lots.statut.${l.statut}`)"
                  :options="donnees.modifiable ? options(l) : []"
                  :etiquette="`${t('lots.action.changer_statut')} : ${t(`lots.statut.${l.statut}`)}`"
                  :menu="t('lots.action.menu')"
                  :occupe="occupe"
                  @choisi="changerStatut(l, $event)"
                />
                <Pill
                  v-for="a in l.alertes"
                  :key="a"
                  couleur="attente"
                  :libelle="t(`lots.alerte.${a}`)"
                />
              </td>
              <td>{{ l.livrables ?? '' }}</td>
              <td>{{ l.dureeTrimestres === null ? '' : t('lots.duree_valeur', { n: l.dureeTrimestres }) }}</td>
              <td>
                <ul class="liens">
                  <li
                    v-for="d in dependances(l)"
                    :key="d.cible"
                  >
                    <code v-if="estCibleLot(d.cible)">{{ d.cible }}</code>
                    <IdLink
                      v-else
                      :id="d.cible"
                    />
                    <span class="meta">{{ te(`lots.criticite.${d.criticite}`) ? t(`lots.criticite.${d.criticite}`) : d.criticite }}</span>
                  </li>
                  <li
                    v-for="a in touches(l)"
                    :key="a.cible"
                  >
                    <IdLink :id="a.cible" />
                    <span class="meta">{{ te(`lots.nature.${a.nature}`) ? t(`lots.nature.${a.nature}`) : a.nature }}</span>
                  </li>
                </ul>
              </td>
              <td>{{ periodeTexte(l.periode) }}</td>
              <td v-if="donnees.modifiable">
                <button
                  type="button"
                  @click="formulaire = { lot: l }"
                >
                  {{ t('lots.action.modifier') }}
                </button>
                <button
                  v-if="l.supprimable"
                  type="button"
                  :disabled="occupe"
                  @click="supprimer(l)"
                >
                  {{ t('lots.action.supprimer') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Carte>

    <SectionDependances :id="id" />
  </div>
</template>

<style scoped>
.lots { display: grid; gap: 1.25rem; }
.conso { display: grid; grid-template-columns: minmax(10rem, 14rem) 1fr; gap: 0.5rem 1.5rem; margin: 0; }
dt { color: var(--texte-secondaire); }
dd { margin: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
progress { width: 8rem; accent-color: var(--couleur-accent); }
.note, .vide { margin: 0.75rem 0 0; color: var(--texte-secondaire); }
.erreur { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.defile { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--bordure); vertical-align: top; }
thead th { color: var(--texte-secondaire); font-weight: 600; }
tbody th { font-weight: 400; }
.liens { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.25rem; }
.meta { margin-left: 0.4rem; color: var(--texte-secondaire); font-size: 0.8125rem; }
button { font: inherit; padding: 0.2rem 0.6rem; margin-right: 0.3rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
</style>
