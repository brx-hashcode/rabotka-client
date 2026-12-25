export const loginContent = {
  step1: {
    title: "Connexion",
    description:
      "Entrez votre numéro de téléphone. Vous recevrez un code sur WhatsApp.",

    placeholder: "Numéro de téléphone",
    submitButton: "Continuer",
    label: "Numéro de téléphone",
  },
  step2: {
    title: "Vérification",
    description:
      "Entrez le code à 6 chiffres reçu sur WhatsApp.",
    otpLabel: "Code de vérification",
    submitButton: "Vérifier",
    resendButton: "Renvoyer le code",
    pasteButton: "Coller le code",
    pasteEmpty: "Copiez d'abord le code dans WhatsApp, puis réessayez.",
  },
  step3: {
    title: "Connexion réussie",
    redirecting: "Ouverture de votre compte…",
  },
  error: {
    title: "Erreur de connexion",
    button: "Réessayer",
  },
  success: {
    title: "Connexion réussie",
    description: "Vous êtes connecté.",
    button: "Continuer",
  },
} as const;

export const validationMessages = {
  phone: {
    required: "Numéro de téléphone requis",
    invalid: "Numéro de téléphone invalide",
  },
  otp: {
    length: "Le code doit contenir 6 caractères",
    invalid: "Code invalide. Utilisez uniquement des chiffres et lettres",
  },
} as const;

export const toastMessages = {
  step1: {
    success: {
      title: "Code de vérification envoyé",
      description:
        "Vous allez le recevoir sur WhatsApp.",
    },
    error: {
      title: "Échec de l'envoi",
      description:
        "Le code n'a pas pu être envoyé. Réessayez.",
    },
  },

  step2: {
    success: {
      title: "Connexion réussie",
      description:
        "Vous êtes connecté.",
    },
    error: {
      title: "Code incorrect",
      description:
        "Ce code est incorrect ou a expiré. Réessayez.",
    },
  },

  resendOtp: {
    success: {
      title: "Code renvoyé",
      description: "Vous allez recevoir un nouveau code sur WhatsApp.",
    },
    error: {
      title: "Échec de l'envoi",
      description:
        "Le code n'a pas pu être renvoyé. Réessayez plus tard.",
    },
  },
} as const;
