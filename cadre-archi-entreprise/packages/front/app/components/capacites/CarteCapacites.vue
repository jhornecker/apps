<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import BoutonSupprimerCapacite from '~/components/capacites/BoutonSupprimerCapacite.vue'
import { celluleATraiter, couleurCellule, niveauGaps, SEUIL_REPLI, type CarteApi, type CelluleCarte, type ModeCouleur } from '~/utils/capacites'
import { niveauEnfant, type ParentCapacite } from '~/utils/capacites-ajout'
import { lienFiche } from '~/utils/ids'

/**
 * La carte POS (maquette 09) : chaque zone fonctionnelle est un bloc titré qui contient ses quartiers (blocs titrés),
 * qui contiennent leurs îlots (cases colorées), dont les capacités métier sont listées sous l'îlot, repliées au-delà de
 * quelques-unes. Un îlot et une capacité métier sont des liens vers leur fiche ; la couleur n'est jamais seule : le
 * texte dit la couverture, le classement ou les gaps, et le nom accessible aussi.
 */
const props = defineProps<{ carte: CarteApi; mode: ModeCouleur; /** L'utilisateur peut créer une capacité : un « + » par zone, quartier et îlot. */ peutCreer?: boolean; /** L'utilisateur peut supprimer une capacité : une petite croix dans le coin de chaque case. */ peutSupprimer?: boolean }>()
/** `ajouter` : le « + » d'un bloc, avec le bloc pour parent (le niveau enfant se déduit de son niveau). */
const emit = defineEmits<{ ajouter: [parent: ParentCapacite]; /** Une capacité vient d'être supprimée : la carte est à recharger. */ supprimee: [] }>()
const { t } = useI18n()

const aRisque = computed(() => new Set(props.carte.alertes.criticiteARisque.map((a) => a.id)))

const libelleTime = (time: string): string => t(`code.time.${time}`)
const libelleGaps = (c: CelluleCarte): string => t(`capacites.legende.gaps.${niveauGaps(c.gapsOuverts)}`)
const libelleCouverture = (c: CelluleCarte): string => t(`capacites.legende.couverture.${c.couverture}`)
/** Charte des visualisations : un état se dit toujours avec un pictogramme et un mot, jamais par la couleur seule. */
const PICTO = { conforme: '✓', attente: '▲', ecart: '⛔' } as const
const etat = (c: CelluleCarte): string | null => {
  const couleur = couleurCellule(props.mode, c)
  return props.mode === 'time' || !(couleur in PICTO) ? null : `${PICTO[couleur as keyof typeof PICTO]}${props.mode === 'gaps' ? '' : ` ${libelleCouverture(c)}`}`
}
const mention = (c: CelluleCarte): string => {
  const base = mentionDetail(c)
  const e = etat(c)
  return e === null ? base : props.mode === 'gaps' ? `${e} ${base}` : t('capacites.mention_etat', { etat: e, detail: base })
}
const mentionDetail = (c: CelluleCarte): string => {
  if (props.mode === 'time') return c.time === null ? t('capacites.sans_classement') : `${c.nbApplications} · ${libelleTime(c.time)}`
  if (props.mode === 'gaps') return t('capacites.gaps_ouverts', { n: c.gapsOuverts }, c.gapsOuverts)
  if (c.couverture === 'redondante') return t('capacites.redondante_applis', { n: c.nbApplications })
  const applis = t('capacites.applis', { n: c.nbApplications }, c.nbApplications)
  return aRisque.value.has(c.id) && c.time !== null ? `${applis} · ${libelleTime(c.time)}` : applis
}
const description = (c: CelluleCarte): string => {
  if (props.mode === 'time') return `${c.titre} : ${c.time === null ? t('capacites.sans_classement') : libelleTime(c.time)}`
  if (props.mode === 'gaps') return `${c.titre} : ${libelleGaps(c)}`
  return `${c.titre} : ${libelleCouverture(c)}`
}
const classe = (c: CelluleCarte): string => `cellule--${couleurCellule(props.mode, c)}${celluleATraiter(props.mode, c) ? ' cellule--a-traiter' : ''}`
/** « + » d'un bloc : libellé accessible précisant le parent, infobulle courte. */
const plus = (niveau: ParentCapacite['niveau'], c: CelluleCarte): { parent: ParentCapacite; libelle: string; infobulle: string } | undefined => {
  const enfant = niveauEnfant(niveau)
  return props.peutCreer !== true || enfant === null
    ? undefined
    : { parent: { id: c.id, titre: c.titre, niveau }, libelle: t(`capacites.ajouter_a.${enfant}`, { titre: c.titre }), infobulle: t(`capacites.ajouter.${enfant}`) }
}
const replie = (n: number): boolean => n > SEUIL_REPLI
</script>

