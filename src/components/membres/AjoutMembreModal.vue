<script setup>
/**
 * AjoutMembreModal — ajout d'un formateur ou d'un apprenant, en deux temps.
 *
 * 1. L'administrateur saisit l'adresse ; EduHub vérifie si elle a déjà un compte.
 * 2. Selon la réponse :
 *    - aucun compte : prénom, nom et genre, puis le compte est créé
 *      et reçoit un lien d'activation ;
 *    - compte déjà actif : rien à saisir, la personne reçoit une invitation
 *      à accepter (7 jours) et n'entre dans l'organisme qu'après avoir
 *      accepté ; d'ici là, seule son adresse est affichée ;
 *    - compte jamais activé : rien à saisir, il est ajouté à l'organisme
 *      avec un nouveau lien d'activation.
 *
 * Props :
 *   - tenantId
 *   - role    : 'FORMATEUR' | 'APPRENANT'
 *   - libelle : 'formateur' | 'apprenant' (texte affiché)
 * Émet :
 *   - fermer
 *   - ajoute (membre créé avec invitation_envoyee, ou invitation
 *     en attente avec en_attente_acceptation)
 */
import { computed, reactive, ref } from 'vue'
import AppButton from '../ui/AppButton.vue'
import FormField from '../ui/FormField.vue'
import TextInput from '../ui/TextInput.vue'
import AppSelect from '../ui/AppSelect.vue'
import InfoBanner from '../ui/InfoBanner.vue'
import { inviterMembre } from '../../services/membres'
import { useFormulaire } from '../../composables/useFormulaire'
import { useVerificationEmail } from '../../composables/useVerificationEmail'
import { erreurEmail, erreurTexte } from '../../utils/validation'

const props = defineProps({
  tenantId: { type: [Number, String], required: true },
  role:     { type: String, required: true },
  libelle:  { type: String, required: true },
})

const emit = defineEmits(['fermer', 'ajoute'])

const form = reactive({ prenom: '', nom: '', email: '', genre: '' })

// Facultatif : sert aux statistiques femmes / hommes des rapports
const GENRES = [
  { value: 'F', label: 'Femme' },
  { value: 'H', label: 'Homme' },
]
const chargement = ref(false)
const erreurGenerale = ref('')
const succes = ref('')

const { statut, verifier, reinitialiser: changerEmail, explication } = useVerificationEmail(props.tenantId)
const nouveauCompte = computed(() => statut.value === 'nouveau')

// Prénom et nom ne sont demandés (et donc vérifiés) que pour un nouveau compte
const { erreur, quitter, modifier, toutVerifier, reinitialiser, erreursDuServeur } = useFormulaire({
  prenom: () => (nouveauCompte.value ? erreurTexte(form.prenom, { libelle: 'Le prénom', max: 100 }) : ''),
  nom: () => (nouveauCompte.value ? erreurTexte(form.nom, { libelle: 'Le nom', max: 100 }) : ''),
  email: () => erreurEmail(form.email),
})

const champ = (nom) => ({
  name: nom,
  'aria-invalid': !!erreur(nom),
  onBlur: () => quitter(nom),
  onInput: () => modifier(nom),
})

const libelleBouton = computed(() =>
  ({ invitation: "Envoyer l'invitation", nouveau: 'Ajouter', activation: 'Ajouter' })[statut.value] ?? 'Continuer'
)

const fermer = () => {
  if (!chargement.value) emit('fermer')
}

const envoyer = async (action) => {
  erreurGenerale.value = ''
  chargement.value = true
  try {
    await action()
  } catch (e) {
    erreurGenerale.value = e.response?.status === 400
      ? erreursDuServeur(e.response.data)
      : e.response?.data?.detail ?? "L'ajout a échoué. Réessayez."
  } finally {
    chargement.value = false
  }
}

// Étape 1 : l'adresse seule
const continuer = () => {
  if (!toutVerifier(['email'])) return
  envoyer(() => verifier(form.email))
}

