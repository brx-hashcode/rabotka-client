import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Seo } from "@/hooks/use-seo";
import { cn } from "@/lib/utils";
import { usePublicContact } from "@/hooks/use-public-contact";
import { CodeSampleTabs } from "@/features/oauth/components/code-sample-tabs";
import { CopyButton } from "@/features/oauth/components/copy-button";
import { CODE_SAMPLES } from "@/content/oauth/code-samples";
import { IDENTITY_CHECK_CODE_SAMPLES } from "@/content/identity-check/code-samples";
import {
  OTP_CODE_SAMPLES,
  WORKERS_CODE_SAMPLES,
} from "@/content/partner-api/code-samples";
import type { PublicContactInfo } from "@/lib/api/system-config-controller";

/**
 * The production issuer, written out rather than derived.
 *
 * `config.apiUrl` is the relative `/api/v1` this SPA proxies through, which
 * says nothing about the API's own host — and partners integrate against
 * production regardless of which environment they happen to be reading this
 * page on. Must match `OIDC_ISSUER` in the backend; changing one without the
 * other hands developers a discovery URL that does not resolve.
 */
const ISSUER = "https://api.rabotka.work";

/**
 * The sidebar, and the anchor of every section, from one list.
 *
 * Labels are shorter than the headings they point at: a heading can afford to
 * be a full sentence ("phone_number_verified n'est pas rabotka_verified"), a
 * 200px rail cannot.
 */
const SECTIONS = [
  { id: "apercu", label: "Vue d'ensemble", group: "start" },
  { id: "authentification", label: "Authentification", group: "start" },
  { id: "erreurs-communes", label: "Erreurs et quotas", group: "start" },
  { id: "reference", label: "Référence des endpoints", group: "start" },
  { id: "en-bref", label: "Présentation", group: "login" },
  { id: "identifiants", label: "Identifiants client", group: "login" },
  { id: "sandbox", label: "Environnement de test", group: "login" },
  { id: "redirect-uris", label: "Redirect URIs", group: "login" },
  { id: "deroule", label: "Flux d'autorisation", group: "login" },
  { id: "jetons", label: "ID token", group: "login" },
  { id: "sans-bibliotheque", label: "Sans bibliothèque OIDC", group: "login" },
  { id: "exemple", label: "Exemple complet", group: "login" },
  { id: "verification", label: "Numéro vérifié et KYC", group: "login" },
  { id: "sub", label: "Identifiant sub", group: "login" },
  { id: "absences", label: "Limitations", group: "login" },
  { id: "popup", label: "Popup ou redirection", group: "login" },
  { id: "verification-identite", label: "Présentation", group: "identity" },
  { id: "ic-acces", label: "Activation", group: "identity" },
  { id: "ic-creer", label: "Créer une vérification", group: "identity" },
  { id: "ic-statuts", label: "Statuts", group: "identity" },
  { id: "ic-resultat", label: "Objet résultat", group: "identity" },
  { id: "ic-webhooks", label: "Webhooks", group: "identity" },
  { id: "ic-exemple", label: "Exemple complet", group: "identity" },
  { id: "ic-sandbox", label: "Sandbox", group: "identity" },
  { id: "ic-erreurs", label: "Erreurs et quotas", group: "identity" },
  { id: "otp", label: "Présentation", group: "otp" },
  { id: "otp-envoyer", label: "Envoyer un code", group: "otp" },
  { id: "otp-verifier", label: "Vérifier un code", group: "otp" },
  { id: "otp-exemple", label: "Exemple complet", group: "otp" },
  { id: "otp-erreurs", label: "Sandbox, erreurs et quotas", group: "otp" },
  { id: "travailleurs", label: "Présentation", group: "workers" },
  { id: "tr-metiers", label: "Catégories", group: "workers" },
  { id: "tr-lister", label: "Lister les travailleurs", group: "workers" },
  { id: "tr-profil", label: "Profil d'un travailleur", group: "workers" },
  { id: "tr-contact", label: "Révéler un contact", group: "workers" },
  { id: "tr-exemple", label: "Exemple complet", group: "workers" },
  { id: "tr-erreurs", label: "Sandbox, erreurs et quotas", group: "workers" },
  { id: "facturation", label: "Tarification", group: "billing" },
  { id: "solde", label: "Solde", group: "billing" },
  { id: "recharger", label: "Recharge", group: "billing" },
  { id: "solde-insuffisant", label: "Solde insuffisant", group: "billing" },
  { id: "contact", label: "Nous écrire", group: "other" },
] as const;

/** The rail's group headings, in page order. `null` renders no heading. */
const GROUPS = [
  { id: "start", label: "Démarrer" },
  { id: "login", label: "Connexion avec Rabotka" },
  { id: "identity", label: "Vérification d'identité" },
  { id: "otp", label: "Codes OTP" },
  { id: "workers", label: "Annuaire des travailleurs" },
  { id: "billing", label: "Solde et facturation" },
  { id: "other", label: null },
] as const;

const SECTION_IDS = SECTIONS.map((section) => section.id);

type SectionId = (typeof SECTIONS)[number]["id"];

/**
 * The section on screen, kept in `?section=` so a section can be linked to,
 * bookmarked and reached with the back button. Only that section renders.
 */
const sectionParser = parseAsStringLiteral(SECTION_IDS)
  .withDefault("apercu")
  .withOptions({ history: "push" });

type SectionNav = { active: SectionId; go: (id: SectionId) => void };

const SectionContext = createContext<SectionNav>({
  active: "apercu",
  go: () => undefined,
});

function isSectionId(value: string): value is SectionId {
  return (SECTION_IDS as readonly string[]).includes(value);
}

/**
 * The rail. Hidden below `lg` — on a narrow screen it would push the prose into
 * a column too thin for code samples, and the page is short enough to scroll.
 */