<template>
  <div class="zones">
    <section
      v-for="z in carte.zones"
      :key="z.id"
      class="zone"
      :aria-label="t('capacites.zone', { titre: z.titre })"
    >
      <div class="entete">
        <h3 class="zone-titre">
          <NuxtLink :to="lienFiche(z.id)">
            {{ z.titre }}
          </NuxtLink>
        </h3>
        <span class="gestes">
          <BoutonPlus
            v-if="plus('zone', z)"
            petit
            :libelle="plus('zone', z)?.libelle"
            :infobulle="plus('zone', z)?.infobulle"
            @click="emit('ajouter', { id: z.id, titre: z.titre, niveau: 'zone' })"
          />
          <BoutonSupprimerCapacite
            v-if="peutSupprimer"
            croix
            :cible="{ id: z.id, titre: z.titre, niveau: 'zone', nbEnfants: z.quartiers.length }"
            @supprimee="emit('supprimee')"
          />
        </span>
      </div>
      <div class="quartiers">
        <section
          v-for="q in z.quartiers"
          :key="q.id"
          class="quartier"
          :aria-label="t('capacites.quartier', { titre: q.titre })"
        >
          <div class="entete">
            <h4 class="quartier-titre">
              <NuxtLink :to="lienFiche(q.id)">
                {{ q.titre }}
              </NuxtLink>
            </h4>
            <span class="gestes">
              <BoutonPlus
                v-if="plus('quartier', q)"
                petit
                :libelle="plus('quartier', q)?.libelle"
                :infobulle="plus('quartier', q)?.infobulle"
                @click="emit('ajouter', { id: q.id, titre: q.titre, niveau: 'quartier' })"
              />
              <BoutonSupprimerCapacite
                v-if="peutSupprimer"
                croix
                :cible="{ id: q.id, titre: q.titre, niveau: 'quartier', nbEnfants: q.ilots.length }"
                @supprimee="emit('supprimee')"
              />
            </span>
          </div>
          <ul class="ilots">
            <li
              v-for="i in q.ilots"
              :key="i.id"
              class="ilot"
            >
              <div class="entete entete--ilot">
                <div class="case">
                  <NuxtLink
                    :to="lienFiche(i.id)"
                    class="cellule cellule--ilot"
                    :class="[classe(i), { 'cellule--croix': peutSupprimer }]"
                    :title="description(i)"
                    :aria-label="description(i)"
                  >
                    <span class="cellule-titre">{{ i.titre }}</span>
                    <span class="cellule-mention">{{ mention(i) }}</span>
                  </NuxtLink>
                  <span
                    v-if="peutSupprimer"
                    class="coin"
                  >
                    <BoutonSupprimerCapacite
                      croix
                      :cible="{ id: i.id, titre: i.titre, niveau: 'ilot', nbEnfants: i.capacitesMetier.length }"
                      @supprimee="emit('supprimee')"
                    />
                  </span>
                </div>
                <span class="gestes gestes--ilot">
                  <BoutonPlus
                    v-if="plus('ilot', i)"
                    petit
                    :libelle="plus('ilot', i)?.libelle"
                    :infobulle="plus('ilot', i)?.infobulle"
                    @click="emit('ajouter', { id: i.id, titre: i.titre, niveau: 'ilot' })"
                  />
                </span>
              </div>
              <p
                v-if="i.capacitesMetier.length === 0"
                class="vide"
              >
                {{ t('capacites.ilot_vide') }}
              </p>
              <component
                :is="replie(i.capacitesMetier.length) ? 'details' : 'div'"
                v-else
                class="metiers-bloc"
              >
                <summary
                  v-if="replie(i.capacitesMetier.length)"
                  class="metiers-resume"
                >
                  {{ t('capacites.plier', { n: i.capacitesMetier.length }, i.capacitesMetier.length) }}
                </summary>
                <ul
                  class="metiers"
                  :aria-label="t('capacites.contenu', { titre: i.titre })"
                >
                  <li
                    v-for="m in i.capacitesMetier"
                    :key="m.id"
                    class="case"
                  >
                    <NuxtLink
                      :to="lienFiche(m.id)"
                      class="cellule cellule--metier"
                      :class="[classe(m), { 'cellule--croix': peutSupprimer }]"
                      :title="description(m)"
                      :aria-label="description(m)"
                    >
                      <span class="cellule-titre">{{ m.titre }}</span>
                      <span class="cellule-mention">{{ mention(m) }}</span>
                    </NuxtLink>
                    <span
                      v-if="peutSupprimer"
                      class="coin coin--metier"
                    >
                      <BoutonSupprimerCapacite
                        croix
                        :cible="{ id: m.id, titre: m.titre, niveau: 'capacite_metier', nbEnfants: 0 }"
                        @supprimee="emit('supprimee')"
                      />
                    </span>
                  </li>
                </ul>
              </component>
            </li>
            <li
              v-if="q.ilots.length === 0"
              class="vide"
            >
              {{ t('capacites.quartier_vide') }}
            </li>
          </ul>
        </section>
        <p
          v-if="z.quartiers.length === 0"
          class="vide"
        >
          {{ t('capacites.zone_vide') }}
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.zones { display: grid; gap: 1.25rem; }
@media (max-width: 56.25rem) { .zones { grid-template-columns: minmax(0, 1fr); } }
.zone {
  background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); padding: 0.75rem 1rem 1rem;
}
.entete { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.625rem; }
.entete--ilot { position: relative; align-items: flex-start; flex-wrap: nowrap; margin-bottom: 0; }
/* Le parent prend toute la largeur de sa colonne ; le « + » se superpose à son coin supérieur droit. */
.gestes--ilot { position: absolute; top: 0.3rem; right: 0.3rem; }
.gestes { display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0.4rem; }
.entete--ilot .case { flex: 1; min-width: 0; }
.case { position: relative; }
.case .cellule { height: 100%; box-sizing: border-box; }
.cellule.cellule--croix { padding-right: 1.85rem; }
/* Les gestes « + » et « × » n'apparaissent qu'au survol ou au clavier : sans eux, la carte se lit (UX-E27). */
.gestes, .coin { opacity: 0; transition: opacity 0.12s; }
.entete:hover .gestes, .entete:focus-within .gestes, .case:hover .coin, .case:focus-within .coin, .metiers li:hover .coin, .metiers li:focus-within .coin { opacity: 1; }
@media (hover: none) { .gestes, .coin { opacity: 1; } }
.coin { position: absolute; top: 0.1rem; right: 0.1rem; display: inline-flex; }
.coin--metier { top: 50%; transform: translateY(-50%); }
/* Tactile : la zone cliquable de la croix (2,5 rem) reste dans sa case, qui réserve la place à droite (pas de recouvrement des voisines ni de la mention). */
@media (pointer: coarse) {
  .cellule.cellule--croix { padding-right: 2.75rem; min-height: 2.5rem; }
  .coin { top: 0; right: 0; }
  .coin--metier { top: 50%; right: 0; }
}
.zone-titre { margin: 0; font-size: 1.25rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
.zone-titre a, .quartier-titre a { color: inherit; text-decoration: none; }
.zone-titre a:hover, .quartier-titre a:hover { text-decoration: underline; }
.quartiers { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: 0.875rem; align-items: start; }
.quartier { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.75rem; }
.quartier-titre { margin: 0 0 0.125rem; font-size: 1.125rem; font-weight: 700; color: var(--texte); }
.ilots { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr)); gap: 0.625rem; align-items: start; }
.ilots > * { min-width: 0; }
.ilot { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.375rem; min-width: 0; }
.cellule {
  --cellule-couleur: var(--statut-brouillon);
  display: flex; justify-content: space-between; align-items: baseline; gap: 0.5rem; text-decoration: none;
  color: color-mix(in srgb, var(--cellule-couleur) 50%, var(--texte));
  background: color-mix(in srgb, var(--cellule-couleur) 14%, var(--surface));
  border-left: 4px solid var(--cellule-couleur); border-radius: var(--rayon-petit);
}
.cellule:hover { background: color-mix(in srgb, var(--cellule-couleur) 24%, var(--surface)); }
.cellule--ilot { padding: 0.65rem 0.75rem; font-weight: 700; font-size: 1rem; flex-direction: column; align-items: flex-start; gap: 0.15rem; border-left-width: 8px; }
/* Enfant : plus petit, texte et état alignés à gauche, collé au bord droit du parent avec un léger retrait à gauche. */
.cellule--metier { padding: 0.3rem 0.5rem; font-weight: 600; font-size: 0.75rem; flex-direction: column; align-items: flex-start; gap: 0.05rem; text-align: left; min-width: 0; box-sizing: border-box; border-left-width: 3px; }
.cellule--metier .cellule-titre { min-width: 0; overflow-wrap: anywhere; }
.cellule--metier .cellule-mention { white-space: normal; font-size: 0.6875rem; }
.cellule--conforme { --cellule-couleur: var(--statut-conforme); }
.cellule--attente { --cellule-couleur: var(--statut-attente); }
.cellule--ecart { --cellule-couleur: var(--statut-ecart); }
.cellule--nuance { --cellule-couleur: var(--statut-nuance); }
.cellule--brouillon { --cellule-couleur: var(--statut-brouillon); }
/* Ce qui demande une action ressort : fond plus saturé, texte plus foncé ; le reste (« couverte ») reste gris. */
.cellule--a-traiter { background: color-mix(in srgb, var(--cellule-couleur) 30%, var(--surface)); color: color-mix(in srgb, var(--cellule-couleur) 70%, var(--texte)); }
.cellule--a-traiter:hover { background: color-mix(in srgb, var(--cellule-couleur) 40%, var(--surface)); }
.cellule-mention { font-size: 0.75rem; font-weight: 500; white-space: nowrap; }
.metiers { list-style: none; margin: 0 0 0 auto; padding: 0; width: calc(100% - 1rem); display: grid; gap: 0.25rem; }
@media (max-width: 56.25rem) { .metiers { grid-template-columns: minmax(0, 1fr); } }
.metiers-resume { margin-left: auto; width: calc(100% - 1rem); box-sizing: border-box; cursor: pointer; font-size: 0.8125rem; color: var(--texte-secondaire); padding: 0.1rem 0; }
.metiers-bloc[open] > .metiers-resume { margin-bottom: 0.25rem; }
.vide { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
</style>