// Étape 2 : seuls les champs utiles sont envoyés
const ajouter = () => {
  if (!toutVerifier()) return
  envoyer(async () => {
    const champs = nouveauCompte.value ? { ...form } : { email: form.email }
    const payload = Object.fromEntries(
      Object.entries({ ...champs, role: props.role })
        .map(([k, v]) => [k, v.trim()])
        .filter(([, v]) => v !== '')
    )
    const membre = await inviterMembre(props.tenantId, payload)

    succes.value = membre.en_attente_acceptation
      ? `Invitation envoyée à ${membre.email}. Cette personne apparaîtra dans la liste une fois l'invitation acceptée.`
      : `Invitation envoyée à ${membre.utilisateur_email}. Le lien d'activation est valable 72 heures.`
    emit('ajoute', membre)
  })
}

const soumettre = () => (statut.value ? ajouter() : continuer())

// « Ajouter un autre » : on repart d'un formulaire vierge
const recommencer = () => {
  Object.assign(form, { prenom: '', nom: '', email: '', genre: '' })
  changerEmail()
  reinitialiser()
  succes.value = ''
}

// « Modifier » l'adresse : retour à la première étape
const modifierEmail = () => {
  changerEmail()
  erreurGenerale.value = ''
}
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      @click.self="fermer"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">

        <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 class="font-['Sora'] text-base font-semibold text-gray-900">
            Ajouter un {{ libelle }}
          </h2>
          <button
            type="button"
            @click="fermer"
            class="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-slate-100"
            aria-label="Fermer"
          >
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="px-6 py-5">
          <!-- Succès -->
          <div v-if="succes" class="flex flex-col gap-4">
            <InfoBanner variant="success" :message="succes" />
            <div class="flex justify-end gap-3">
              <AppButton variant="secondary" icon="fa-solid fa-user-plus" @click="recommencer">
                Ajouter un autre
              </AppButton>
              <AppButton @click="emit('fermer')">Fermer</AppButton>
            </div>
          </div>

          <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="soumettre">
            <InfoBanner v-if="erreurGenerale" variant="error" :message="erreurGenerale" />

            <!-- Étape 1 : l'adresse -->
            <FormField
              v-if="!statut"
              label="Adresse e-mail"
              required
              :error="erreur('email')"
              hint="EduHub vérifie d'abord si cette personne a déjà un compte."
            >
              <TextInput v-model="form.email" v-bind="champ('email')" type="email" placeholder="awa.diop@exemple.sn" :disabled="chargement" />
            </FormField>

            <!-- Étape 2 : l'adresse vérifiée, puis ce qui reste à saisir -->
            <template v-else>
              <div class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-['Plus_Jakarta_Sans'] text-sm">
                <span class="truncate text-gray-900">{{ form.email.trim() }}</span>
                <button type="button" class="shrink-0 text-xs font-semibold text-indigo-600 hover:underline" :disabled="chargement" @click="modifierEmail">
                  Modifier
                </button>
              </div>

              <template v-if="nouveauCompte">
                <p class="font-['Plus_Jakarta_Sans'] text-xs text-zinc-500">
                  Aucun compte EduHub pour cette adresse : il sera créé et recevra un lien d'activation.
                </p>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Prénom" required :error="erreur('prenom')">
                    <TextInput v-model="form.prenom" v-bind="champ('prenom')" maxlength="100" placeholder="Awa" :disabled="chargement" />
                  </FormField>
                  <FormField label="Nom" required :error="erreur('nom')">
                    <TextInput v-model="form.nom" v-bind="champ('nom')" maxlength="100" placeholder="Diop" :disabled="chargement" />
                  </FormField>
                </div>

                <FormField label="Genre" hint="Facultatif : utilisé pour les statistiques femmes / hommes des rapports.">
                  <AppSelect
                    v-model="form.genre"
                    :options="GENRES"
                    placeholder="Non renseigné"
                    placeholder-selectable
                    :disabled="chargement"
                  />
                </FormField>

                <InfoBanner
                  v-if="role === 'APPRENANT'"
                  variant="info"
                  message="L'inscription dans une promotion se fait depuis la page de la promotion, sans attendre l'activation du compte."
                />
              </template>

              <InfoBanner v-else variant="info" :message="explication(form.email.trim())" />
            </template>

            <div class="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <AppButton type="button" variant="secondary" :disabled="chargement" @click="fermer">
                Annuler
              </AppButton>
              <AppButton type="submit" :loading="chargement">
                {{ libelleBouton }}
              </AppButton>
            </div>
          </form>
        </div>

      </div>
    </div>
  </Teleport>
</template>