function TableOfContents() {
  const { active: activeId, go } = useContext(SectionContext);
  const activeGroup = groupOf(activeId);
  const [openGroup, setOpenGroup] = useState<string | null>(activeGroup);

  // Opening a section from elsewhere (a link, previous/next, the back button)
  // opens its group. A click can still close or open any group.
  useEffect(() => {
    setOpenGroup(activeGroup);
  }, [activeGroup]);

  return (

    <aside className="hidden w-56 shrink-0 lg:block">
      <nav
        aria-label="Sommaire"
        // `-mx-2.5` hangs each item's own padding outside the column, so the
        // TEXT lines up with the container edge — and therefore with the logo
        // in the header — while the active item's tint still extends past it.
        // Without it the whole rail reads as indented by 10px against
        // everything else on the page.
        className="sticky top-28 -mx-2.5 max-h-[calc(100svh-9rem)] overflow-y-auto"
      >
        {/*
          `px-2.5` matches the padding on each link, so the heading and the item
          labels share a left edge. Without it the links sit 10px further in
          than the word above them, which reads as a misalignment rather than as
          indentation.
        */}
        <p className="text-muted-foreground mb-3 px-2.5 text-xs font-semibold">
          Sommaire
        </p>
        {GROUPS.map((group) => {
          const items = SECTIONS.filter(
            (section) => section.group === group.id,
          );
          // An unlabelled group (the closing "Nous écrire") is always shown.
          const collapsible = group.label !== null;
          const isOpen = !collapsible || openGroup === group.id;
          const panelId = `sommaire-${group.id}`;

          return (

            <div key={group.id} className="mb-2">
              {collapsible && (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenGroup(isOpen ? null : group.id)}
                  className="text-foreground hover:bg-muted flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-semibold transition-colors"
                >
                  {group.label}
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "text-muted-foreground size-3.5 shrink-0 transition-transform",
                      isOpen && "rotate-180",
                    )}
                  />
                </button>
              )}
              {isOpen && (
                <ul
                  id={panelId}
                  // Indented under its heading so the items read as its
                  // children; the unlabelled group has no heading to sit under.
                  className={cn("space-y-1", collapsible && "mt-1 pl-3")}
                >
                  {items.map((section) => {
                    const isActive = section.id === activeId;
                    return (
                      <li key={section.id}>
                        <a
                          href={`?section=${section.id}`}
                          onClick={(event) => {
                            event.preventDefault();
                            go(section.id);
                          }}
                          aria-current={isActive ? "page" : undefined}
                          className={cn(
                            "block rounded-md px-2.5 py-1.5 text-sm leading-snug transition-colors",
                            isActive
                              ? // The same pair the domain badges use: dark brown on
                                // warm sand. `bg-primary/10 text-primary` was green on
                                // green — around 2:1 contrast, below the 4.5:1 WCAG AA
                                // needs for body text, and tiring to read besides.
                                "bg-secondary text-secondary-foreground font-medium"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted",
                          )}
                        >
                          {section.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

/**
 * The public integration guide for "Login with Rabotka".
 *
 * The API's discovery document points at this URL as `service_documentation`,
 * so it is part of the protocol surface rather than marketing — a developer
 * lands here from their OIDC client's metadata.
 *
 * Written to be skimmed in that order: the discovery URL first, because a
 * conforming client needs nothing else; then the handful of things that
 * genuinely cause support tickets. The full reference lives alongside the code
 * in `rabotka-backend/docs/login-with-rabotka.md`; this page is the part a
 * partner needs before they have talked to anyone.
 */
export default function DevelopersApiDocumentation() {
  const [section, setSection] = useQueryState("section", sectionParser);

  const go = useCallback(
    (id: SectionId) => {
      void setSection(id);
      globalThis.scrollTo({ top: 0 });
    },
    [setSection],
  );

  // Links written before sections had their own URL used `#sandbox`; open
  // the section they name instead of the default one.
  useEffect(() => {
    const hash = globalThis.location.hash.slice(1);
    const hasParam = new URLSearchParams(globalThis.location.search).has(
      "section",
    );
    if (!hasParam && isSectionId(hash)) void setSection(hash);
    else globalThis.scrollTo(0, 0);
  }, [setSection]);

  const { data: contact } = usePublicContact();
  const contactEmail = (contact as PublicContactInfo | undefined)?.email;
  const group = GROUPS.find((g) => g.id === groupOf(section));

  return (
    // `section-container` rather than a bespoke max-width: the header and the
    // footer both use it, so the rail lines up with the logo above it instead
    // of starting at an unexplained offset.
    <SectionContext.Provider value={{ active: section, go }}>
    <div className="section-container flex gap-12 pb-20 pt-24 lg:pt-28">
      <Seo
        title="Documentation développeur Rabotka"
        description="Intégrez « Connexion avec Rabotka » (OpenID Connect), la vérification d'identité, les codes OTP par WhatsApp et l'annuaire des travailleurs Rabotka. Services payés sur un solde prépayé, rechargé par mobile money."
        canonical="/developers/api-documentation"
      />

      <TableOfContents />

      <article className="min-w-0 max-w-3xl flex-1">
        <span className="text-muted-foreground text-xs font-medium">
          Documentation développeur
        </span>

        <h1 className="mt-2 text-3xl font-bold">
          {group?.label ?? "Nous écrire"}
        </h1>

        <MobileSectionPicker />

        {section === "apercu" && (
          <p className="text-muted-foreground mt-4 leading-relaxed">
            L'API Rabotka expose quatre services :{" "}
            <strong className="text-foreground">
              connexion OpenID Connect, vérification d'identité, codes OTP et
              annuaire des travailleurs
            </strong>
            . Tous s'authentifient avec les mêmes identifiants client et sont
            débités d'un solde prépayé unique par application.
          </p>
        )}

        {section === "en-bref" && (
          <p className="text-muted-foreground mt-4 leading-relaxed">
            Fournisseur d'identité OpenID Connect. En plus des claims
            standards, l'ID token porte{" "}
            <strong className="text-foreground">
              le statut KYC de l'utilisateur
            </strong>{" "}
            (<Mono>rabotka_verified</Mono>) : pièce d'identité officielle et
            selfie contrôlés manuellement par un administrateur Rabotka.
          </p>
        )}

      <Section
        id="apercu"
        title="Vue d'ensemble"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <ServiceCard
            to="en-bref"
            title="Connexion avec Rabotka"
            where="Navigateur + serveur"
            cost="Facturé par échange de code"
          >
            OpenID Connect (Authorization Code + PKCE). ID token avec claims
            de profil et statut KYC.
          </ServiceCard>
          <ServiceCard
            to="verification-identite"
            title="Vérification d'identité"
            where="Serveur à serveur"
            cost="Facturé par vérification créée"
          >
            Rapprochement d'un numéro et d'un nom avec un profil KYC, après
            consentement WhatsApp. Résultat par webhook signé.
          </ServiceCard>
          <ServiceCard
            to="otp"
            title="Codes OTP"
            where="Serveur à serveur"
            cost="Facturé par code envoyé"
          >
            Envoi d'un code à usage unique par WhatsApp et vérification côté
            serveur. Le code n'est jamais exposé.
          </ServiceCard>
          <ServiceCard
            to="travailleurs"
            title="Annuaire des travailleurs"
            where="Serveur à serveur"
            cost="Facturé une fois par contact"
          >
            Recherche de travailleurs par catégorie et localisation, profil
            public, puis révélation du contact.
          </ServiceCard>
        </div>

        <p className="text-foreground font-medium">Mise en route</p>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            Obtenez des{" "}
            <SectionLink to="identifiants">identifiants client</SectionLink>{" "}
            de production et de sandbox, avec la liste des services à activer.
          </li>
          <li>
            Développez contre la{" "}
            <SectionLink to="sandbox">sandbox</SectionLink> : mêmes endpoints,
            aucune facturation, aucun message envoyé.
          </li>
          <li>
            Basculez sur les identifiants de production et{" "}
            <SectionLink to="recharger">créditez le solde</SectionLink> par
            mobile money.
          </li>
          <li>
            Supervisez le <SectionLink to="solde">solde</SectionLink> : un
            solde insuffisant bloque les appels facturés.
          </li>
        </ol>

        <FieldTable
          head={["Paramètre", "Valeur"]}
          plainKeys
          rows={[
            ["URL de base", ISSUER],
            ["Format", "JSON (application/json), UTF-8, en requête et en réponse."],
            ["Horodatages", "ISO 8601, UTC, par exemple 2026-12-23T10:00:00.000Z."],
            ["Montants", "Entiers, en francs CFA (XAF)."],
            ["Authentification", "HTTP Basic avec client_id et client_secret, communs à tous les services."],
          ]}
        />
      </Section>

      <Section
        id="authentification"
        title="Authentification"
      >
        <p>
          Chaque application dispose d'un <Mono>client_id</Mono> (public) et
          d'un <Mono>client_secret</Mono> (confidentiel, côté serveur
          uniquement).
        </p>

        <p className="text-foreground font-medium">
          Appels serveur à serveur
        </p>
        <p>
          Les endpoints de vérification d'identité, d'OTP, d'annuaire et de
          solde exigent une authentification HTTP Basic : en-tête{" "}
          <Mono>Authorization: Basic</Mono> suivi de{" "}
          <Mono>base64(client_id:client_secret)</Mono>. Les identifiants ne
          sont pas acceptés dans le corps de la requête.
        </p>
        <Code>{`curl -s ${ISSUER}/api/v1/partner/balance \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET"

# Ce que curl envoie :
Authorization: Basic base64("VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET")`}</Code>
        <Code>{`// Node.js
const auth = "Basic " + Buffer
  .from(\`\${process.env.RABOTKA_CLIENT_ID}:\${process.env.RABOTKA_CLIENT_SECRET}\`)
  .toString("base64");

await fetch("${ISSUER}/api/v1/partner/balance", {
  headers: { authorization: auth },
});`}</Code>

        <p className="text-foreground font-medium">Connexion OpenID Connect</p>
        <p>
          L'autorisation passe par le navigateur de l'utilisateur. Seul
          l'échange du code à <Mono>/oauth/token</Mono> est authentifié, par{" "}
          <Mono>client_secret_basic</Mono> (recommandé) ou{" "}
          <Mono>client_secret_post</Mono>. Voir{" "}
          <SectionLink to="deroule">Flux Authorization Code + PKCE</SectionLink>.
        </p>

        <Callout>
          Le <Mono>client_secret</Mono> ne doit figurer ni dans un client web
          ou mobile, ni dans un dépôt de code : il autorise des appels
          facturés sur votre solde. En cas de fuite,{" "}
          <SectionLink to="contact">demandez une rotation</SectionLink> ;
          l'ancien secret est alors révoqué.
        </Callout>
      </Section>

      <Section
        id="erreurs-communes"
        title="Erreurs, idempotence et quotas"
      >
        <p>
          Toute erreur renvoie un code HTTP 4xx ou 5xx et un corps JSON au
          format OAuth 2.0 :
        </p>
        <Code>{`{
  "error": "insufficient_balance",
  "error_description": "Insufficient balance: sending a code costs 25 FCFA. …"
}`}</Code>
        <p>
          <Mono>error</Mono> est un code machine stable, à utiliser dans votre
          logique de traitement. <Mono>error_description</Mono> est un message
          en anglais destiné aux développeurs ; son texte peut évoluer et ne
          doit pas être affiché aux utilisateurs finaux.
        </p>
        <FieldTable
          head={["HTTP", "error", "Signification"]}
          rows={[
            ["400", "invalid_request", "Paramètre absent ou invalide ; error_description précise lequel. Ne pas réessayer sans corriger."],
            ["401", "invalid_client", "Identifiants absents ou invalides, ou application suspendue."],
            ["402", "insufficient_balance", "Solde insuffisant pour l'appel. Aucun effet de bord ; réessayer après recharge."],
            ["403", "service_not_enabled", "Service non activé pour l'application. Pour la vérification d'identité : identity_check_not_enabled."],
            ["404", "not_found", "Ressource inexistante ou appartenant à une autre application."],
            ["409", "idempotency_conflict", "Idempotency-Key déjà associée à une requête différente."],
            ["429", "rate_limited", "Quota dépassé. Réessayer avec backoff."],
            ["5xx", "server_error", "Erreur côté Rabotka. Réessayer avec backoff."],
          ]}
        />
        <p>
          Les codes propres à chaque service sont listés dans sa section
          « Erreurs et quotas ».
        </p>

        <p className="text-foreground font-medium">Idempotence</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <Mono>POST /identity-checks</Mono> et{" "}
            <Mono>POST /partner/otp</Mono> acceptent l'en-tête{" "}
            <Mono>Idempotency-Key</Mono>. Une requête rejouée avec la même clé
            renvoie la réponse d'origine, sans nouvel envoi ni nouvelle
            facturation. Utilisez une clé unique par opération métier.
          </li>
          <li>
            <Mono>POST /partner/workers/{"{id}"}/contact</Mono> est idempotent
            par nature : un contact n'est facturé qu'une fois par application.
            Un lien de recharge non payé n'a aucun coût.
          </li>
          <li>
            Réessayez les réponses <Mono>429</Mono> et <Mono>5xx</Mono> avec un
            backoff exponentiel (1 s, 2 s, 4 s…). Les autres <Mono>4xx</Mono>{" "}
            sont déterministes : ne les rejouez pas sans modifier la requête.
          </li>
        </ul>

        <p className="text-foreground font-medium">Quotas par application</p>
        <p>
          Les quotas sont comptés par <Mono>client_id</Mono>, en plus d'une
          limite globale par adresse IP. Une requête dont l'authentification
          échoue n'est pas décomptée du quota de l'application.
        </p>
        <FieldTable
          head={["Endpoint", "Quota"]}
          rows={[
            ["POST /identity-checks", "30 requêtes/min."],
            ["GET /identity-checks/{id}", "120 requêtes/min."],
            ["POST /partner/otp", "60 codes/min ; limites par numéro, voir OTP."],
            ["POST /partner/otp/verify", "120 requêtes/min."],
            ["GET /partner/categories, GET /partner/workers", "60 requêtes/min."],
            ["GET /partner/workers/{id}", "120 requêtes/min."],
            ["POST /partner/workers/{id}/contact", "60 requêtes/min."],
            ["GET /partner/balance, GET /partner/top-ups/{id}", "60 requêtes/min."],
            ["POST /partner/top-ups", "10 requêtes/min."],
          ]}
        />
        <p>
          Toutes les réponses portent <Mono>Cache-Control: no-store</Mono> :
          ne les mettez pas en cache côté proxy ou navigateur.
        </p>
      </Section>

      <Section
        id="reference"
        title="Référence des endpoints"
      >
        <p>
          Chemins relatifs à <Mono>{ISSUER}</Mono>. Le libellé renvoie à la
          documentation de l'endpoint.
        </p>
        <EndpointTable
          rows={[
            { group: "Connexion avec Rabotka" },
            { method: "GET", path: "/.well-known/openid-configuration", label: "Configuration OIDC", to: "en-bref", cost: "free" },
            { method: "GET", path: "/api/v1/oauth/authorize", label: "Autorisation", to: "deroule", cost: "free" },
            { method: "POST", path: "/api/v1/oauth/token", label: "Échange du code", to: "sans-bibliotheque", cost: "login" },
            { method: "GET", path: "/api/v1/oauth/userinfo", label: "UserInfo", to: "jetons", cost: "free" },
            { group: "Vérification d'identité" },
            { method: "POST", path: "/api/v1/identity-checks", label: "Créer une vérification", to: "ic-creer", cost: "kyc" },
            { method: "GET", path: "/api/v1/identity-checks/{id}", label: "Lire une vérification", to: "ic-resultat", cost: "free" },
            { group: "Codes OTP" },
            { method: "POST", path: "/api/v1/partner/otp", label: "Envoyer un code", to: "otp-envoyer", cost: "otp" },
            { method: "POST", path: "/api/v1/partner/otp/verify", label: "Vérifier un code", to: "otp-verifier", cost: "free" },
            { group: "Annuaire des travailleurs" },
            { method: "GET", path: "/api/v1/partner/categories", label: "Lister les catégories", to: "tr-metiers", cost: "free" },
            { method: "GET", path: "/api/v1/partner/workers", label: "Lister les travailleurs", to: "tr-lister", cost: "free" },
            { method: "GET", path: "/api/v1/partner/workers/{id}", label: "Profil d'un travailleur", to: "tr-profil", cost: "free" },
            { method: "POST", path: "/api/v1/partner/workers/{id}/contact", label: "Révéler un contact", to: "tr-contact", cost: "worker_contact" },
            { group: "Solde et facturation" },
            { method: "GET", path: "/api/v1/partner/balance", label: "Solde et tarifs", to: "solde", cost: "free" },
            { method: "POST", path: "/api/v1/partner/top-ups", label: "Créer une recharge", to: "recharger", cost: "free" },
            { method: "GET", path: "/api/v1/partner/top-ups/{id}", label: "Statut d'une recharge", to: "recharger", cost: "free" },
          ]}
        />
        <p>
          « Payant » indique le service débité ; le tarif applicable à votre
          application est renvoyé par{" "}
          <SectionLink to="solde">GET /partner/balance</SectionLink>.
        </p>
      </Section>

      <Section
        id="en-bref"
        title="Présentation"
      >
        <p>
          Rabotka implémente OpenID Connect Core (OAuth 2.1, Authorization Code
          + PKCE). Aucune intégration spécifique n'est nécessaire : configurez
          votre bibliothèque OIDC avec le document de découverte
        </p>
        <Code>{`${ISSUER}/.well-known/openid-configuration`}</Code>
        <p>
          Compatibilité vérifiée avec <Mono>openid-client</Mono> (Node),
          NextAuth/Auth.js, Passport, <Mono>expo-auth-session</Mono> et Spring
          Security.
        </p>
      </Section>

      <Section
        id="identifiants"
        title="Identifiants client"
      >
        <p>
          L'enregistrement d'une application est effectué par un
          administrateur Rabotka ; il n'existe pas d'enregistrement dynamique
          de client. Transmettez :
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>le nom et la description de l'application (affichés sur l'écran de consentement) ;</li>
          <li>le logo ;</li>
          <li>les redirect URIs, si vous utilisez la connexion ;</li>
          <li>l'URL de webhook, si vous utilisez la vérification d'identité ;</li>
          <li>les services à activer (tableau ci-dessous).</li>
        </ul>
        <p>
          Vous recevez un <Mono>client_id</Mono> et un{" "}
          <Mono>client_secret</Mono>. Demandez en même temps une application{" "}
          <SectionLink to="sandbox">sandbox</SectionLink>, qui dispose de ses
          propres identifiants.
        </p>
        <FieldTable
          head={["Service", "Scope", "Description"]}
          plainKeys
          rows={[
            ["Connexion avec Rabotka", "openid", "Authentification OIDC ; ID token avec claims de profil et statut KYC."],
            ["Vérification d'identité", "rabotka:identity_check", "Rapprochement numéro + nom avec un profil KYC, après consentement WhatsApp."],
            ["Codes OTP", "rabotka:otp", "Envoi et vérification de codes à usage unique par WhatsApp."],
            ["Annuaire des travailleurs", "rabotka:workers", "Recherche de travailleurs par catégorie et révélation de contact."],
          ]}
        />
        <p>
          Une application limitée aux trois derniers services (serveur à
          serveur) ne nécessite aucune redirect URI. L'appel d'un service non
          activé renvoie <Mono>403 service_not_enabled</Mono>.
        </p>
        <p>
          Les appels facturés sont débités du{" "}
          <SectionLink to="facturation">solde prépayé</SectionLink> de
          l'application, alimenté par{" "}
          <SectionLink to="recharger">recharge mobile money</SectionLink>.
        </p>
        <Callout>
          Le <Mono>client_secret</Mono> n'est communiqué qu'une fois. Rabotka
          n'en conserve qu'un hash et ne peut pas le restituer ; en cas de
          perte, un nouveau secret est émis.
        </Callout>
      </Section>

      <Section
        id="sandbox"
        title="Environnement de test (sandbox)"
      >
        <p>
          Une application <strong className="text-foreground">sandbox</strong>{" "}
          possède ses propres <Mono>client_id</Mono> et{" "}
          <Mono>client_secret</Mono>. Elle n'authentifie que deux utilisateurs
          de test, avec un code fixe, sans envoi WhatsApp ni facturation.
        </p>

        <Code>{`+242 06 111 1111   →  rabotka_verified: true
+242 06 111 1112   →  rabotka_verified: false

Code de vérification : 111111`}</Code>

        <p>
          Les deux comptes ne diffèrent que par{" "}
          <Mono>rabotka_verified</Mono>. Testez les deux branches : voir{" "}
          <SectionLink to="verification">
            phone_number_verified et rabotka_verified
          </SectionLink>
          .
        </p>

        <p className="text-foreground font-medium">Même URL de base</p>
        <p>
          La sandbox partage l'issuer, le document de découverte et les
          endpoints de production (<Mono>{ISSUER}</Mono>) ; seul le{" "}
          <Mono>client_id</Mono> détermine le mode. PKCE, la signature des
          jetons et le JWKS (<Mono>/.well-known/jwks.json</Mono>) sont
          identiques : le passage en production ne requiert que le
          changement d'identifiants.
        </p>

        <p>
          La même application sandbox couvre les autres services, sans
          facturation ni envoi :{" "}
          <SectionLink to="ic-sandbox">vérification d'identité</SectionLink>,{" "}
          <SectionLink to="otp-erreurs">codes OTP</SectionLink> (code{" "}
          <Mono>111111</Mono>) et{" "}
          <SectionLink to="tr-erreurs">annuaire des travailleurs</SectionLink>{" "}
          (deux travailleurs fictifs).
        </p>

        <p className="text-foreground font-medium">Différences avec la production</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Seuls les deux numéros de test sont authentifiés ; tout autre
            numéro est traité comme sans compte. Inversement, ces numéros sont
            refusés par les applications de production.
          </li>
          <li>
            Le <Mono>sub</Mono> étant propre à chaque application, un
            utilisateur de test a un <Mono>sub</Mono> différent en sandbox et
            en production. N'importez pas ces comptes dans votre base de
            production.
          </li>
          <li>
            Aucun consentement n'est persisté : l'écran de consentement
            s'affiche à chaque autorisation. En production, il n'est présenté
            qu'à la première.
          </li>
          <li>Aucun appel n'est facturé, quel que soit le solde.</li>
          <li>
            Le mode sandbox est fixé à l'enregistrement et n'est pas
            modifiable : production et sandbox sont deux applications
            distinctes.
          </li>
        </ul>

        <Callout>
          Le code <Mono>111111</Mono> est public et n'est valide que pour ces
          deux numéros, sur une application sandbox.
        </Callout>
      </Section>

      <Section
        id="redirect-uris"
        title="Redirect URIs"
      >
        <p>
          Le paramètre <Mono>redirect_uri</Mono> est comparé caractère par
          caractère aux URI enregistrées : <Mono>https://vous.com/callback</Mono>{" "}
          et <Mono>https://vous.com/callback/</Mono> sont distinctes, de même
          que <Mono>http</Mono> et <Mono>https</Mono>. Les jokers ne sont pas
          pris en charge : une correspondance approximative permettrait de
          détourner le code d'autorisation vers un domaine tiers.
        </p>
        <p>
          Enregistrez chaque URI complète. Le schéma <Mono>http</Mono> n'est
          accepté que pour <Mono>localhost</Mono>.
        </p>
      </Section>

      <Section
        id="deroule"
        title="Flux Authorization Code + PKCE"
      >
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            Redirigez l'utilisateur vers <Mono>/oauth/authorize</Mono> avec{" "}
            <Mono>state</Mono>, <Mono>nonce</Mono> et{" "}
            <Mono>code_challenge</Mono> (PKCE, méthode <Mono>S256</Mono>,
            obligatoire pour tous les clients).
          </li>
          <li>
            L'utilisateur s'authentifie par numéro de téléphone et code
            WhatsApp, puis accorde ou refuse les scopes demandés. Avec une
            session Rabotka active, seul l'écran de consentement s'affiche.
          </li>
          <li>
            Rabotka redirige vers la <Mono>redirect_uri</Mono> avec{" "}
            <Mono>code</Mono> et <Mono>state</Mono>. Validez{" "}
            <Mono>state</Mono> avant tout traitement.
          </li>
          <li>
            <strong className="text-foreground">Côté serveur</strong>,
            échangez le code à <Mono>/oauth/token</Mono> avec le{" "}
            <Mono>code_verifier</Mono>. Le code d'autorisation expire après 60
            secondes et est à usage unique.
          </li>
        </ol>
        <p>
          Chaque échange de code réussi est facturé (service{" "}
          <Mono>login</Mono>). Si le solde est insuffisant,{" "}
          <Mono>/oauth/authorize</Mono> redirige immédiatement vers la{" "}
          <Mono>redirect_uri</Mono> avec{" "}
          <Mono>error=temporarily_unavailable</Mono> : voir{" "}
          <SectionLink to="solde-insuffisant">Solde insuffisant</SectionLink>.
        </p>
      </Section>

      <Section
        id="jetons"
        title="ID token"
      >
        <p>
          L'<Mono>id_token</Mono> est un JWT signé (RS256), valide une heure.
          Les clés publiques de vérification sont publiées au format JWKS à{" "}
          <Mono>/.well-known/jwks.json</Mono>. Claims retournés :
        </p>
        <Code>{`{
  "sub": "Xk9mP2vQ...",
  "given_name": "Amina",
  "family_name": "Nkemdirim",
  "phone_number": "+237690000000",
  "phone_number_verified": true,
  "rabotka_verified": true,
  "rabotka_verified_at": "2026-01-15T10:00:00.000Z"
}`}</Code>
      </Section>

      <Section
        id="sans-bibliotheque"
        title="Intégration sans bibliothèque OIDC"
      >
        <p>
          Le flux s'implémente avec un client HTTP et SHA-256, en trois
          étapes.
        </p>

        <p className="text-foreground font-medium">1. Préparer PKCE</p>
        <Code>{`code_verifier=$(openssl rand -base64 32 | tr -d '=+/' | cut -c1-43)
code_challenge=$(printf %s "$code_verifier" \\
  | openssl dgst -binary -sha256 \\
  | openssl base64 | tr '+/' '-_' | tr -d '=')`}</Code>
        <p>
          Stockez le <Mono>code_verifier</Mono> côté serveur, dans la session
          de l'utilisateur ; il ne doit pas transiter par le navigateur.
        </p>

        <p className="text-foreground font-medium">
          2. Requête d'autorisation (redirection navigateur)
        </p>
        <Code>{`${ISSUER}/api/v1/oauth/authorize
  ?client_id=VOTRE_CLIENT_ID
  &redirect_uri=https%3A%2F%2Fvous.com%2Fcallback
  &response_type=code
  &scope=openid%20profile%20phone%20rabotka%3Averification
  &state=UNE_VALEUR_ALEATOIRE
  &nonce=UNE_AUTRE_VALEUR
  &code_challenge=$code_challenge
  &code_challenge_method=S256`}</Code>

        <p className="text-foreground font-medium">
          3. Échange du code (serveur)
        </p>
        <Code>{`curl -s -X POST ${ISSUER}/api/v1/oauth/token \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET" \\
  -d grant_type=authorization_code \\
  -d code="$code" \\
  -d redirect_uri="https://vous.com/callback" \\
  -d code_verifier="$code_verifier"`}</Code>
        <p>
          La réponse contient <Mono>id_token</Mono> et{" "}
          <Mono>access_token</Mono>. Les claims se lisent dans le payload de
          l'<Mono>id_token</Mono> (segment central, base64url) ou via{" "}
          <Mono>/userinfo</Mono> :
        </p>
        <Code>{`curl -s ${ISSUER}/api/v1/oauth/userinfo \\
  -H "Authorization: Bearer $access_token"`}</Code>

        <Callout>
          <strong>Validation de la signature.</strong> OpenID Connect Core
          §3.1.3.7 permet de s'en dispenser lorsque l'<Mono>id_token</Mono>{" "}
          est reçu <em>directement</em> de l'endpoint <Mono>/token</Mono> via
          TLS. Dans tout autre cas (transmission à un autre service, cache,
          relais par un client), validez la signature avec{" "}
          <Mono>/.well-known/jwks.json</Mono>. Validez systématiquement{" "}
          <Mono>exp</Mono>, <Mono>aud</Mono> et <Mono>nonce</Mono>.
        </Callout>
      </Section>

      <Section
        id="exemple"
        title="Exemple complet"
      >
        <p>
          Intégration complète : initiation de l'autorisation, traitement du
          callback et création de l'utilisateur local.
        </p>

        <CodeSampleTabs samples={CODE_SAMPLES} />

        <p>
          Chaque exemple stocke le <Mono>code_verifier</Mono> en session
          serveur, valide <Mono>state</Mono> au callback, échange le code côté
          serveur et valide <Mono>aud</Mono> et <Mono>nonce</Mono> avant
          d'utiliser les claims.
        </p>
      </Section>

      <Section
        id="verification"
        title="phone_number_verified et rabotka_verified"
      >
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <Mono>phone_number_verified</Mono> vaut toujours{" "}
            <Mono>true</Mono> : un code WhatsApp a été délivré à ce numéro et
            saisi pendant l'authentification. Il atteste la possession du
            numéro, pas l'identité.
          </li>
          <li>
            <Mono>rabotka_verified</Mono> reflète la validation KYC manuelle
            d'une pièce d'identité officielle et d'un selfie par un
            administrateur Rabotka. <Mono>rabotka_verified_at</Mono> donne la
            date de cette validation.
          </li>
        </ul>
        <p>
          <Mono>phone_number_verified: true</Mono> avec{" "}
          <Mono>rabotka_verified: false</Mono> est l'état normal d'un compte
          récent. Votre intégration doit traiter les deux cas.
        </p>
      </Section>

      <Section
        id="sub"
        title="Identifiant utilisateur (sub)"
      >
        <p>
          Le <Mono>sub</Mono> est un identifiant pairwise (OpenID Connect Core
          §8.1) : stable pour votre application, différent pour chaque autre
          client, et non corrélable entre clients.
        </p>
        <p>
          Utilisez <Mono>sub</Mono> comme clé d'association avec vos comptes.
          N'utilisez pas <Mono>phone_number</Mono> : un numéro réattribué par
          l'opérateur fusionnerait deux comptes distincts.
        </p>
      </Section>

      <Section
        id="absences"
        title="Limitations"
      >
        <p>
          <strong className="text-foreground">
            Access token opaque.
          </strong>{" "}
          L'<Mono>access_token</Mono> n'est pas un JWT. Valide une heure, il
          sert uniquement à appeler <Mono>/userinfo</Mono> et peut être
          révoqué à tout moment. Les claims se lisent dans l'
          <Mono>id_token</Mono>.
        </p>
        <p>
          <strong className="text-foreground">
            Pas de refresh token.
          </strong>{" "}
          L'<Mono>id_token</Mono> sert à créer votre propre session ; aucun
          accès durable à Rabotka n'est délivré. Pour actualiser les claims,
          relancez <Mono>/authorize</Mono> : avec une session Rabotka active
          et un consentement existant, la redirection aboutit sans
          interaction.
        </p>
      </Section>

      <Section
        id="popup"
        title="Popup ou redirection pleine page"
      >
        <p>
          Le flux repose sur des redirections. En mode popup, votre page de
          callback détecte son contexte (<Mono>window.opener</Mono>), transmet
          le code à la fenêtre parente et se ferme. Rabotka n'émet aucun{" "}
          <Mono>postMessage</Mono>.
        </p>
        <p>
          La redirection pleine page est recommandée, notamment sur mobile où
          les popups sont fréquemment bloquées. Une implémentation popup doit
          conserver la redirection pleine page comme repli.
        </p>
      </Section>

      <Section
        id="verification-identite"
        title="Présentation"
      >
        <p>
          L'API rapproche un numéro WhatsApp et une identité déclarée (nom,
          pays, ville, type de pièce) du profil Rabotka associé, après
          consentement explicite de la personne sur WhatsApp.
        </p>
        <p>
          <strong className="text-foreground">
            Les données du profil ne sont jamais renvoyées.
          </strong>{" "}
          La réponse indique uniquement le degré de correspondance de chaque
          champ envoyé et le statut KYC.
        </p>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <Mono>POST /api/v1/identity-checks</Mono> → <Mono>202</Mono>,
            statut <Mono>pending_consent</Mono>.
          </li>
          <li>
            La personne accepte ou refuse dans l'application Rabotka ; la
            demande expire après 24 heures.
          </li>
          <li>
            Rabotka envoie le résultat signé (JWS) à votre URL de webhook. Il
            reste consultable via{" "}
            <Mono>GET /api/v1/identity-checks/{"{id}"}</Mono>.
          </li>
        </ol>
      </Section>

      <Section
        id="ic-acces"
        title="Activation du service"
      >
        <p>
          Le service utilise les identifiants client de l'application
          (scope <Mono>rabotka:identity_check</Mono>), activé par Rabotka.
          L'activation requiert une{" "}
          <strong className="text-foreground">URL de webhook</strong>, qui
          reçoit chaque résultat. Contraintes :
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            schéma <Mono>https</Mono> ; <Mono>http://localhost</Mono>{" "}
            uniquement pour une application sandbox ;
          </li>
          <li>
            ni identifiants (<Mono>user:password@</Mono>) ni fragment (<Mono>#</Mono>).
          </li>
        </ul>
        <p>
          Aucune redirect URI n'est requise. Sans activation, les appels
          renvoient <Mono>403 identity_check_not_enabled</Mono>.
        </p>
        <p>
          Authentification HTTP Basic (<SectionLink to="authentification">Authentification</SectionLink>) ;
          les identifiants ne sont pas acceptés dans le corps de la requête.
        </p>
      </Section>

      <Section
        id="ic-creer"
        title="Créer une vérification"
      >
        <Endpoint method="POST" path="/api/v1/identity-checks" cost="kyc" />
        <Code>{`curl -s -X POST ${ISSUER}/api/v1/identity-checks \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: dossier-4821-essai-1" \\
  -d '{
    "phone": "+242061234567",
    "first_name": "Jean",
    "last_name": "Mabiala",
    "country_code": "CG",
    "city": "Brazzaville",
    "document_type": "IDENTITY_CARD",
    "reference": "dossier-4821"
  }'`}</Code>
        <FieldTable
          rows={[
            [
              "phone",
              "oui",
              "Numéro WhatsApp au format international (E.164). Les formes 00242… et les espaces sont normalisées ; sans indicatif : 400 invalid_phone.",
            ],
            [
              "first_name, last_name",
              "oui",
              "Identité déclarée. Comparaison insensible à l'ordre ; l'omission de prénoms intermédiaires reste une correspondance.",
            ],
            ["country_code", "non", "ISO 3166-1 alpha-2, par exemple CG."],
            ["city", "non", "Ville déclarée."],
            [
              "document_type",
              "non",
              "IDENTITY_CARD, PASSPORT, DRIVER_LICENSE ou NIU_CARD.",
            ],
            [
              "reference",
              "non",
              "Identifiant interne libre (128 caractères max.), renvoyé dans chaque réponse et webhook.",
            ],
          ]}
        />
        <p>
          En-tête <Mono>Idempotency-Key</Mono> (facultatif) : une requête
          rejouée avec la même clé renvoie la vérification d'origine, sans
          nouvelle création ni facturation. Une clé réutilisée pour un autre
          numéro renvoie <Mono>409 idempotency_conflict</Mono>. Réponse{" "}
          <Mono>202 Accepted</Mono> :
        </p>
        <Code>{`{
  "id": "5b0c…",
  "status": "pending_consent",
  "reference": "dossier-4821",
  "created_at": "2026-09-16T10:00:00.000Z",
  "expires_at": "2026-09-17T10:00:00.000Z",
  "completed_at": null
}`}</Code>
      </Section>

      <Section
        id="ic-statuts"
        title="Statuts"
      >
        <FieldTable
          head={["status", "Signification"]}
          rows={[
            ["pending_consent", "En attente du consentement. État initial."],
            [
              "completed",
              "Consentement accordé. Les champs kyc, match, score et recommendation sont présents.",
            ],
            [
              "not_completed",
              "État final sans résultat : refus, expiration ou numéro sans compte. completed_at vaut null.",
            ],
          ]}
        />
        <Callout>
          <strong>Non-énumération.</strong> La réponse <Mono>202</Mono> est
          identique qu'un compte existe ou non, et un refus, une expiration ou
          l'absence de compte aboutissent tous à <Mono>not_completed</Mono>.
          L'API ne permet donc pas de déterminer si un numéro est inscrit sur
          Rabotka.
        </Callout>
        <p>
          Seules les vérifications créées par l'application sont lisibles ;
          tout autre identifiant renvoie <Mono>404 not_found</Mono>.
        </p>
      </Section>

      <Section
        id="ic-resultat"
        title="Objet résultat"
      >
        <Endpoint method="GET" path="/api/v1/identity-checks/{id}" cost="free" />
        <Code>{`{
  "id": "5b0c…",
  "status": "completed",
  "reference": "dossier-4821",
  "completed_at": "2026-09-16T10:04:12.000Z",
  "kyc": {
    "status": "verified",
    "verified_at": "2026-05-01T09:30:00.000Z",
    "account_status": "active"
  },
  "match": {
    "phone": "match",
    "name": { "level": "strong", "score": 94 },
    "country": "match",
    "city": "unknown",
    "document_type": "match"
  },
  "score": 95,
  "recommendation": "accept"
}`}</Code>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <Mono>kyc.status</Mono> : <Mono>verified</Mono> (pièce d'identité
            et selfie validés), <Mono>pending</Mono> (non encore examinés) ou{" "}
            <Mono>rejected</Mono>. La validation est manuelle, effectuée par un
            administrateur Rabotka.
          </li>
          <li>
            <Mono>kyc.account_status</Mono> : <Mono>active</Mono>,{" "}
            <Mono>pending_activation</Mono>, <Mono>suspended</Mono> ou{" "}
            <Mono>banned</Mono>.
          </li>
          <li>
            <Mono>match.phone</Mono> vaut toujours <Mono>match</Mono> : le
            consentement provient du compte associé au numéro.
          </li>
          <li>
            <Mono>match.name.level</Mono> : <Mono>strong</Mono> (score ≥ 90),{" "}
            <Mono>partial</Mono> (≥ 75) ou <Mono>none</Mono>. Comparaison
            insensible aux accents, à la casse, aux tirets et à l'ordre des
            noms, avec tolérance aux fautes de frappe.
          </li>
          <li>
            <Mono>country</Mono>, <Mono>city</Mono>,{" "}
            <Mono>document_type</Mono> : <Mono>match</Mono>,{" "}
            <Mono>mismatch</Mono> ou <Mono>unknown</Mono>.{" "}
            <Mono>unknown</Mono> : champ absent de la requête ou du profil,
            exclu du score. Pays et ville sont déclaratifs et ne sont pas
            contrôlés sur la pièce d'identité.
          </li>
        </ul>
        <p>
          <Mono>score</Mono> (0–100) : moyenne pondérée des champs comparables
          (nom 70, pays 15, ville 10, type de pièce 5).
        </p>
        <FieldTable
          head={["recommendation", "Quand"]}
          rows={[
            [
              "accept",
              "kyc.status = verified, score ≥ 85 et correspondance du nom.",
            ],
            [
              "review",
              "Cas intermédiaires, par exemple bonne correspondance avec kyc.status = pending, ou KYC vérifié avec un pays divergent.",
            ],
            [
              "reject",
              "Nom non concordant, KYC rejeté, compte suspendu ou banni, ou score < 60.",
            ],
          ]}
        />
        <p>
          <Mono>recommendation</Mono> est indicative ; la décision finale
          relève de votre politique de risque.
        </p>
      </Section>

      <Section
        id="ic-webhooks"
        title="Webhooks"
      >
        <p>
          À chaque passage à un état final (<Mono>completed</Mono> ou{" "}
          <Mono>not_completed</Mono>), Rabotka envoie un <Mono>POST</Mono> à
          l'URL de webhook :
        </p>
        <Code>{`POST https://vous.com/webhooks/rabotka
Content-Type: application/json
User-Agent: Rabotka-Webhooks/1.0

{ "jws": "eyJhbGciOiJSUzI1NiIsImtpZCI6…" }`}</Code>
        <p>
          Le corps contient un unique champ <Mono>jws</Mono> : un JWS compact
          signé avec{" "}
          <strong className="text-foreground">
            les clés de signature des ID tokens
          </strong>
          . Validez la signature avec le JWKS (<Mono>{`${ISSUER}/.well-known/jwks.json`}</Mono>) avant de lire le
          payload. Aucun secret de webhook partagé n'est nécessaire.
        </p>
        <FieldTable
          head={["Claim", "Valeur"]}
          rows={[
            ["typ (en-tête)", "rabotka-identity-check+jwt"],
            ["iss", ISSUER],
            ["aud", "Votre client_id. Rejetez toute autre valeur."],
            ["sub", "Identifiant de la vérification."],
            ["jti", "Unique par tentative de livraison."],
            ["exp", "Signature + 15 minutes."],
            ["event", "identity_check.updated"],
            ["check", "Objet identique à la réponse de GET /identity-checks/{id}."],
          ]}
        />
        <Callout>
          <strong>Ne traitez jamais un payload non vérifié.</strong> L'URL de
          webhook est publique ; sans validation de signature, un tiers
          pourrait injecter un <Mono>"recommendation": "accept"</Mono>. La
          signature garantit l'origine, l'intégrité et le destinataire (<Mono>aud</Mono>).
        </Callout>
        <ul className="list-disc space-y-2 pl-5">
          <li>Acquittez par un code 2xx en moins de 10 secondes.</li>
          <li>
            Tout autre code, une redirection ou un timeout déclenche une
            nouvelle tentative : 8 au maximum, backoff exponentiel à partir de
            30 secondes, sur environ deux heures.
          </li>
          <li>Les redirections ne sont jamais suivies.</li>
          <li>
            Les livraisons peuvent être dupliquées : dédupliquez sur{" "}
            <Mono>sub</Mono> et l'état. En cas de livraison manquée,{" "}
            <Mono>GET /api/v1/identity-checks/{"{id}"}</Mono> renvoie l'état
            courant.
          </li>
        </ul>
      </Section>

      <Section
        id="ic-exemple"
        title="Exemple complet"
      >
        <p>
          Création d'une vérification et réception du webhook. Chaque exemple
          valide la signature, <Mono>iss</Mono> et <Mono>aud</Mono> avant
          d'exploiter le résultat.
        </p>
        <CodeSampleTabs samples={IDENTITY_CHECK_CODE_SAMPLES} />
      </Section>

      <Section
        id="ic-sandbox"
        title="Sandbox"
      >
        <p>
          En sandbox, aucune personne n'est contactée, rien n'est facturé et
          les vérifications passent immédiatement à un état final :
        </p>
        <FieldTable
          head={["phone", "Résultat"]}
          rows={[
            [
              "+242061111111",
              "completed, KYC verified. Nom enregistré : Rabotka Sandbox, Brazzaville, CG.",
            ],
            ["+242061111112", "completed, KYC pending. Même nom."],
            ["tout autre numéro", "not_completed"],
          ]}
        />
        <p>
          Envoyez un autre nom pour obtenir les niveaux <Mono>partial</Mono>{" "}
          et <Mono>none</Mono>. L'URL de webhook d'une application sandbox
          peut utiliser <Mono>http://localhost</Mono>.
        </p>
      </Section>

      <Section
        id="ic-erreurs"
        title="Erreurs et quotas"
      >
        <p>
          Format d'erreur commun (<SectionLink to="erreurs-communes">Erreurs et quotas</SectionLink>) :
        </p>
        <Code>{`{ "error": "identity_check_not_enabled", "error_description": "…" }`}</Code>
        <FieldTable
          head={["Statut", "error", "Quand"]}
          rows={[
            ["400", "invalid_phone", "Numéro sans indicatif ou invalide."],
            ["400", "invalid_request", "Champ absent ou invalide."],
            [
              "401",
              "invalid_client",
              "Identifiants absents ou invalides, ou application suspendue.",
            ],
            [
              "403",
              "identity_check_not_enabled",
              "Service non activé pour l'application.",
            ],
            [
              "402",
              "insufficient_balance",
              "Solde insuffisant. Aucune vérification créée, aucun message envoyé.",
            ],
            ["404", "not_found", "Vérification inexistante ou appartenant à une autre application."],
            [
              "409",
              "idempotency_conflict",
              "Idempotency-Key déjà associée à un autre numéro.",
            ],
            ["429", "rate_limited", "Plus de 30 créations par minute."],
          ]}
        />
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-foreground">Par application</strong> : 30
            créations/min.
          </li>
          <li>
            <strong className="text-foreground">Par adresse IP</strong> : 60
            requêtes/min en POST, 120 en GET.
          </li>
          <li>
            <strong className="text-foreground">Par numéro</strong> : 3
            messages WhatsApp par application sur 24 heures. Au-delà, la
            requête est acceptée (<Mono>202</Mono>) mais aucun message n'est
            envoyé et la vérification aboutit à <Mono>not_completed</Mono>.
          </li>
          <li>
            <strong className="text-foreground">Rétention</strong> : les
            données envoyées sont présentées à la personne lors du
            consentement, puis supprimées 90 jours après l'état final.
          </li>
        </ul>
      </Section>

      <Section
        id="otp"
        title="Présentation"
      >
        <p>
          Vérification de possession d'un numéro par code à usage unique
          (6 chiffres, TTL 5 minutes), envoyé par WhatsApp depuis le numéro
          officiel Rabotka. Deux endpoints serveur à serveur :{" "}
          <SectionLink to="otp-envoyer">POST /partner/otp</SectionLink> puis{" "}
          <SectionLink to="otp-verifier">POST /partner/otp/verify</SectionLink>
          .
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Le message utilise le modèle WhatsApp d'authentification de
            Rabotka ; son contenu n'est pas personnalisable. Le code est généré
            et stocké par Rabotka et n'est jamais renvoyé à votre serveur.
          </li>
          <li>
            Scope <Mono>rabotka:otp</Mono>, activé sur demande. Sans
            activation : <Mono>403 service_not_enabled</Mono>.
          </li>
          <li>
            Facturation par code envoyé (<SectionLink to="facturation">service otp</SectionLink>) ; la
            vérification n'est pas facturée.
          </li>
          <li>
            Le destinataire n'a pas besoin de compte Rabotka.
          </li>
        </ul>
      </Section>

      <Section
        id="otp-envoyer"
        title="Envoyer un code"
      >
        <Endpoint method="POST" path="/api/v1/partner/otp" cost="otp" />
        <Code>{`curl -s -X POST ${ISSUER}/api/v1/partner/otp \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: inscription-4821" \\
  -d '{ "phone": "+242061234567" }'`}</Code>
        <Code>{`HTTP/1.1 202 Accepted

{
  "otp_id": "5d1e9a3c-…",
  "phone": "••67",
  "expires_in": 300
}`}</Code>
        <FieldTable
          rows={[
            [
              "phone",
              "oui",
              "Numéro WhatsApp au format international (E.164), par exemple +242061234567. Les espaces sont normalisés.",
            ],
          ]}
        />
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Conservez <Mono>otp_id</Mono> en session serveur : il est requis
            pour la vérification et n'est valable que pour votre application.{" "}
            <Mono>phone</Mono> est masqué.
          </li>
          <li>
            En-tête <Mono>Idempotency-Key</Mono> (recommandé) : une requête
            rejouée avec la même clé renvoie le même <Mono>otp_id</Mono>, sans
            nouvel envoi ni facturation.
          </li>
          <li>
            Chaque nouvel envoi génère un code distinct ; les codes précédents
            restent valides jusqu'à expiration.
          </li>
        </ul>
      </Section>

      <Section
        id="otp-verifier"
        title="Vérifier un code"
      >
        <Endpoint method="POST" path="/api/v1/partner/otp/verify" cost="free" />
        <Code>{`curl -s -X POST ${ISSUER}/api/v1/partner/otp/verify \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET" \\
  -H "Content-Type: application/json" \\
  -d '{ "otp_id": "5d1e9a3c-…", "code": "482913" }'`}</Code>
        <Code>{`{ "valid": true }

{ "valid": false, "reason": "invalid_code", "attempts_left": 4 }

{ "valid": false, "reason": "expired", "attempts_left": 0 }`}</Code>
        <FieldTable
          head={["reason", "Signification"]}
          rows={[
            [
              "invalid_code",
              "Code erroné. Nouvelle saisie possible tant que attempts_left > 0.",
            ],
            [
              "expired",
              "Code expiré (TTL 5 min), déjà consommé ou bloqué après 5 échecs. Un nouvel envoi est nécessaire.",
            ],
          ]}
        />
        <Callout>
          Un code erroné n'est pas une erreur HTTP : la réponse est{" "}
          <Mono>200</Mono> dans tous les cas. Seul{" "}
          <Mono>{`"valid": true`}</Mono> atteste la possession du numéro. Un
          code validé est consommé.
        </Callout>
      </Section>

      <Section
        id="otp-exemple"
        title="Exemple complet"
      >
        <p>
          Deux routes serveur : envoi et vérification. Le client ne
          communique qu'avec votre backend, qui seul détient les identifiants
          Rabotka.
        </p>
        <CodeSampleTabs samples={OTP_CODE_SAMPLES} />
      </Section>

      <Section
        id="otp-erreurs"
        title="Sandbox, erreurs et quotas"
      >
        <p>
          En <SectionLink to="sandbox">sandbox</SectionLink>, seuls les
          numéros <Mono>+242061111111</Mono> et <Mono>+242061111112</Mono>{" "}
          sont acceptés ; aucun message n'est envoyé, rien n'est facturé et le
          code est toujours <Mono>111111</Mono>. Ces numéros sont refusés en
          production.
        </p>
        <FieldTable
          head={["Réponse", "Cause"]}
          rows={[
            ["400 invalid_phone", "Numéro sans indicatif, ou numéro de test hors sandbox (et inversement)."],
            ["402 insufficient_balance", "Solde insuffisant. Aucun envoi."],
            ["403 service_not_enabled", "Scope rabotka:otp non activé."],
            ["409 idempotency_conflict", "Idempotency-Key déjà associée à un autre numéro."],
            ["429 rate_limited", "Plus de 60 codes/min pour l'application ; plus de 5 codes sur 15 min pour un numéro ; plus de 10 codes par jour pour un numéro, toutes applications confondues ; ou 20 codes erronés dans la journée pour ce numéro (envoi et vérification bloqués jusqu'au lendemain)."],
            ["503 otp_send_failed", "Envoi refusé par WhatsApp. Débit remboursé ; réessayer plus tard."],
          ]}
        />
      </Section>

      <Section
        id="travailleurs"
        title="Présentation"
      >
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <SectionLink to="tr-metiers">GET /partner/categories</SectionLink>{" "}
            : référentiel des catégories (slugs).
          </li>
          <li>
            <SectionLink to="tr-lister">GET /partner/workers</SectionLink> :
            recherche paginée par catégorie, pays et ville. Données
            pseudonymisées (prénom, initiale, ville, statut KYC, note), sans
            coordonnées.
          </li>
          <li>
            <SectionLink to="tr-profil">GET /partner/workers/{"{id}"}</SectionLink>{" "}
            : profil public (photo, présentation, métiers, missions,
            portfolio), sans coordonnées.
          </li>
          <li>
            <SectionLink to="tr-contact">
              POST /partner/workers/{"{id}"}/contact
            </SectionLink>{" "}
            : révélation du téléphone et de l'e-mail, facturée une fois.
          </li>
        </ol>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Périmètre : travailleurs actifs et éligibles à la mise en relation
            sur Rabotka. Tri : KYC vérifié d'abord, puis note moyenne et nombre
            d'avis décroissants.
          </li>
          <li>
            L'identifiant <Mono>wk_…</Mono> est pairwise : stable pour votre
            application, différent et non corrélable pour toute autre.
          </li>
          <li>
            Les contacts sont destinés exclusivement à des propositions de
            travail. Le travailleur est notifié de chaque révélation, avec le
            nom de votre application.
          </li>
          <li>
            Scope <Mono>rabotka:workers</Mono>, activé sur demande. Sans
            activation : <Mono>403 service_not_enabled</Mono>.
          </li>
        </ul>
      </Section>

      <Section
        id="tr-metiers"
        title="Catégories"
      >
        <Endpoint method="GET" path="/api/v1/partner/categories" cost="free" />
        <Code>{`curl -s ${ISSUER}/api/v1/partner/categories \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET"`}</Code>
        <Code>{`{
  "categories": [
    { "slug": "plomberie", "name": "Plomberie", "name_en": "Plumbing" },
    { "slug": "electricite", "name": "Électricité", "name_en": "Electrical work" }
  ]
}`}</Code>
        <p>
          Référentiel peu volatil : un cache de 24 heures est approprié.
        </p>
      </Section>

      <Section
        id="tr-lister"
        title="Lister les travailleurs"
      >
        <Endpoint method="GET" path="/api/v1/partner/workers" cost="free" />
        <Code>{`curl -s "${ISSUER}/api/v1/partner/workers?category=plomberie&country=CG&city=Brazzaville&page=1&page_size=20" \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET"`}</Code>
        <Code>{`{
  "workers": [
    {
      "id": "wk_Qm9x…",
      "first_name": "Awa",
      "last_initial": "K.",
      "city": "Brazzaville",
      "country": "CG",
      "verified": true,
      "rating": { "average": 4.7, "count": 3 },
      "already_revealed": false
    }
  ],
  "page": 1,
  "page_size": 20,
  "total": 37
}`}</Code>
        <FieldTable
          rows={[
            ["category", "oui", "Slug de catégorie (GET /partner/categories)."],
            ["country", "oui", "Code pays ISO 3166-1 alpha-2, par exemple CG."],
            ["city", "non", "Nom de ville, insensible à la casse."],
            ["page", "non", "Entier ≥ 1. Défaut : 1."],
            ["page_size", "non", "Entier de 1 à 50. Défaut : 20."],
          ]}
        />
        <FieldTable
          head={["Champ", "Valeur"]}
          rows={[
            ["id", "Identifiant pairwise du travailleur (wk_…)."],
            ["verified", "KYC validé par Rabotka."],
            ["rating", "Note moyenne et nombre d'avis employeurs ; null sans avis."],
            ["already_revealed", "Contact déjà révélé par l'application ; une nouvelle lecture n'est pas facturée."],
          ]}
        />
      </Section>

      <Section
        id="tr-profil"
        title="Profil d'un travailleur"
      >
        <Endpoint method="GET" path="/api/v1/partner/workers/{id}" cost="free" />
        <Code>{`curl -s ${ISSUER}/api/v1/partner/workers/wk_Qm9x… \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET"`}</Code>
        <Code>{`{
  "id": "wk_Qm9x…",
  "first_name": "Awa",
  "last_initial": "K.",
  "photo_url": "https://…/awa.jpg",
  "description": "Aide ménagère depuis 6 ans…",
  "city": "Brazzaville",
  "country": "CG",
  "verified": true,
  "trades": [{ "slug": "plomberie", "name": "Plomberie" }],
  "rating": { "average": 4.7, "count": 3 },
  "completed_missions": 5,
  "reliability_score": 92,
  "portfolio": [
    {
      "description": "Rénovation d'une salle de bain",
      "created_at": "2026-11-01T00:00:00.000Z",
      "images": [{ "url": "https://…/p1.jpg" }]
    }
  ],
  "already_revealed": false
}`}</Code>
        <FieldTable
          head={["Champ", "Valeur"]}
          rows={[
            ["photo_url", "URL de la photo de profil, ou null."],
            ["description", "Présentation libre, ou null."],
            ["trades", "Catégories du travailleur, la principale en premier."],
            ["completed_missions", "Nombre de missions terminées sur Rabotka."],
            ["reliability_score", "Score de fiabilité (0–100), ou null."],
            ["portfolio", "Réalisations, de la plus récente à la plus ancienne ; texte et/ou images."],
          ]}
        />
        <p>
          Les données correspondent à la page de portfolio publique du
          travailleur. Les URL d'images sont publiques et peuvent être
          affichées directement.
        </p>
      </Section>

      <Section
        id="tr-contact"
        title="Révéler un contact"
      >
        <Endpoint method="POST" path="/api/v1/partner/workers/{id}/contact" cost="worker_contact" />
        <Code>{`curl -s -X POST ${ISSUER}/api/v1/partner/workers/wk_Qm9x…/contact \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET"`}</Code>
        <Code>{`{
  "id": "wk_Qm9x…",
  "first_name": "Awa",
  "last_name": "Kouka",
  "phone": "+242061234567",
  "email": "awa@exemple.cg",
  "city": "Brazzaville",
  "country": "CG",
  "verified": true,
  "already_revealed": false,
  "revealed_at": "2026-12-23T12:00:00.000Z"
}`}</Code>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <Mono>already_revealed</Mono> vaut <Mono>false</Mono> sur l'appel
            facturé, <Mono>true</Mono> sur les suivants. L'opération est
            idempotente : des appels concurrents ne sont facturés qu'une fois.
          </li>
          <li>
            <Mono>phone</Mono> : numéro WhatsApp, format E.164.{" "}
            <Mono>email</Mono> est nullable.
          </li>
          <li>
            À la première révélation, le travailleur reçoit une notification
            in-app indiquant le nom de votre application.
          </li>
        </ul>
      </Section>

      <Section
        id="tr-exemple"
        title="Exemple complet"
      >
        <p>
          Enchaînement des quatre appels. Seule la révélation de contact est
          facturée, une fois par travailleur.
        </p>
        <CodeSampleTabs samples={WORKERS_CODE_SAMPLES} />
      </Section>

      <Section
        id="tr-erreurs"
        title="Sandbox, erreurs et quotas"
      >
        <p>
          En <SectionLink to="sandbox">sandbox</SectionLink>, toute recherche
          renvoie deux travailleurs fictifs (Awa et Jean), quelle que soit la
          catégorie. Leurs contacts, non facturés, sont{" "}
          <Mono>+242061111111</Mono> et <Mono>+242061111112</Mono>.
        </p>
        <FieldTable
          head={["Réponse", "Cause"]}
          rows={[
            ["400 invalid_category", "Slug de catégorie inconnu."],
            ["400 invalid_request", "Paramètre absent ou invalide (par exemple un code pays de trois lettres)."],
            ["402 insufficient_balance", "Solde insuffisant. Contact non révélé."],
            ["403 service_not_enabled", "Scope rabotka:workers non activé."],
            ["404 not_found", "Identifiant invalide pour l'application, ou travailleur non joignable."],
            ["429 rate_limited", "Plus de 60 requêtes/min (120 pour les profils)."],
          ]}
        />
      </Section>

      <Section
        id="facturation"
        title="Tarification"
      >
        <p>
          Facturation à l'usage sur un{" "}
          <strong className="text-foreground">solde prépayé</strong> en XAF,
          propre à chaque application et alimenté par{" "}
          <SectionLink to="recharger">recharge</SectionLink> mobile money.
          Chaque appel facturé est débité au moment où le service est rendu ;
          il n'y a ni abonnement ni facturation périodique.
        </p>
        <FieldTable
          head={["Service", "Fait générateur"]}
          rows={[
            [
              "login",
              "Échange réussi d'un code à /oauth/token. Refus et abandons ne sont pas facturés.",
            ],
            [
              "otp",
              "Envoi d'un code (202). Remboursé si WhatsApp refuse le message. La vérification n'est pas facturée.",
            ],
            [
              "worker_contact",
              "Première révélation du contact d'un travailleur. Les lectures suivantes, la recherche et les profils ne sont pas facturés.",
            ],
            [
              "kyc",
              "Création d'une vérification (202). Remboursée en cas d'expiration sans réponse ; non remboursée en cas de refus.",
            ],
          ]}
        />
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Les tarifs sont définis par application et renvoyés par{" "}
            <SectionLink to="solde">GET /partner/balance</SectionLink>. Un
            tarif de <Mono>0</Mono> désigne un service non facturé.
          </li>
          <li>
            Une requête rejouée avec la même <Mono>Idempotency-Key</Mono>{" "}
            n'est pas facturée de nouveau.
          </li>
          <li>
            Les applications{" "}
            <SectionLink to="sandbox">sandbox</SectionLink> ne sont jamais
            facturées.
          </li>
        </ul>
      </Section>

      <Section
        id="solde"
        title="Solde"
      >
        <Endpoint method="GET" path="/api/v1/partner/balance" cost="free" />
        <p>
          Renvoie le solde et les tarifs en vigueur pour l'application.
        </p>
        <Code>{`curl -s ${ISSUER}/api/v1/partner/balance \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET"`}</Code>
        <Code>{`{
  "balance": 48500,
  "currency": "XAF",
  "prices": { "login": 50, "otp": 25, "kyc": 500, "worker_contact": 1000 }
}`}</Code>
        <FieldTable
          head={["Champ", "Valeur"]}
          rows={[
            ["balance", "Solde disponible, en XAF (entier)."],
            ["currency", "Toujours XAF."],
            [
              "prices",
              "Tarif unitaire par service, en XAF. Valeurs de l'exemple données à titre indicatif.",
            ],
          ]}
        />
        <p>
          Non facturé et disponible pour toute application active, quels que
          soient les scopes. Supervisez-le pour{" "}
          <SectionLink to="recharger">recharger</SectionLink> avant
          épuisement.
        </p>
      </Section>

      <Section
        id="recharger"
        title="Recharge"
      >
        <p>
          Crée un lien de paiement mobile money pour le montant indiqué.
        </p>
        <Endpoint method="POST" path="/api/v1/partner/top-ups" cost="free" />
        <Code>{`curl -s -X POST ${ISSUER}/api/v1/partner/top-ups \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET" \\
  -H "Content-Type: application/json" \\
  -d '{ "amount": 25000, "return_url": "https://vous.com/solde" }'`}</Code>
        <Code>{`{
  "id": "8f2c…",
  "status": "pending",
  "amount": 25000,
  "currency": "XAF",
  "payment_url": "https://www.rabotka.work/checkout/0b6e…",
  "created_at": "2026-12-23T10:00:00.000Z",
  "paid_at": null
}`}</Code>
        <p>
          <Mono>payment_url</Mono> ouvre la page de paiement hébergée par
          Rabotka : le payeur choisit pays et opérateur, saisit son numéro et
          valide sur son téléphone. Aucun compte Rabotka n'est requis et votre
          intégration ne manipule aucune donnée de paiement.
        </p>
        <FieldTable
          rows={[
            [
              "amount",
              "oui",
              "Entier en XAF, de 10 à 1 000 000.",
            ],
            [
              "return_url",
              "non",
              "URL de retour après paiement ou annulation. https obligatoire, http accepté pour localhost. En l'absence de valeur, aucune redirection n'est proposée.",
            ],
          ]}
        />
        <p>
          La redirection vers <Mono>return_url</Mono> ajoute{" "}
          <Mono>?top_up_id=8f2c…&amp;status=paid</Mono> (ou{" "}
          <Mono>status=cancelled</Mono>). Ces paramètres ne sont pas signés
          et peuvent être forgés : confirmez toujours le statut par l'appel
          ci-dessous.
        </p>
        <p className="text-foreground font-medium">
          Statut d'une recharge
        </p>
        <Endpoint method="GET" path="/api/v1/partner/top-ups/{id}" cost="free" />
        <Code>{`curl -s ${ISSUER}/api/v1/partner/top-ups/8f2c… \\
  -u "VOTRE_CLIENT_ID:VOTRE_CLIENT_SECRET"`}</Code>
        <FieldTable
          head={["status", "Signification"]}
          rows={[
            ["pending", "Non payée."],
            [
              "paid",
              "Payée et créditée sur le solde ; paid_at renseigné.",
            ],
            [
              "failed",
              "Dernière tentative refusée, sans débit. Le lien reste payable.",
            ],
          ]}
        />
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Le lien n'autorise que le paiement de ce montant au profit de
            l'application ; il peut être transmis sans risque. Un lien non payé
            n'a aucun coût et n'a pas à être annulé.
          </li>
          <li>
            Le crédit est appliqué à la confirmation de l'opérateur et visible
            immédiatement via{" "}
            <SectionLink to="solde">GET /partner/balance</SectionLink>.
          </li>
          <li>
            Une application{" "}
            <SectionLink to="sandbox">sandbox</SectionLink> ne peut pas être
            rechargée.
          </li>
        </ul>
      </Section>

      <Section
        id="solde-insuffisant"
        title="Solde insuffisant"
      >
        <p>
          Un appel non couvert par le solde est rejeté avant tout effet de
          bord. Comportement par service :
        </p>
        <FieldTable
          head={["Service", "Réponse"]}
          rows={[
            [
              "login",
              "/oauth/authorize renvoie la personne vers votre redirect_uri avec error=temporarily_unavailable et un error_description qui commence par « Insufficient balance », avant qu'elle ne saisisse son numéro. Dans le cas rare où le solde s'épuise pendant la connexion, /oauth/token répond la même chose.",
            ],
            [
              "otp",
              "POST /partner/otp répond 402 insufficient_balance. Aucun code n'est envoyé.",
            ],
            [
              "worker_contact",
              "POST /partner/workers/{id}/contact répond 402 insufficient_balance. Le contact n'est pas donné et le travailleur n'est pas prévenu.",
            ],
            [
              "kyc",
              "POST /identity-checks répond 402 insufficient_balance. Aucune vérification n'est créée.",
            ],
          ]}
        />
        <Code>{`https://vous.com/callback?error=temporarily_unavailable
  &error_description=Insufficient+balance%3A+this+application%27s+Rabotka+balance+cannot+pay+for+a+sign-in+(…+FCFA)…
  &state=…`}</Code>
        <Code>{`HTTP/1.1 402 Payment Required

{
  "error": "insufficient_balance",
  "error_description": "Your Rabotka balance is too low for an identity check (… FCFA). Top it up (POST /api/v1/partner/top-ups), then try again."
}`}</Code>
        <Callout>
          Côté utilisateur final, affichez un message neutre (« La connexion
          avec Rabotka est momentanément indisponible ») sans mentionner le
          solde. Le service reprend dès que le solde est{" "}
          <SectionLink to="recharger">rechargé</SectionLink>. Le code OAuth
          standard <Mono>temporarily_unavailable</Mono> est conservé pour la
          compatibilité des bibliothèques ; la cause figure dans{" "}
          <Mono>error_description</Mono>.
        </Callout>
      </Section>

      <Section id="contact" title="Enregistrer une application ou signaler un secret">
        <p>
          Pour enregistrer une application, ou si un secret vous semble
          compromis (nous pouvons fermer la fenêtre de grâce immédiatement)
          {contactEmail ? " : " : "."}
          {/*
            The address comes from SystemConfig (`contact.email`) via
            /public/config/contact, the same source the footer reads — an admin
            changes it in Settings without a deploy. Rendered only once it has
            loaded rather than falling back to a hardcoded address: a stale
            address on the one page telling partners how to reach us is worse
            than a sentence with no address, and the footer below carries the
            same value anyway.
          */}
          {contactEmail && (
            <a
              className="text-primary font-medium hover:underline"
              href={`mailto:${contactEmail}`}
            >
              {contactEmail}
            </a>
          )}
          {contactEmail && "."}
        </p>
        </Section>

        <PrevNext />
      </article>
    </div>
    </SectionContext.Provider>
  );
}

function Section({
  id,
  title,
  children,
}: Readonly<{
  id: SectionId;
  title: string;
  children: ReactNode;
}>) {
  const { active } = useContext(SectionContext);
  if (active !== id) return null;

  return (

    <section id={id} className="mt-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="text-muted-foreground mt-4 space-y-3 leading-relaxed">
        {children}
      </div>
    </section>
  );
}

/**
 * `overflow-x-auto` rather than wrapping: these are URLs and JSON, where a line
 * break inserted for layout reasons changes what the reader copies.
 */
function Code({ children }: Readonly<{ children: string }>) {
  return (
    <div className="relative">
      <CopyButton value={children} />
      <pre className="bg-card shadow-soft overflow-x-auto rounded-lg p-4 pr-14 text-xs">
        <code className="font-mono">{children}</code>
      </pre>
    </div>
  );
}

function groupOf(id: SectionId): string {
  return SECTIONS.find((section) => section.id === id)?.group ?? "login";
}

/** A link to another section of the guide, as a real URL. */
function SectionLink({
  to,
  children,
}: Readonly<{ to: SectionId; children: ReactNode }>) {
  const { go } = useContext(SectionContext);
  return (
    <a
      href={`?section=${to}`}
      onClick={(event) => {
        event.preventDefault();
        go(to);
      }}
      className="text-primary font-medium hover:underline"
    >
      {children}
    </a>
  );
}

/**
 * The rail is hidden below `lg`, and with one section on screen a phone
 * reader would otherwise have no way to reach the others.
 */
function MobileSectionPicker() {
  const { active, go } = useContext(SectionContext);
  return (
    <label className="mt-4 block lg:hidden">
      <span className="sr-only">Sommaire</span>
      <select
        value={active}
        onChange={(event) => {
          if (isSectionId(event.target.value)) go(event.target.value);
        }}
        className="bg-card shadow-soft text-foreground w-full rounded-lg px-3 py-2.5 text-sm"
      >
        {GROUPS.map((group) => {
          const options = SECTIONS.filter((s) => s.group === group.id).map(
            (s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ),
          );
          return group.label ? (
            <optgroup key={group.id} label={group.label}>
              {options}
            </optgroup>
          ) : (
            options
          );
        })}
      </select>
    </label>
  );
}

/**
 * Previous/next within the current part only: stepping never crosses from the
 * login guide into the identity-check guide, and the closing contact section
 * has no neighbours.
 */
function PrevNext() {
  const { active, go } = useContext(SectionContext);
  const group = groupOf(active);
  if (group === "other") return null;

  const siblings = SECTIONS.filter((section) => section.group === group);
  const index = siblings.findIndex((section) => section.id === active);
  const prev = siblings[index - 1];
  const next = siblings[index + 1];

  return (

    <nav aria-label="Sections voisines" className="mt-12 grid grid-cols-2 gap-3">
      {prev ? (
        <PagerButton
          section={prev}
          direction="prev"
          onClick={() => go(prev.id)}
        />
      ) : (<span />
      )}
      {next && (
        <PagerButton
          section={next}
          direction="next"
          onClick={() => go(next.id)}
        />
      )}
    </nav>
  );
}

function PagerButton({
  section,
  direction,
  onClick,
}: Readonly<{
  section: (typeof SECTIONS)[number];
  direction: "prev" | "next";
  onClick: () => void;
}>) {
  const isNext = direction === "next";
  return (
    <a
      href={`?section=${section.id}`}
      onClick={(event) => {
        event.preventDefault();
        onClick();
      }}
      className={cn(
        "bg-card shadow-soft hover:bg-muted flex items-center gap-3 rounded-lg p-4 transition-colors",
        isNext && "col-start-2 flex-row-reverse text-right",
      )}
    >
      {isNext ? (
        <ChevronRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
      ) : (<ChevronLeft aria-hidden className="text-muted-foreground size-4 shrink-0" />
      )}
      <span className="min-w-0">
        <span className="text-muted-foreground block text-xs">
          {isNext ? "Suivant" : "Précédent"}
        </span>
        <span className="text-foreground block truncate text-sm font-medium">
          {section.label}
        </span>
      </span>
    </a>
  );
}

/** A small reference table; the first column is always code. */
function FieldTable({
  head = ["Champ", "Requis", "Notes"],
  rows,
  plainKeys = false,
}: Readonly<{
  head?: readonly string[];
  rows: readonly (readonly string[])[];
  /** The first column is words, not field names: no code font. */
  plainKeys?: boolean;
}>) {
  return (
    <div className="bg-card shadow-soft overflow-x-auto rounded-lg">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="bg-muted/60">
            {head.map((cell) => (
              <th key={cell} className="text-foreground px-3 py-2 font-medium">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join("|")} className="even:bg-muted/30 align-top">
              {row.map((cell, index) => (
                <td key={`${index}-${cell}`} className="px-3 py-2">
                  {index === 0 && !plainKeys ? (
                    <Mono>{cell}</Mono>
                  ) : index === 0 ? (
                    <span className="text-foreground font-medium">{cell}</span>
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What a call costs, as the endpoint table and headers show it. */
type Cost = "free" | "login" | "kyc" | "otp" | "worker_contact";

const COST_LABELS: Record<Exclude<Cost, "free">, string> = {
  login: "Payant · login",
  kyc: "Payant · kyc",
  otp: "Payant · otp",
  worker_contact: "Payant · worker_contact",
};

function MethodChip({ method }: Readonly<{ method: "GET" | "POST" }>) {
  return (
    <span
      className={cn(
        "inline-block w-12 shrink-0 rounded px-1.5 py-0.5 text-center font-mono text-[0.7rem] font-semibold",
        method === "GET"
          ? "bg-primary/10 text-primary"
          : "bg-secondary text-secondary-foreground",
      )}
    >
      {method}
    </span>
  );
}

function CostChip({ cost }: Readonly<{ cost: Cost }>) {
  return (
    <span
      className={cn(
        "inline-block shrink-0 rounded-full px-2 py-0.5 text-xs whitespace-nowrap",
        cost === "free"
          ? "bg-muted text-muted-foreground"
          : "bg-secondary text-secondary-foreground font-medium",
      )}
    >
      {cost === "free" ? "Gratuit" : COST_LABELS[cost]}
    </span>
  );
}

/**
 * The call a section documents, above its example: what to send where, and
 * whether it is billed — the three things a reader scans for first.
 */
function Endpoint({
  method,
  path,
  cost,
}: Readonly<{ method: "GET" | "POST"; path: string; cost: Cost }>) {
  return (
    <div className="bg-muted/60 flex flex-wrap items-center gap-2 rounded-lg px-3 py-2">
      <MethodChip method={method} />
      <code className="text-foreground min-w-0 flex-1 font-mono text-sm break-all">
        {path}
      </code>
      <CostChip cost={cost} />
    </div>
  );
}

type EndpointRow =
  | { group: string }
  | {
      method: "GET" | "POST";
      path: string;
      label: string;
      to: SectionId;
      cost: Cost;
    };

function EndpointTable({ rows }: Readonly<{ rows: readonly EndpointRow[] }>) {
  return (
    <div className="bg-card shadow-soft overflow-x-auto rounded-lg">
      <table className="w-full text-left text-sm">
        <tbody>
          {rows.map((row) =>
            "group" in row ? (
              <tr key={row.group} className="bg-muted/60">
                <th
                  colSpan={3}
                  className="text-foreground px-3 py-2 font-medium"
                >
                  {row.group}
                </th>
              </tr>
            ) : (<tr key={`${row.method} ${row.path}`} className="align-top">
                <td className="py-2 pr-2 pl-3">
                  <div className="flex items-start gap-2">
                    <MethodChip method={row.method} />
                    <code className="text-foreground font-mono text-xs break-all">
                      {row.path}
                    </code>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <SectionLink to={row.to}>{row.label}</SectionLink>
                </td>
                <td className="px-3 py-2 text-right">
                  <CostChip cost={row.cost} />
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

/** One service on the overview, opening its own group of sections. */
function ServiceCard({
  to,
  title,
  where,
  cost,
  children,
}: Readonly<{
  to: SectionId;
  title: string;
  where: string;
  cost: string;
  children: ReactNode;
}>) {
  const { go } = useContext(SectionContext);
  return (
    <a
      href={`?section=${to}`}
      onClick={(event) => {
        event.preventDefault();
        go(to);
      }}
      className="bg-card hover:bg-muted/40 group flex flex-col rounded-lg p-4 transition-colors"
    >
      <span className="text-foreground flex items-center justify-between gap-2 font-semibold">
        {title}
        <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
      </span>
      <span className="mt-1 flex-1 text-sm">{children}</span>
      <span className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
        <span>{where}</span>
        <span className="text-foreground font-medium">{cost}</span>
      </span>
    </a>
  );
}

function Mono({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <code className="bg-muted text-foreground rounded px-1.5 py-0.5 font-mono text-[0.85em]">
      {children}
    </code>
  );
}

function Callout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="bg-muted text-foreground rounded-lg p-4 text-sm leading-relaxed">
      {children}
    </div>
  );
}
