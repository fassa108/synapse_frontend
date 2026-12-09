<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthBrandPanel from '../../components/auth/AuthBrandPanel.vue'
import { useAuthStore } from '../../stores/auth'
import {
  getInvitationPublique,
  accepterInvitation,
  refuserInvitation,
} from '../../services/invitations'

// Page ouverte depuis l'email d'invitation. Le lien suffit, comme pour
// l'activation : pas besoin d'être connecté pour répondre.

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const invitation = ref(null)
const chargement = ref(true)
const enCours = ref('') // 'accepter' | 'refuser' pendant l'envoi
const erreur = ref('')
const reponse = ref(null) // { accepte: bool, message }

const messageErreur = (e, defaut) =>
  e.response?.status === 429
    ? 'Trop de tentatives. Réessayez dans quelques minutes.'
    : e.response?.data?.detail ?? defaut

onMounted(async () => {
  try {
    invitation.value = await getInvitationPublique(route.params.token)
  } catch (e) {
    erreur.value = messageErreur(e, "Impossible d'afficher cette invitation.")
  } finally {
    chargement.value = false
  }
})

const repondre = async (accepte) => {
  enCours.value = accepte ? 'accepter' : 'refuser'
  erreur.value = ''
  try {
    const { detail } = accepte
      ? await accepterInvitation(route.params.token)
      : await refuserInvitation(route.params.token)
    reponse.value = { accepte, message: detail }
  } catch (e) {
    erreur.value = messageErreur(e, "Votre réponse n'a pas pu être enregistrée.")
  } finally {
    enCours.value = ''
  }
}

// La liste des organismes est lue à la connexion : une personne déjà
// connectée doit se reconnecter pour voir le nouvel organisme.
const allerALaConnexion = async () => {
  if (authStore.isAuthenticated) await authStore.seDeconnecter()
  router.push('/login')
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 lg:flex">
    <AuthBrandPanel />

    <main class="flex lg:min-h-screen flex-1 items-start lg:items-center justify-center px-6 py-10 sm:px-10 lg:px-16">
      <div class="w-full max-w-[576px]">

        <div class="mb-8">
          <h1 class="text-[30px] font-bold tracking-[-0.02em] text-slate-900 sm:text-[34px]">
            Invitation à rejoindre un organisme
          </h1>
        </div>

        <p v-if="chargement" class="text-sm text-slate-500">Chargement de l'invitation…</p>

        <!-- Réponse enregistrée -->
        <template v-else-if="reponse">
          <div
            class="mb-6 rounded-xl border px-4 py-3 text-sm"
            :class="reponse.accepte
              ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-white text-slate-600'"
          >
            {{ reponse.message }}
            <template v-if="reponse.accepte && authStore.isAuthenticated">
              Reconnectez-vous pour y accéder.
            </template>
          </div>
          <button
            type="button"
            class="flex h-12 w-full items-center justify-center rounded-xl bg-indigo-500 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
            @click="allerALaConnexion"
          >
            {{ authStore.isAuthenticated && reponse.accepte ? 'Se reconnecter' : 'Aller à la connexion' }}
          </button>
        </template>

        <!-- Invitation à traiter -->
        <template v-else-if="invitation">
          <section class="mb-6 rounded-xl border border-indigo-100 bg-white px-5 py-4">
            <p class="text-[15px] leading-6 text-slate-700">
              <strong class="text-slate-900">{{ invitation.organisme }}</strong>
              vous invite à le rejoindre en tant que
              <strong class="text-slate-900">{{ invitation.role_libelle.toLowerCase() }}</strong>.
            </p>
            <p class="mt-2 text-sm text-slate-500">
              Invitation adressée à {{ invitation.email }}, valable jusqu'au
              {{ new Date(invitation.date_expiration).toLocaleDateString('fr-FR') }}.
            </p>
            <p class="mt-2 text-sm text-slate-500">
              Si vous acceptez, vous retrouverez cet organisme avec vos autres espaces,
              avec le même compte et le même mot de passe.
            </p>
          </section>

          <div v-if="erreur" class="mb-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {{ erreur }}
          </div>

          <div class="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              :disabled="!!enCours"
              class="flex h-12 flex-1 items-center justify-center rounded-xl bg-indigo-500 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:opacity-60"
              @click="repondre(true)"
            >
              {{ enCours === 'accepter' ? 'Envoi…' : "Accepter l'invitation" }}
            </button>
            <button
              type="button"
              :disabled="!!enCours"
              class="flex h-12 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
              @click="repondre(false)"
            >
              {{ enCours === 'refuser' ? 'Envoi…' : 'Refuser' }}
            </button>
          </div>
        </template>

        <!-- Lien expiré, annulé ou déjà utilisé -->
        <template v-else>
          <div class="mb-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {{ erreur }}
          </div>
          <button
            type="button"
            class="font-semibold text-sm text-indigo-600 hover:underline"
            @click="router.push('/login')"
          >
            Aller à la connexion
          </button>
        </template>

      </div>
    </main>
  </div>
</template>
