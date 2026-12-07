<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import DialogueRattachement from '~/components/technologies/DialogueRattachement.vue'
import type { Colonne } from '~/components/socle/Tableau.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import type { Geste } from '~/utils/notation'
import { corpsRattacher, ligneApres, type BlocRattachementApi, type ChoixProduit, type LigneRattachementApi } from '~/utils/technologies'

/**
 * Carte « Rattachement à endoflife.date » (UX-E10-F15, maquette b et c) : technologies non rattachées et suivies à la main, rattachement en un clic
 * (la proposition, même « non vérifiée »), « Choisir… », « Pas suivi » et « Annuler ». Les lignes rattachées pendant la session restent affichées
 * (gardées par le navigateur, avec leur nouvel état) pour pouvoir être annulées ; le serveur rend le reste.
 */
const props = defineProps<{ bloc: BlocRattachementApi; rattacher: Geste }>()
const emit = defineEmits<{ change: []; ouvrir: [technologie: string] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const racine = ref<HTMLElement | null>(null)
const message = ref('')
const choisie = ref<LigneRattachementApi | null>(null)
/** Lignes faites pendant la session : la ligne après le geste et la ligne qui la précédait (pour garder sa place). */
const session = ref<{ ligne: LigneRattachementApi; apres: string | null }[]>([])
const neutre = computed(() => props.bloc.liste.etat === 'libre')
const lignes = computed<LigneRattachementApi[]>(() => {
  const faites = new Map(session.value.map((s) => [s.ligne.technologie, s]))
  const sortie = props.bloc.lignes.map((l) => faites.get(l.technologie)?.ligne ?? l)
  for (const s of session.value) {
    if (sortie.some((l) => l.technologie === s.ligne.technologie)) continue
    const i = s.apres === null ? -1 : sortie.findIndex((l) => l.technologie === s.apres)
    sortie.splice(i + 1, 0, s.ligne)
  }
  return sortie
})
const dansSession = (l: LigneRattachementApi): boolean => session.value.some((s) => s.ligne.technologie === l.technologie)
const colonnes = computed<Colonne[]>(() => (['technologie', 'etat', 'proposition', 'fin', 'actions'] as const).map((cle) => ({
  cle, libelle: t(`technologie.ecran.rattachement.col.${cle}`), tri: false, filtre: false, entete: cle === 'technologie',
})))
const tableau = computed(() => lignes.value.map((l) => ({ ...l, cle: l.technologie })))
const de = (l: Record<string, unknown>): LigneRattachementApi => l as unknown as LigneRattachementApi
const fin = (l: LigneRattachementApi): string => {
  if (l.fin.enAttente) return t('technologie.ecran.rattachement.fin.attente')
  if (l.fin.atteinte) return t('technologie.ecran.catalogue.fin_atteinte')
  if (l.fin.le !== null) return date(l.fin.le, 'mois')
  return l.etat === 'manuel' ? t('technologie.ecran.rattachement.fin.a_saisir') : t('technologie.ecran.catalogue.sans_date')
}
const couleur = (l: LigneRattachementApi) => (l.etat === 'rattachee' ? 'conforme' : l.etat === 'non_rattachee' && !neutre.value ? 'attente' : 'brouillon')

/** Une commande `rattacherTechnologie` ; la ligne faite est gardée, puis l'écran se relit. */
const appliquer = async (l: LigneRattachementApi, c: ChoixProduit | null): Promise<void> => {
  message.value = ''
  if (!await executer(() => api.ecrire('commandes/rattacherTechnologie', 'POST', corpsRattacher(l.technologie, c)))) return
  enregistrer(l, c)
  emit('change')
}
const enregistrer = (l: LigneRattachementApi, c: ChoixProduit | null, annule = false): void => {
  const i = lignes.value.findIndex((x) => x.technologie === l.technologie)
  session.value = session.value.filter((s) => s.ligne.technologie !== l.technologie)
  if (!annule) session.value.push({ ligne: ligneApres(l, c), apres: lignes.value[i - 1]?.technologie ?? null })
  const produit = c?.produit ?? null
  if (produit !== null) message.value = t('technologie.ecran.rattachement.fait_produit', { titre: l.titre, produit })
  else message.value = t(c?.manuel === true ? 'technologie.ecran.rattachement.fait_manuel' : 'technologie.ecran.rattachement.fait_annule', { titre: l.titre })
}
const annuler = async (l: LigneRattachementApi): Promise<void> => {
  if (!await executer(() => api.ecrire('commandes/rattacherTechnologie', 'POST', corpsRattacher(l.technologie, null)))) return
  enregistrer(l, null, true)
  emit('change')
}
const dialogue = (l: LigneRattachementApi): void => {
  choisie.value = l
}
const rattachee = (c: ChoixProduit): void => {
  const l = choisie.value
  choisie.value = null
  if (l) enregistrer(l, c)
  emit('change')
}
defineExpose({ focaliser: (): void => racine.value?.focus() })
</script>

<template>
  <div
    id="rattachement"
    ref="racine"
    class="bloc"
    tabindex="-1"
  >
    <Carte :titre="t('technologie.ecran.rattachement.titre')">
      <template #action>
        <Pill
          :couleur="neutre ? 'brouillon' : 'attente'"
          :libelle="t('technologie.ecran.rattachement.non_rattachees', { n: bloc.compteurs.nonRattachees }, bloc.compteurs.nonRattachees)"
        />
      </template>
      <p
        v-if="neutre"
        class="bandeau"
      >
        {{ t(`technologie.ecran.produits.libre.${bloc.liste.raison ?? 'indisponible'}`) }}
      </p>
      <p
        v-else-if="bloc.liste.ancienne"
        class="bandeau"
      >
        {{ t('technologie.ecran.produits.ancienne') }}
      </p>
      <MessageErreur :message="erreur" />
      <p
        v-if="message"
        class="message"
        role="status"
      >
        {{ message }}
      </p>
      <EtatVide
        v-if="lignes.length === 0"
        :titre="t('technologie.ecran.rattachement.vide')"
      />
      <div
        v-else
        class="defile"
      >
        <Tableau
          :colonnes="colonnes"
          :lignes="tableau"
          cle-ligne="cle"
          dense
        >
          <template #cell-technologie="{ ligne }">
            <button
              type="button"
              class="lien"
              @click="emit('ouvrir', de(ligne).technologie)"
            >
              {{ de(ligne).titre }}
            </button>
            <span class="discret"> {{ de(ligne).technologie }}</span>
          </template>
          <template #cell-etat="{ ligne }">
            <Pill
              :couleur="couleur(de(ligne))"
              :libelle="t(`technologie.ecran.rattachement.etat.${de(ligne).etat}`, { produit: de(ligne).produitEndoflife ?? '' })"
            />
          </template>
          <template #cell-proposition="{ ligne }">
            <span
              v-if="de(ligne).proposition"
              class="mono"
            >{{ de(ligne).proposition?.produit }}</span>
            <span
              v-else-if="de(ligne).etat === 'non_rattachee'"
              class="discret"
            >{{ t('technologie.ecran.rattachement.aucune_proposition') }}</span>
          </template>
          <template #cell-fin="{ ligne }">
            <span class="discret">{{ fin(de(ligne)) }}</span>
          </template>
          <template #cell-actions="{ ligne }">
            <span class="actions">
              <template v-if="de(ligne).etat === 'non_rattachee'">
                <BoutonGeste
                  v-if="de(ligne).proposition"
                  :geste="rattacher"
                  :libelle="t(de(ligne).proposition?.verifie ? 'technologie.ecran.rattachement.rattacher' : 'technologie.ecran.rattachement.rattacher_non_verifie', { produit: de(ligne).proposition?.produit ?? '' })"
                  principal
                  petit
                  :occupe="envoi"
                  @clic="appliquer(de(ligne), { produit: de(ligne).proposition?.produit ?? null, manuel: false })"
                />
                <BoutonGeste
                  :geste="rattacher"
                  :libelle="t('technologie.ecran.rattachement.choisir')"
                  petit
                  :occupe="envoi"
                  @clic="dialogue(de(ligne))"
                />
                <BoutonGeste
                  :geste="rattacher"
                  :libelle="t('technologie.ecran.rattachement.pas_suivi')"
                  petit
                  :occupe="envoi"
                  @clic="appliquer(de(ligne), { produit: null, manuel: true })"
                />
              </template>
              <BoutonGeste
                v-else-if="de(ligne).etat === 'manuel'"
                :geste="rattacher"
                :libelle="t('technologie.ecran.rattachement.choisir')"
                petit
                :occupe="envoi"
                @clic="dialogue(de(ligne))"
              />
              <BoutonGeste
                v-if="dansSession(de(ligne))"
                :geste="rattacher"
                :libelle="t('technologie.ecran.rattachement.annuler')"
                petit
                :occupe="envoi"
                @clic="annuler(de(ligne))"
              />
            </span>
          </template>
        </Tableau>
      </div>
      <DialogueRattachement
        v-if="choisie"
        :ligne="choisie"
        @ferme="choisie = null"
        @rattachee="rattachee"
      />
    </Carte>
  </div>
</template>

<style scoped>
.bloc:focus { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.bandeau, .message { margin: 0 0 0.6rem; font-size: 0.85rem; color: var(--texte-secondaire); }
.bandeau { padding: 0.5rem 0.8rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-brouillon) 14%, var(--surface)); }
.defile { max-width: 100%; overflow-x: auto; }
.actions { display: flex; flex-wrap: wrap; gap: 0.35rem; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.mono { font-family: ui-monospace, Consolas, monospace; font-size: 0.82rem; }
.lien { padding: 0; font: inherit; font-weight: 600; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; text-decoration: underline; }
</style>
