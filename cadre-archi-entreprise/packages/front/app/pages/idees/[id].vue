<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { porteBrut } from '#porte'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useFormat } from '~/composables/useFormat'
import { cheminDocumentIdee, COULEUR_STATUT_IDEE, directionPersonne, nomPersonne, type FicheIdee, type GesteIdee } from '~/utils/ideation'
import BoutonSoutien from '~/components/idees/BoutonSoutien.vue'
import DialogueEcarterIdee from '~/components/idees/DialogueEcarterIdee.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import DialogueMenageIdee from '~/components/idees/DialogueMenageIdee.vue'
import DialogueIncorporerIdee from '~/components/idees/DialogueIncorporerIdee.vue'
import VisuelIdee from '~/components/idees/VisuelIdee.vue'
import BandeauFusionIdee from '~/components/idees/BandeauFusionIdee.vue'
import IdeesProchesFiche from '~/components/idees/IdeesProchesFiche.vue'

/** Fiche d'une idée : description, gains, enjeux, documents, commentaires ; à droite le soutien et les gestes que le serveur annonce. */
const { t } = useI18n()
const { date, nombre, relatif } = useFormat()
const api = useApiIdees()
const route = useRoute()
const router = useRouter()
const { envoi, erreur, executer, dire } = useEnvoi()
const id = computed(() => String(route.params['id']))
const fiche = ref<FicheIdee | null>(null)
const echec = ref(false)
const texte = ref('')
const incorporation = ref(false)
const ecart = ref(false)
/** Ménage (architecte) : la fenêtre ouverte, le cas échéant. */
const menage = ref<'archiver' | 'supprimer' | null>(null)
const personnes = computed(() => fiche.value?.personnes ?? {})

const charger = async (): Promise<void> => {
  try {
    fiche.value = await api.lireFicheIdee({ id: id.value })
    echec.value = false
    definirEcran({
      titre: fiche.value.idee.titre,
      fil: [{ libelle: t('ideation.titre'), to: '/idees' }, { libelle: fiche.value.idee.id }],
    })
  } catch (e) {
    echec.value = true
    dire(e)
  }
}
onMounted(charger)

const soutenir = async (): Promise<void> => {
  if (await executer(() => api.soutenirIdee({ id: id.value }))) await charger()
}
const commenter = async (): Promise<void> => {
  if (texte.value.trim() === '') return
  if (await executer(() => api.commenterIdee({ id: id.value, texte: texte.value.trim() }))) {
    texte.value = ''
    await charger()
  }
}
const remettre = async (): Promise<void> => {
  if (await executer(() => api.remettreALEtude({ id: id.value }))) await charger()
}
const incorpore = async (initiative: string): Promise<void> => {
  incorporation.value = false
  await router.push(`/fiches/${initiative}`)
}
const ecartee = async (): Promise<void> => {
  ecart.value = false
  await charger()
}
/** Un geste refusé pour le rôle n'est pas proposé (ce n'est pas le métier de cette personne) ; un refus de périmètre ou de statut se montre, avec sa raison. */
const visible = (g: GesteIdee): boolean => g.permis || g.raison === 'perimetre' || g.raison === 'sans_perimetre' || g.raison === 'incorporee'
const restaurer = async (): Promise<void> => {
  if (await executer(() => api.restaurerIdee({ id: id.value }))) await charger()
}
const menageFait = async (): Promise<void> => {
  const supprimee = menage.value === 'supprimer'
  menage.value = null
  if (supprimee) await router.push('/idees')
  else await charger()
}
const telecharger = async (nom: string, chemin: string): Promise<void> => {
  try {
    const r = await porteBrut(cheminDocumentIdee(id.value, chemin), { method: 'GET', headers: {} } as never)
    if (!r.ok) throw new Error('telechargement')
    const adresse = URL.createObjectURL(await r.blob())
    const lien = document.createElement('a')
    lien.href = adresse
    lien.download = nom
    lien.click()
    URL.revokeObjectURL(adresse)
  } catch (e) {
    dire(e)
  }
}
const ouverteAuxVotes = computed(() => fiche.value?.gestes.soutenir === true)
</script>

