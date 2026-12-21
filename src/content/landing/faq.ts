export const faqContent = {
  title: "Questions fréquentes",
  description: "Les questions qu'on nous pose le plus.",

  items: [
    {
      question: "Comment fonctionne Rabotka ?",
      answer:
        "Tout se passe sur WhatsApp. Les recruteurs publient une mission et reçoivent des candidatures. Les travailleurs parcourent les offres, reçoivent celles qui leur correspondent et postulent. Quand une candidature est acceptée, chacun obtient le contact de l'autre et vous vous organisez directement.",
    },
    {
      question: "Rabotka est-il gratuit ?",
      answer:
        "S'inscrire, publier une offre, voir les missions et postuler : c'est gratuit. Rabotka ne prend aucune commission sur la mission. Seul l'accès au contact est payant, et selon votre pays, un crédit de bienvenue peut couvrir le premier.",
    },
    {
      question: "Comment contacter un travailleur ou un recruteur ?",
      answer:
        "Quand une candidature est acceptée, vous recevez tous les deux un message WhatsApp. Chacun paie l'accès au contact de l'autre, avec son portefeuille ou par Mobile Money (MTN ou Airtel). Si l'autre ne confirme pas, vous êtes remboursé sur votre portefeuille.",
    },
    {
      question: "Comment Rabotka garantit-il la confiance ?",
      answer:
        "Notre équipe vérifie la pièce d'identité et le selfie de chaque profil, qui affiche ensuite un badge. Chaque profil a aussi un score de fiabilité, visible avant tout engagement : il suit les missions terminées et les notes de 1 à 5 étoiles données après chaque mission.",
    },
    {
      question: "Quelles missions puis-je trouver sur Rabotka ?",
      answer:
        "Ménage, cours à domicile, coiffure, réparations, jardinage, et bien d'autres. Et pour un emploi en entreprise, les offres sont sur www.rabotka.work/job-board, où vous postulez avec votre CV, sans compte.",
    },
  ],
} as const;

type FaqContent = {
  items: ReadonlyArray<{ question: string; answer: string }>;
};

/**
 * Builds a schema.org FAQPage object from the on-page questions so the
 * structured data can never drift from what visitors actually read. Mirrors
 * buildHowToSchema in ./how-it-works.ts.
 */
export function buildFaqSchema(faq: FaqContent, id: string) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": id,
    mainEntity: faq.items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export const faqSchema = buildFaqSchema(faqContent, "https://rabotka.work/#faq");
