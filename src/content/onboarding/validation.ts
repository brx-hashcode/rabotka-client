export const validationMessages = {
  firstName: {
    min: "Minimum 2 caractères",
    max: "Maximum 50 caractères",
  },
  lastName: {
    min: "Minimum 2 caractères",
    max: "Maximum 50 caractères",
  },
  email: {
    invalid: "E-mail invalide",
  },
  phone: {
    required: "Numéro de téléphone requis",
    invalid: "Numéro de téléphone invalide pour le pays sélectionné",
  },
  directPhone: {
    // No `required` — the field is optional. Only the format is checked, and
    // only when something was actually typed.
    invalid: "Numéro de téléphone invalide pour le pays sélectionné",
    sameAsPhone: "Ce numéro est déjà votre numéro WhatsApp",
    /**
     * The WhatsApp number may be from anywhere — people sign up from the
     * diaspora. The direct line is the one somebody on the ground is expected
     * to CALL, so for now it has to be reachable locally.
     */
    notOffered:
      "Le numéro direct doit être d'un des pays proposés (Congo, RDC, Cameroun, Gabon, Bénin…)",
  },
  country: {
    required: "Sélectionnez un pays",
  },
  city: {
    required: "Sélectionnez une ville",
  },
  address: {
    min: "Adresse trop courte",
    max: "Adresse trop longue",
  },
  description: {
    min: "Minimum 5 caractères",
    max: "Maximum 500 caractères",
  },
  profileType: {
    required: "Sélectionnez un type de profil",
  },
  categoryId: {
    required: "Sélectionnez un domaine d'activité",
  },
  documentType: {
    required: "Sélectionnez un type de document",
  },
  kycDocument: {
    invalid: "Document invalide (PDF, JPG ou PNG, 5 Mo au plus)",
  },
  kycDocumentBack: {
    invalid: "Verso invalide (JPG ou PNG, 5 Mo au plus)",
    required: "Ajoutez le verso de votre document",
  },
  kycSelfie: {
    invalid: "Selfie invalide (JPG ou PNG, 5 Mo au plus)",
  },
} as const;