<template>
  <div class="fiche-idee">
    <Erreur
      v-if="echec"
      :titre="t('ideation.fiche.introuvable')"
      :texte="erreur"
      @reessayer="charger"
    />
    <Chargement v-else-if="fiche === null" />
    <template v-else>
      <NuxtLink
        to="/idees"
        class="retour"
      >
        {{ t('ideation.fiche.retour') }}
      </NuxtLink>
      <div class="entete">
        <VisuelIdee
          :id="fiche.idee.id"
          :visuel="fiche.idee.visuel"
          :titre="fiche.idee.titre"
          :alternative="t('ideation.fiche.visuel', { titre: fiche.idee.titre })"
        />
        <div>
          <p class="ident">
            {{ fiche.idee.id }}
          </p>
          <h2>{{ fiche.idee.titre }}</h2>
        </div>
        <Pill
          :libelle="t(`ideation.statut.${fiche.idee.statut}`)"
          :couleur="COULEUR_STATUT_IDEE[fiche.idee.statut]"
        />
      </div>
      <div
        v-if="fiche.idee.incorporation"
        class="bandeau conforme"
        role="status"
      >
        <span>{{ t('ideation.fiche.incorporee', { date: date(fiche.idee.incorporation.le, 'long'), par: nomPersonne(personnes, fiche.idee.incorporation.par), initiative: fiche.idee.incorporation.initiative }) }}</span>
        <NuxtLink
          v-if="fiche.idee.incorporation.ouvrable"
          :to="`/fiches/${fiche.idee.incorporation.initiative}`"
          class="bouton principal petit"
        >
          {{ t('ideation.fiche.ouvrir_initiative') }}
        </NuxtLink>
      </div>
      <div
        v-if="fiche.idee.ecart"
        class="bandeau"
        role="status"
      >
        <span>{{ t('ideation.fiche.ecartee', { date: date(fiche.idee.ecart.le, 'long'), par: nomPersonne(personnes, fiche.idee.ecart.par), motif: t(`ideation.ecarter.motifs.${fiche.idee.ecart.motif}`) }) }}</span>
        <span v-if="fiche.idee.ecart.explication">{{ fiche.idee.ecart.explication }}</span>
        <span v-if="fiche.idee.ecart.rattacheeA">
          {{ t('ideation.fiche.rattachee', { cible: '' }) }}<IdLink
            :id="fiche.idee.ecart.rattacheeA"
            :titre="fiche.idee.ecart.rattacheeTitre ?? undefined"
            en-ligne
          />
        </span>
      </div>
      <BandeauFusionIdee
        v-if="fiche.idee.fusion"
        :fiche="fiche"
        @annulee="charger"
      />
      <div
        v-else-if="fiche.idee.archive"
        class="bandeau"
        role="status"
      >
        <span>{{ t(`ideation.fiche.archivee_${fiche.idee.archive.motif}`, { date: date(fiche.idee.archive.le, 'long'), par: nomPersonne(personnes, fiche.idee.archive.par), statut: t(`ideation.statut.${fiche.idee.archive.statutAvant}`).toLocaleLowerCase('fr') }) }}</span>
      </div>
      <div
        v-else-if="fiche.idee.expiration"
        class="bandeau"
        role="status"
      >
        <span>{{ t('ideation.fiche.expire_le', { date: date(fiche.idee.expiration, 'long') }) }}</span>
      </div>
      <IdeesProchesFiche
        v-if="fiche.idee.statut === 'a_l_etude'"
        :fiche="fiche"
        @decide="charger"
      />
      <div class="colonnes">
        <div class="principal-col">
          <Carte :titre="t('ideation.fiche.description')">
            <Markdown
              v-if="fiche.idee.corps.trim() !== ''"
              :source="fiche.idee.corps"
            />
            <p
              v-else
              class="note"
            >
              {{ t('ideation.fiche.sans_description') }}
            </p>
          </Carte>
          <Carte :titre="t('ideation.fiche.gains')">
            <template v-if="fiche.idee.gains">
              <p v-if="fiche.idee.gains.texte">
                {{ fiche.idee.gains.texte }}
              </p>
              <p v-if="fiche.idee.gains.montantAnnuel !== null">
                {{ t('ideation.liste.gain_par_an', { montant: nombre(fiche.idee.gains.montantAnnuel) }) }}
              </p>
            </template>
            <p
              v-else
              class="note"
            >
              {{ t('ideation.fiche.sans_gains') }}
            </p>
          </Carte>
          <Carte :titre="t('ideation.fiche.enjeux')">
            <ul
              v-if="fiche.idee.enjeux.length > 0"
              class="liste"
            >
              <li
                v-for="e in fiche.idee.enjeux"
                :key="e.id"
              >
                <IdLink
                  :id="e.id"
                  :titre="e.titre"
                />
              </li>
            </ul>
            <p
              v-else
              class="note"
            >
              {{ t('ideation.fiche.sans_enjeux') }}
            </p>
          </Carte>
          <Carte :titre="t('ideation.fiche.documents')">
            <ul
              v-if="fiche.idee.documents.length > 0 || fiche.idee.liensDocuments.length > 0"
              class="liste"
            >
              <li
                v-for="doc in fiche.idee.documents"
                :key="doc.chemin"
              >
                <button
                  type="button"
                  class="lien-bouton"
                  @click="telecharger(doc.nom, doc.chemin)"
                >
                  {{ doc.nom }}
                </button>
                <span
                  v-if="doc.origine"
                  class="quand"
                > · {{ t('rapprochement.fiche.origine') }} <IdLink
                  :id="doc.origine"
                  en-ligne
                /></span>
              </li>
              <li
                v-for="l in fiche.idee.liensDocuments"
                :key="l.url"
              >
                <a
                  :href="l.url"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ l.libelle }}</a>
              </li>
            </ul>
            <p
              v-else
              class="note"
            >
              {{ t('ideation.fiche.sans_documents') }}
            </p>
          </Carte>
          <Carte :titre="`${t('ideation.fiche.commentaires')} (${fiche.idee.commentaires.length})`">
            <ul
              v-if="fiche.idee.commentaires.length > 0"
              class="commentaires"
            >
              <li
                v-for="(c, i) in fiche.idee.commentaires"
                :key="i"
              >
                <p class="qui">
                  <Auteur
                    :nom="nomPersonne(personnes, c.auteur)"
                    :detail="directionPersonne(personnes, c.auteur)"
                  />
                  <Pill
                    v-if="c.role"
                    :libelle="t(`ideation.fiche.role_${c.role}`)"
                    couleur="accent"
                  />
                  <Infobulle :titre="date(c.date, 'long')">
                    <span class="quand">{{ relatif(c.date) }}</span>
                    <span class="sr-only">{{ date(c.date, 'long') }}</span>
                  </Infobulle>
                  <span
                    v-if="c.origine"
                    class="quand"
                  >{{ t('rapprochement.fiche.origine') }} <IdLink
                    :id="c.origine"
                    en-ligne
                  /></span>
                </p>
                <p>{{ c.texte }}</p>
              </li>
            </ul>
            <p
              v-else
              class="note"
            >
              {{ t('ideation.fiche.sans_commentaire') }}
            </p>
            <form
              v-if="fiche.gestes.commenter"
              class="saisie"
              @submit.prevent="commenter"
            >
              <label>{{ t('ideation.commentaire.etiquette') }}
                <textarea
                  v-model="texte"
                  rows="3"
                  maxlength="2000"
                  @keydown.ctrl.enter.prevent="commenter"
                  @keydown.meta.enter.prevent="commenter"
                />
              </label>
              <button
                type="submit"
                class="bouton"
                :disabled="envoi || texte.trim() === ''"
              >
                {{ t('ideation.commentaire.envoyer') }}
              </button>
            </form>
            <p
              v-else
              class="note"
            >
              {{ t('ideation.commentaire.ferme') }}
            </p>
          </Carte>
          <MessageErreur :message="erreur" />
        </div>
        <aside class="droite">
          <Carte>
            <p class="vote">
              {{ t('ideation.vote.valeur', { n: fiche.idee.votes }) }}
            </p>
            <BoutonSoutien
              :votes="fiche.idee.votes"
              :a-vote="fiche.idee.aVote"
              :ouvert="ouverteAuxVotes"
              :occupe="envoi"
              @bascule="soutenir"
            />
            <dl class="meta">
              <dt>{{ t('ideation.fiche.depose_par') }}</dt>
              <dd>
                <Auteur
                  :nom="nomPersonne(personnes, fiche.idee.demandeur)"
                  :detail="directionPersonne(personnes, fiche.idee.demandeur)"
                  empile
                />
              </dd>
              <dt>{{ t('ideation.fiche.depose_le') }}</dt>
              <dd>{{ date(fiche.idee.deposeeLe, 'long') }}</dd>
              <dt>{{ t('ideation.fiche.derniere_activite') }}</dt>
              <dd>{{ relatif(fiche.idee.derniereActivite) }}</dd>
              <template v-if="fiche.idee.portefeuille">
                <dt>{{ t('ideation.fiche.portefeuille') }}</dt>
                <dd>{{ fiche.idee.portefeuilleLibelle ?? fiche.idee.portefeuille }}</dd>
              </template>
            </dl>
          </Carte>
          <div class="gestes">
            <BoutonGeste
              v-if="visible(fiche.gestes.incorporer)"
              :geste="fiche.gestes.incorporer"
              :libelle="t('ideation.gestes.incorporer')"
              principal
              @clic="incorporation = true"
            />
            <BoutonGeste
              v-if="visible(fiche.gestes.ecarter)"
              :geste="fiche.gestes.ecarter"
              :libelle="t('ideation.gestes.ecarter')"
              @clic="ecart = true"
            />
            <BoutonGeste
              v-if="visible(fiche.gestes.remettreALEtude)"
              :geste="fiche.gestes.remettreALEtude"
              :libelle="t('ideation.gestes.remettre')"
              :occupe="envoi"
              @clic="remettre"
            />
            <BoutonGeste
              v-if="visible(fiche.gestes.restaurer)"
              :geste="fiche.gestes.restaurer"
              :libelle="t('ideation.gestes.restaurer')"
              principal
              :occupe="envoi"
              @clic="restaurer"
            />
            <BoutonGeste
              v-if="visible(fiche.gestes.archiver)"
              :geste="fiche.gestes.archiver"
              :libelle="t('ideation.gestes.archiver')"
              @clic="menage = 'archiver'"
            />
            <BoutonGeste
              v-if="visible(fiche.gestes.supprimer)"
              :geste="fiche.gestes.supprimer"
              :libelle="t('ideation.gestes.supprimer')"
              @clic="menage = 'supprimer'"
            />
          </div>
        </aside>
      </div>
      <DialogueIncorporerIdee
        v-if="incorporation"
        :fiche="fiche"
        @ferme="incorporation = false"
        @incorpore="incorpore"
      />
      <DialogueMenageIdee
        v-if="menage !== null"
        :fiche="fiche"
        :mode="menage"
        @ferme="menage = null"
        @fait="menageFait"
      />
      <DialogueEcarterIdee
        v-if="ecart"
        :fiche="fiche"
        @ferme="ecart = false"
        @ecartee="ecartee"
      />
    </template>
  </div>
