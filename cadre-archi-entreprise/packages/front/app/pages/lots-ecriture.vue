<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { LigneLotEcritureApi as Ligne, LotEcritureApi as Lot, ResultatLotEcritureApi as Resultat } from '~/api/import.types'
import { useApiImport } from '~/api/import'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import type { CouleurStatut } from '~/utils/statuts'

/**
 * Lots d'écriture du MCP (UX-E14, V1) : « Mes lots » et le lot à valider. Tout vient du serveur (`/lots-ecriture`) ; la page présente et appelle
 * `validerLot` puis `appliquerLot` (la validation faite ici est toujours « page_cadre »), ou `refuserLot`. Aucune règle ici.
 */

const { t, d } = useI18n()
const api = useApiImport()
const lots = ref<Lot[]>([])
const ouvert = ref<Lot | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const message = ref('')
const occupe = ref(false)

const COULEURS: Record<string, CouleurStatut> = { simule: 'attente', en_attente_validation: 'attente', valide: 'attente', en_cours: 'attente', applique: 'conforme', applique_partiel: 'conforme', refuse: 'ecart', interrompu: 'ecart' }
const couleur = (s: string): CouleurStatut => COULEURS[s] ?? 'brouillon'
const aValider = (l: Lot): boolean => l.statut === 'simule' || l.statut === 'en_attente_validation'
const ligneValeur = (v: { champ: string; avant: string | null; apres: string | null }): string => `${v.champ} : ${v.avant ?? '—'} → ${v.apres ?? '—'}`
const quand = (iso: string): string => d(new Date(iso), 'heure')
const prets = computed(() => ouvert.value?.simulation.filter((l) => l.statut === 'ok').length ?? 0)
const compte = (effet: Ligne['effet']): number => ouvert.value?.simulation.filter((l) => l.effet === effet && l.statut === 'ok').length ?? 0
const refusees = computed(() => ouvert.value?.simulation.filter((l) => l.statut === 'refuse').length ?? 0)
const resultatDe = (rang: number): Resultat | undefined => ouvert.value?.resultats.find((r) => r.rang === rang)

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    lots.value = await api.lireLotsEcriture()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
const agir = (commande: 'validerLot' | 'refuserLot' | 'appliquerLot', lot: Lot): Promise<Lot> =>
  commande === 'validerLot' ? api.validerLot({ id: lot.id, vu: { modifieLe: lot.modifieLe, operations: lot.operations.length } })
    : commande === 'refuserLot' ? api.refuserLot({ id: lot.id }) : api.appliquerLot({ id: lot.id })
const appliquer = async (): Promise<void> => {
  const lot = ouvert.value
  if (lot === undefined) return
  occupe.value = true
  message.value = ''
  try {
    const valide = await agir('validerLot', lot)
    const fini = await agir('appliquerLot', valide)
    ouvert.value = fini
    const ecrits = fini.resultats.filter((r) => r.statut === 'applique').length
    message.value = t('lots_ecriture.applique_info', { n: ecrits, c: fini.resultats.length - ecrits })
    await charger()
  } catch (e) {
    message.value = t('lots_ecriture.erreur_action', { code: lireErreurApi(e).code ?? '' })
  } finally {
    occupe.value = false
  }
}
const refuser = async (): Promise<void> => {
  const lot = ouvert.value
  if (lot === undefined) return
  occupe.value = true
  try {
    ouvert.value = await agir('refuserLot', lot)
    await charger()
  } catch (e) {
    message.value = t('lots_ecriture.erreur_action', { code: lireErreurApi(e).code ?? '' })
  } finally {
    occupe.value = false
  }
}
const ouvrir = async (lot: Lot): Promise<void> => {
  message.value = ''
  // Relecture : l'humain valide ce que le serveur détient maintenant, pas la ligne de la liste.
  try { ouvert.value = await api.lireLotEcriture({ id: lot.id }) } catch { ouvert.value = lot }
}

onMounted(async () => {
  await charger()
  const demande = new URLSearchParams(window.location.search).get('lot')
  const trouve = lots.value.find((l) => l.id === demande)
  if (trouve !== undefined) await ouvrir(trouve)
})
definirEcran({ titre: t('lots_ecriture.titre') })
</script>

