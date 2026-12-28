import type { PartialMessages } from '@jobist/i18n';
import type { Messages } from '../config';

/** French. Same words as the web app's (apps/web/src/i18n/locales/fr.ts). */
export const fr: PartialMessages<Messages> = {
  common: {
    loading: 'Chargement…',
    language: 'Langue',
    logIn: 'Se connecter',
    logOut: 'Se déconnecter',
    lock: 'Verrouiller',
    password: 'Mot de passe',
    derivingKeys: 'Dérivation des clés…',
  },

  theme: {
    toDark: 'Passer en mode sombre',
    toLight: 'Passer en mode clair',
  },

  connect: {
    title: 'Connectez-vous à votre Jobist',
    text: 'L’adresse de votre serveur Jobist : jobist.org, ou le vôtre. L’extension n’obtient l’accès qu’à ce site.',
    server: 'Serveur',
    submit: 'Continuer',
    busy: 'Connexion…',
  },

  login: {
    server: 'à {server}',
    email: 'E-mail',
    otherServer: 'Utiliser un autre serveur',
  },

  unlock: {
    title: 'Déverrouiller',
    account: '{email} sur {server}',
  },

  vault: {
    open: 'Ouvrir le coffre',
    noPosting: 'Ouvrez une annonce pour la sauvegarder.',
    reading: 'Lecture de la page…',
    alreadySaved: 'Déjà dans votre coffre',
    saveAnother: 'Sauvegarder une autre candidature',
  },

  save: {
    company: 'Entreprise',
    position: 'Poste',
    location: 'Localisation',
    salary: 'Salaire',
    status: 'Statut',
    appliedAt: 'Date de candidature',
    description: 'Description',
    notes: 'Notes',
    descriptionFound: {
      one: 'La description de l’annonce est aussi sauvegardée ({count} caractère).',
      other: 'La description de l’annonce est aussi sauvegardée ({count} caractères).',
    },
    missing: 'Introuvable sur cette page.',
    missingDescription: 'Introuvable sur cette page : copiez-la depuis l’annonce et collez-la ici.',
    incomplete: 'Pas encore sauvegardée : cette page ne donne pas tout. Vérifiez les champs, puis sauvegardez.',
    submit: 'Sauvegarder cette annonce',
    again: 'Sauvegarder à nouveau',
    busy: 'Sauvegarde…',
    done: 'Sauvegardée dans votre coffre.',
  },

  calendar: {
    pick: 'Choisir une date',
    previous: 'Mois précédent',
    next: 'Mois suivant',
    today: 'Aujourd’hui',
    clear: 'Effacer',
  },

  update: {
    appliedOn: 'Candidature du {date}',
    edit: 'Modifier',
    cancel: 'Annuler',
    submit: 'Enregistrer',
    busy: 'Enregistrement…',
    done: 'Modifications enregistrées.',
    newerVersion: 'Enregistrée par une version plus récente de Jobist : mettez l’extension à jour pour la modifier.',
  },

  statuses: {
    saved: 'Sauvegardée',
    applied: 'Postulée',
    interview: 'Entretien',
    offer: 'Offre',
    accepted: 'Acceptée',
    rejected: 'Refusée',
    withdrawn: 'Retirée',
  },

  errors: {
    vault: {
      invalid_server_url: 'Entrez l’adresse de votre serveur Jobist, par exemple jobist.example.com (HTTPS).',
      permission_denied: 'L’extension a besoin d’accéder à votre serveur pour le joindre.',
      not_a_jobist_server: 'Aucun serveur Jobist ne répond à cette adresse.',
      server_unreachable:
        'Rien ne répond à cette adresse. Vérifiez-la, et si elle commence par http:// ou https:// (en local, c’est en général http://localhost:8080).',
      not_connected: 'Choisissez d’abord votre serveur Jobist.',
      not_logged_in: 'Connectez-vous d’abord.',
      locked: 'Le coffre est verrouillé.',
      wrong_password: 'Mot de passe incorrect.',
      logged_out: 'Ce navigateur a été déconnecté. Connectez-vous à nouveau.',
    },
    invalidCredentials: 'E-mail ou mot de passe incorrect.',
    tooManyRequests: 'Trop de tentatives. Attendez une minute et réessayez.',
    revisionConflict: 'Cette candidature a été modifiée ailleurs. Fermez puis rouvrez l’extension pour récupérer la dernière version.',
    server: 'Erreur serveur ({status} {code}).',
    contentTooLarge: 'Cette candidature est trop volumineuse pour être enregistrée : raccourcissez la description ou les notes.',
    unreachable: 'Serveur injoignable.',
    unexpected: 'Erreur inattendue.',
    unexpectedDetail: 'Erreur inattendue : {message}',
  },
};