</template>

<style scoped>
.fiche-idee { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .fiche-idee { grid-template-columns: minmax(0, 1fr); } }
.retour { color: var(--couleur-accent); font-size: 0.88rem; text-decoration: none; }
.entete { display: flex; align-items: center; gap: 1rem; }
.entete > div { flex: 1; min-width: 0; }
h2 { margin: 0; font-size: 1.35rem; }
.ident { margin: 0; color: var(--texte-secondaire); font-size: 0.8rem; font-family: var(--police-mono); }
.bandeau { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; padding: 0.75rem 1rem; background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.bandeau.conforme { border-color: var(--statut-conforme); }
.colonnes { display: grid; grid-template-columns: minmax(0, 1fr) 18rem; gap: 1rem; align-items: start; }
.principal-col, .droite { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .principal-col, .droite { grid-template-columns: minmax(0, 1fr); } }
.liste { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .liste { grid-template-columns: minmax(0, 1fr); } }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.88rem; }
.commentaires { display: grid; gap: 0.75rem; margin: 0 0 1rem; padding: 0; list-style: none; }
@media (max-width: 56.25rem) { .commentaires { grid-template-columns: minmax(0, 1fr); } }
.commentaires p { margin: 0; }
.qui { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.2rem; }
.quand { color: var(--texte-secondaire); font-size: 0.8rem; }
.saisie { display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .saisie { grid-template-columns: minmax(0, 1fr); } }
.saisie label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { .saisie label { grid-template-columns: minmax(0, 1fr); } }
textarea { font: inherit; font-weight: 400; width: 100%; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); resize: vertical; }
.saisie button { justify-self: end; }
.vote { margin: 0 0 0.75rem; font-size: 2.2rem; font-weight: 800; text-align: center; color: var(--couleur-accent); }
.meta { display: grid; grid-template-columns: auto 1fr; gap: 0.4rem 0.75rem; margin: 1rem 0 0; font-size: 0.88rem; }
.meta dt { color: var(--texte-secondaire); }
.meta dd { margin: 0; min-width: 0; }
.gestes { display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .gestes { grid-template-columns: minmax(0, 1fr); } }
.lien-bouton { font: inherit; padding: 0; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; text-decoration: underline; }
@media (max-width: 60rem) { .colonnes { grid-template-columns: minmax(0, 1fr); } }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