<template>
  <div class="lots-ecriture">
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <template v-else-if="ouvert">
      <button
        type="button"
        class="bouton"
        data-testid="lots-retour"
        @click="ouvert = undefined"
      >
        {{ t('lots_ecriture.retour') }}
      </button>
      <Carte :titre="t('lots_ecriture.titre_lot', { id: ouvert.id })">
        <p>
          <Pill
            :libelle="t(`lots_ecriture.statut.${ouvert.statut}`)"
            :couleur="couleur(ouvert.statut)"
          />
          {{ aValider(ouvert) ? t('lots_ecriture.resume', { quand: quand(ouvert.creeLe) }) : t('lots_ecriture.resume_fini', { quand: quand(ouvert.creeLe) }) }}
        </p>
        <p data-testid="lot-compte">
          {{ compte('creation') }} {{ t('lots_ecriture.compte.creees') }} · {{ compte('modification') }} {{ t('lots_ecriture.compte.modifiees') }} · {{ refusees }} {{ t('lots_ecriture.compte.refusees') }}
        </p>
      </Carte>
      <Carte :titre="t('lots_ecriture.detail')">
        <ZoneDefilante :libelle="t('lots_ecriture.detail')">
          <table
            v-cartes
            class="tableau"
          >
            <thead>
              <tr>
                <th>{{ t('lots_ecriture.detail_colonnes.operation') }}</th>
                <th>{{ t('lots_ecriture.detail_colonnes.type') }}</th>
                <th>{{ t('lots_ecriture.detail_colonnes.cible') }}</th>
                <th>{{ t('lots_ecriture.detail_colonnes.champs') }}</th>
                <th>{{ t('lots_ecriture.detail_colonnes.etat') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="l in ouvert.simulation"
                :key="l.rang"
                :data-testid="`ligne-${String(l.rang)}`"
              >
                <td>{{ t(`lots_ecriture.effet.${l.effet}`) }}</td>
                <td>{{ l.type ?? '' }}</td>
                <td>{{ resultatDe(l.rang)?.id ?? l.cible ?? '' }}</td>
                <td>
                  <ul class="valeurs">
                    <li
                      v-for="v in l.valeurs"
                      :key="v.champ"
                    >
                      {{ ligneValeur(v) }}
                    </li>
                  </ul>
                </td>
                <td>
                  <Pill
                    :libelle="l.statut === 'ok' ? t('lots_ecriture.ligne_ok') : `${t('lots_ecriture.ligne_refuse')} · ${l.code ?? ''}${l.detail === null ? '' : ` (${l.detail})`}`"
                    :couleur="l.statut === 'ok' ? 'conforme' : 'ecart'"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </ZoneDefilante>
        <p class="aide">
          {{ t('lots_ecriture.texte_source') }}
        </p>
        <p
          role="status"
          data-testid="lot-message"
        >
          {{ message }}
        </p>
        <div
          v-if="aValider(ouvert)"
          class="actions"
        >
          <button
            type="button"
            class="bouton"
            :disabled="occupe"
            data-testid="lot-refuser"
            @click="refuser"
          >
            {{ t('lots_ecriture.refuser') }}
          </button>
          <button
            type="button"
            class="bouton bouton-principal"
            :disabled="occupe || prets === 0"
            data-testid="lot-appliquer"
            @click="appliquer"
          >
            {{ t('lots_ecriture.appliquer', { n: prets }) }}
          </button>
        </div>
      </Carte>
    </template>
    <Carte v-else>
      <p class="aide">
        {{ t('lots_ecriture.intro') }}
      </p>
      <EtatVide
        v-if="lots.length === 0"
        :titre="t('lots_ecriture.vide_titre')"
        :texte="t('lots_ecriture.vide_texte')"
      />
      <ZoneDefilante
        v-else
        :libelle="t('lots_ecriture.titre')"
      >
        <table
          v-cartes
          class="tableau"
        >
          <thead>
            <tr>
              <th>{{ t('lots_ecriture.colonnes.lot') }}</th>
              <th>{{ t('lots_ecriture.colonnes.canal') }}</th>
              <th>{{ t('lots_ecriture.colonnes.prepare') }}</th>
              <th>{{ t('lots_ecriture.colonnes.lignes') }}</th>
              <th>{{ t('lots_ecriture.colonnes.etat') }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="l in lots"
              :key="l.id"
              :data-testid="`lot-${l.id}`"
            >
              <td>{{ l.id }}</td>
              <td>{{ t(`lots_ecriture.canal.${l.canal}`) }}</td>
              <td>{{ quand(l.creeLe) }}</td>
              <td>{{ l.simulation.length }}</td>
              <td>
                <Pill
                  :libelle="t(`lots_ecriture.statut.${l.statut}`)"
                  :couleur="couleur(l.statut)"
                />
              </td>
              <td>
                <button
                  type="button"
                  class="bouton"
                  :aria-label="`${t('lots_ecriture.ouvrir')} ${l.id}`"
                  @click="ouvrir(l)"
                >
                  {{ t('lots_ecriture.ouvrir') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </ZoneDefilante>
    </Carte>
  </div>
</template>

<style scoped>
.lots-ecriture { display: flex; flex-direction: column; gap: 1rem; }
.valeurs { margin: 0; padding: 0; list-style: none; }
.actions { display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1rem; }
.tableau { width: 100%; border-collapse: collapse; }
.tableau th, .tableau td { text-align: left; padding: 0.5rem; border-bottom: 1px solid var(--bordure); }
</style>
