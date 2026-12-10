import type { Messages } from '../config';
import type { PartialMessages } from '../types';

/** French. Same keys as `en.ts`; any missing message falls back to English. */
export const fr: PartialMessages<Messages> = {
  common: {
    appName: 'Jobist',
    loading: 'Chargement…',
    language: 'Langue',
  },

  errors: {
    invalidCredentials: 'E-mail ou mot de passe incorrect.',
    wrongPassword: 'Mot de passe incorrect.',
    accountExists: 'Un compte existe déjà avec cet e-mail.',
    registrationClosed: 'Les inscriptions sont fermées sur cette instance.',
    tooManyRequests: 'Trop de tentatives. Attendez une minute et réessayez.',
    invalidVerificationToken: 'Ce lien est invalide ou a expiré. Inscrivez-vous à nouveau pour en recevoir un autre.',
    invalidData: 'Données invalides.',
    invalidContent: 'Certains champs sont invalides.',
    server: 'Erreur serveur ({status} {code}).',
    unreachable: 'Serveur injoignable.',
    unexpected: 'Erreur inattendue.',
  },

  landing: {
    nav: {
      label: 'Principale',
      features: 'Fonctionnalités',
      selfHosting: 'Auto-hébergement',
      extension: 'Extension',
    },
    openVault: 'Ouvrir le coffre',
    getExtension: 'Obtenir l’extension',
    hero: {
      title: 'Suivez votre recherche d’emploi, sans prise de tête.',
      lead: 'Ajoutez une annonce en un clic depuis HelloWork, LinkedIn ou Welcome to the Jungle, puis suivez chaque candidature de l’envoi à la réponse.',
    },
    features: {
      title: 'Tout ce qu’il faut, rien de superflu',
      list: {
        title: 'Une seule liste',
        text: 'Toutes les candidatures, avec leur statut, leur salaire et leurs remarques, depuis le premier signet jusqu’à l’offre signée.',
      },
      anySite: {
        title: 'Depuis n’importe quel site',
        text: 'L’extension de navigateur permet d’enregistrer une offre d’emploi en un clic et vous indique si vous avez déjà postulé.',
      },
      secure: {
        title: 'Vos données sécurisées',
        text: 'Chiffrées dans votre navigateur à l’aide d’une clé dérivée de votre mot de passe. Le serveur stocke vos données, mais ne peut pas les lire.',
      },
    },
    selfHosting: {
      title: 'Votre instance pour plus de souveraineté',
      text: 'Une image Docker, quelques variables d’environnement, et votre suivi tourne sur votre serveur, votre cluster ou un petit VPS.',
      commands: 'Commandes d’installation',
    },
    footer: {
      tagline: 'Jobist · Open source',
      github: 'GitHub',
      docs: 'Documentation',
    },
  },

  auth: {
    login: {
      title: 'Connexion',
      subtitle: 'Vos données sont déchiffrées dans ce navigateur, jamais sur le serveur.',
      submit: 'Se connecter',
      prompt: 'Pas encore de compte ?',
      switch: 'Créer un compte',
    },
    register: {
      title: 'Inscription',
      subtitle: 'Votre mot de passe ne quitte jamais votre navigateur : c’est lui qui chiffre vos données.',
      submit: 'S’inscrire',
      prompt: 'Déjà un compte ?',
      switch: 'Se connecter',
    },
    email: 'E-mail',
    password: 'Mot de passe',
    validation: {
      emailRequired: 'Saisissez votre adresse e-mail.',
      emailInvalid: 'Ceci ne ressemble pas à une adresse e-mail. Format attendu : nom@exemple.com.',
      emailTooLong: 'Cette adresse e-mail est trop longue (254 caractères au maximum).',
      passwordRules: 'Votre mot de passe doit :',
      passwordLength: 'Contenir au moins {min} caractères ({count}/{min})',
      passwordUppercase: 'Contenir une majuscule',
      passwordLowercase: 'Contenir une minuscule',
      passwordDigit: 'Contenir un chiffre',
      passwordSpecial: 'Contenir un caractère spécial (! @ # - …)',
      confirmRequired: 'Saisissez à nouveau votre mot de passe.',
      confirmMatch: 'Les mots de passe correspondent.',
      met: 'respectée',
      unmet: 'non respectée',
    },
    confirmPassword: 'Confirmer le mot de passe',
    showPassword: 'Afficher le mot de passe',
    hidePassword: 'Masquer le mot de passe',
    passwordMismatch: 'Les mots de passe ne correspondent pas.',
    deriving: 'Dérivation des clés…',
    recoveryKey: {
      created: 'Compte créé',
      createdAdmin: 'Compte créé (administrateur)',
      explanation:
        'Voici votre clé de récupération. Elle vous permet de retrouver vos données si vous oubliez votre mot de passe. Notez-la en lieu sûr : elle ne sera plus jamais affichée, et personne ne pourra la retrouver pour vous.',
      meanwhile:
        'En attendant, voici votre clé de récupération. Elle vous permet de retrouver vos données si vous oubliez votre mot de passe. Notez-la en lieu sûr : elle ne sera plus jamais affichée, et personne ne pourra la retrouver pour vous.',
      label: 'Clé de récupération',
      copy: 'Copier',
      copied: 'Copiée',
      confirm: 'J’ai noté ma clé de récupération en lieu sûr.',
      continue: 'Continuer',
    },
    checkEmail: {
      title: 'Consultez votre boîte de réception',
      text: 'Nous avons envoyé un lien à {email}. Ouvrez-le pour activer votre compte. (Si cette adresse a déjà un compte, vous recevrez à la place un e-mail qui vous le signale.)',
    },
    emailVerified: {
      title: 'E-mail confirmé',
      failed: 'Échec de l’activation',
      ready: 'Votre compte est prêt. Vous pouvez maintenant vous connecter.',
    },
    unlock: {
      title: 'Déverrouiller',
      text: 'Connecté en tant que {email}. Saisissez votre mot de passe pour déverrouiller vos données.',
      submit: 'Déverrouiller',
      notYou: 'Ce n’est pas vous ?',
    },
  },

  vault: {
    nav: {
      label: 'Coffre',
      applications: 'Candidatures',
      saved: 'Annonces sauvegardées',
      stats: 'Statistiques',
      settings: 'Paramètres',
    },
    status: {
      title: 'Coffre déverrouillé',
      text: 'Vos données sont chiffrées dans ce navigateur.',
    },
    lock: 'Verrouiller',
    logOut: 'Se déconnecter',
    comingSoon: 'Bientôt disponible.',
  },

  applications: {
    title: 'Mes candidatures',
    count: { zero: 'Aucune candidature suivie', one: '{count} candidature suivie', other: '{count} candidatures suivies' },
    savedTitle: 'Annonces sauvegardées',
    savedCount: { zero: 'Aucune annonce sauvegardée', one: '{count} annonce sauvegardée', other: '{count} annonces sauvegardées' },
    search: 'Rechercher une entreprise, un poste…',
    add: 'Ajouter une annonce',
    filters: 'Filtrer par statut',
    all: 'Toutes',
    loading: 'Chargement des candidatures…',
    empty: 'Rien pour l’instant. Ajoutez une première annonce pour commencer le suivi.',
    noMatch: 'Aucune candidature ne correspond à cette recherche.',
    undecryptable: 'Impossible de déchiffrer cette candidature.',
    columns: {
      company: 'Entreprise',
      status: 'Statut',
      position: 'Poste',
      url: 'URL',
      location: 'Localisation',
      salary: 'Salaire',
      appliedAt: 'Date de candidature',
    },
    form: {
      title: 'Ajouter une annonce',
      close: 'Fermer',
      cancel: 'Annuler',
      company: 'Entreprise',
      position: 'Poste',
      status: 'Statut',
      url: 'URL de l’annonce',
      location: 'Localisation',
      salary: 'Salaire',
      appliedAt: 'Date de candidature',
      notes: 'Notes',
      duplicate: 'Cette annonce est déjà enregistrée : {names}. Validez à nouveau pour l’ajouter quand même.',
      add: 'Ajouter',
      addAnyway: 'Ajouter quand même',
      saving: 'Enregistrement…',
    },
    status: {
      saved: 'Sauvegardée',
      applied: 'Postulé',
      interview: 'Entretien',
      offer: 'Offre',
      accepted: 'Acceptée',
      rejected: 'Refusé',
      withdrawn: 'Retirée',
    },
  },
};
