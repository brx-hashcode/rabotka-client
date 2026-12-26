import { Routes, Route } from "react-router";
import { LegacyOrNotFound } from "./legacy-or-not-found";
import { ScrollRestoration } from "@/app/scroll-restoration";
import { lazy, Suspense } from "react";
import { AuthGuard } from "@/components/auth";
// Direct imports, not the navigation index: the index also exports AppShell,
// which is lazy (below) so public pages never download the signed-in frame.
import { AppSkeleton } from "@/features/navigation/components/app-skeleton";
import { PublicShell } from "@/features/navigation/layouts/public-shell";

import { LogoSplash } from "@/components/common/startup-screen";

// Preloadable: a switch of account loads them ahead (landing-routes).
import { AppShell, Home, Index, LandingLayout, Profile } from "./landing-routes";

// The marketing site is lazy like every other route. Imported eagerly it pulled
// all 22 landing sections (and framer-motion, and the layout's Header/Footer)
// into the entry chunk, so every signed-in user paid for the whole landing page
// before /home could render — the worst possible trade on the mobile
// connections this app runs over.
const Onboarding = lazy(() => import("@/pages/onboarding"));

const ProfileDetails = lazy(() => import("@/pages/profile-details"));
const AddAccount = lazy(() => import("@/pages/add-account"));
const IdentityVerification = lazy(() => import("@/pages/identity-verification"));
const MyPortfolio = lazy(() => import("@/pages/my-portfolio"));
const MyCv = lazy(() => import("@/pages/my-cv"));
const MyLinkedin = lazy(() => import("@/pages/my-linkedin"));
const Login = lazy(() => import("@/pages/login"));
const Terms = lazy(() => import("@/pages/terms"));
const JobBoard = lazy(() => import("@/pages/job-board"));
const JobBoardOffer = lazy(() => import("@/pages/job-board-offer"));
const JobBoardApply = lazy(() => import("@/pages/job-board-apply"));
const DevelopersApiDocumentation = lazy(
  () => import("@/pages/developers-api-documentation"),
);
const Privacy = lazy(() => import("@/pages/privacy"));
const Install = lazy(() => import("@/pages/install"));
const Cookies = lazy(() => import("@/pages/cookies"));
const VerifyWhatsApp = lazy(() => import("@/pages/verify-whatsapp"));
const Pay = lazy(() => import("@/pages/pay"));
const PartnerCheckout = lazy(() => import("@/pages/partner-checkout"));
const AdRedirect = lazy(() => import("@/pages/ad-redirect"));
const PracticalTest = lazy(() => import("@/pages/practical-test"));
const References = lazy(() => import("@/pages/references"));
const LoginLink = lazy(() => import("@/pages/login-link"));
const Reunion = lazy(() => import("@/pages/reunion"));
const OAuthConsent = lazy(() => import("@/pages/oauth-consent"));
const IdentityCheck = lazy(() => import("@/pages/identity-check"));
const PublicPortfolio = lazy(() => import("@/pages/public-portfolio"));
const RealizationDetail = lazy(() => import("@/pages/realization-detail"));
const EmployerDashboard = lazy(() => import("@/pages/employer-dashboard"));
const ContactedProfiles = lazy(() => import("@/pages/contacted-profiles"));
const CreateJobOffer = lazy(() => import("@/pages/create-job-offer"));
const EditJobOffer = lazy(() => import("@/pages/edit-job-offer"));
const Claim = lazy(() => import("@/pages/claim"));
const CreateClaim = lazy(() => import("@/pages/create-claim"));
const OnboardingAvatar = lazy(() => import("@/pages/onboarding-avatar"));
const OnboardingSuccess = lazy(() => import("@/pages/onboarding-success"));
const OnboardingError = lazy(() => import("@/pages/onboarding-error"));

const Applications = lazy(() => import("@/pages/applications"));
const WorkerMissionDetail = lazy(() => import("@/pages/worker-mission-detail"));
const InterviewPage = lazy(() => import("@/pages/interview"));
const InterviewCall = lazy(() => import("@/pages/interview-call"));
const InterviewPractice = lazy(() => import("@/pages/interview-practice"));
const WorkerApplications = lazy(() => import("@/pages/worker-applications"));
const WorkerMissionPayment = lazy(
  () => import("@/pages/worker-mission-payment"),
);
const JobDetailWorker = lazy(() => import("@/pages/job-detail-worker"));
const SavedJobs = lazy(() => import("@/pages/saved-jobs"));
const Notifications = lazy(() => import("@/pages/notifications"));
const AgentInvitation = lazy(() => import("@/pages/agent-invitation"));
const WalletTopUp = lazy(() => import("@/pages/wallet-top-up"));
const Jobs = lazy(() => import("@/pages/jobs"));
const Missions = lazy(() => import("@/pages/missions"));
const MissionDetail = lazy(() => import("@/pages/mission-detail"));
const ReceivedApplications = lazy(() => import("@/pages/received-applications"));
const ApplicationDetail = lazy(() => import("@/pages/application-detail"));
const ApplicationPayment = lazy(() => import("@/pages/application-payment"));
const PenaltiesPayment = lazy(() => import("@/pages/penalties-payment"));
const JobSearch = lazy(() => import("@/pages/job-search"));
const RecommendedWorkerDetail = lazy(
  () => import("@/pages/recommended-worker-detail"),
);
const RecommendationContact = lazy(
  () => import("@/pages/recommendation-contact"),
);
const WorkerSearch = lazy(() => import("@/pages/worker-search"));
const Claims = lazy(() => import("@/pages/claims"));
const Discussions = lazy(() => import("@/pages/discussions"));
const Discussion = lazy(() => import("@/pages/discussion"));

/**
 * A public page's code loading: the logo it opened on stays (LogoSplash),
 * rather than a spinner after it.
 */
function PageLoader() {
  return <LogoSplash />;
}

export function AppRoutes() {
  return (
    <>
      <ScrollRestoration />
      <Routes>
      <Route
        path="/"
        element={
          <Suspense fallback={<PageLoader />}>
            <LandingLayout>
              <Index />
            </LandingLayout>
          </Suspense>
        }
      />
      <Route
        path="/onboarding"
        element={
          <Suspense fallback={<PageLoader />}>
            <PublicShell>
              <Onboarding />
            </PublicShell>
          </Suspense>
        }
      />
      <Route
        path="/home"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <Home />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/applications"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <Applications />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/applications/:id"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <WorkerMissionDetail />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      {/* The interview's call, full screen inside the app: no shell, no tabs. */}
      <Route
        path="/interviews/:id/video"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <InterviewCall />
            </AuthGuard>
          </Suspense>
        }
      />
      {/* « S'entraîner à l'entretien »: the worker's practice with the AI.
          A focused flow: no tab bar under the voice controls, and no pull
          to refresh that would cut a session mid-answer. */}
      <Route
        path="/interviews/:id/practice"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell withNav={false}>
                <InterviewPractice />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      {/* An interview a business proposed: « Entretien proposé » opens it. */}
      <Route
        path="/interviews/:id"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <InterviewPage />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/my-applications"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <WorkerApplications />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/offers/:id"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <JobDetailWorker />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/notifications"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <Notifications />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      {/* The link a Rabotka field agent sends after calling a worker. Guarded:
          a signed-out worker logs in and comes straight back here. */}
      <Route
        path="/invitations/:token"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <AgentInvitation />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/saved-jobs"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <SavedJobs />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/wallet"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <WalletTopUp />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/jobs"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <Jobs />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/missions"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <Missions />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/missions/:id"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <MissionDetail />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/received-applications"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <ReceivedApplications />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/received-applications/:id"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <ApplicationDetail />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/received-applications/:id/payment"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              {/* Focused payment flow — no tab bar, like /pay/:token. */}
              <AppShell withNav={false}>
                <ApplicationPayment />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/applications/:id/payment"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              {/* Focused payment flow — no tab bar, like /pay/:token. */}
              <AppShell withNav={false}>
                <WorkerMissionPayment />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/penalties/payment"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              {/* Focused payment flow — no tab bar, like /pay/:token. */}
              <AppShell withNav={false}>
                <PenaltiesPayment />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/recommendations/:workerId"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <RecommendedWorkerDetail />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/recommendations/:workerId/contact"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              {/* Focused payment flow — no tab bar, like /pay/:token. */}
              <AppShell withNav={false}>
                <RecommendationContact />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/search"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <WorkerSearch />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      {/* Worker-side counterpart of /search: searches offers, not workers. */}
      <Route
        path="/job-search"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <JobSearch />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/profile"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <Profile />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/profile/informations"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <ProfileDetails />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      {/* The other account on the same number (worker ⇄ employer). */}
      <Route
        path="/profile/add-account"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <AddAccount />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      {/* Sending identity documents once signed in: after « Plus tard »,
          or after a rejection. The bot's card and the rejection message
          open it (backend KYC_DOCUMENTS_CTA_PATH). */}
      <Route
        path="/profile/verification"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <IdentityVerification />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/profile/cv"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <MyCv />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/profile/linkedin"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <MyLinkedin />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/profile/portfolio"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <MyPortfolio />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/profile/portfolio/:itemId"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <RealizationDetail />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/messages"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <Discussions />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/messages/:id"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              {/* Full-screen thread, like the claim conversation next door:
                  the tab bar would eat the composer on a short screen. */}
              <AppShell withNav={false} ownsViewport>
                <Discussion />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/claims"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <Claims />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/claims/new"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <CreateClaim />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/claims/:id"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              {/* Full-screen conversation, like a WhatsApp chat — no tab bar. */}
              <AppShell withNav={false} ownsViewport>
                <Claim />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      {/*
        « Offres d'emploi »: the open offers of the businesses on Rabotka
        Business, public. Applying needs no account: it goes to the same
        endpoint as the business's careers page.
      */}
      <Route
        path="/job-board"
        element={
          <Suspense fallback={<PageLoader />}>
            <LandingLayout>
              <JobBoard />
            </LandingLayout>
          </Suspense>
        }
      />
      <Route
        path="/job-board/:slug/:reference"
        element={
          <Suspense fallback={<PageLoader />}>
            <LandingLayout>
              <JobBoardOffer />
            </LandingLayout>
          </Suspense>
        }
      />
      <Route
        path="/job-board/:slug/:reference/apply"
        element={
          <Suspense fallback={<PageLoader />}>
            <LandingLayout>
              <JobBoardApply />
            </LandingLayout>
          </Suspense>
        }
      />
      <Route
        path="/terms"
        element={
          <Suspense fallback={<PageLoader />}>
            <LandingLayout>
              <Terms />
            </LandingLayout>
          </Suspense>
        }
      />
      {/*
        The integration guide for "Login with Rabotka". The API's discovery
        document names this URL as `service_documentation`, so a partner's OIDC
        client points its developers here — it is part of the protocol surface,
        not a marketing page, and the path must not move without updating
        `oauth-discovery.controller.ts`.
      */}
      <Route
        path="/developers/api-documentation"
        element={
          <Suspense fallback={<PageLoader />}>
            <LandingLayout>
              <DevelopersApiDocumentation />
            </LandingLayout>
          </Suspense>
        }
      />
      {/* In the WhatsApp message sent after sign-up (backend, installAppText). */}
      <Route
        path="/install"
        element={
          <Suspense fallback={<PageLoader />}>
            <LandingLayout>
              <Install />
            </LandingLayout>
          </Suspense>
        }
      />
      <Route
        path="/privacy"
        element={
          <Suspense fallback={<PageLoader />}>
            <LandingLayout>
              <Privacy />
            </LandingLayout>
          </Suspense>
        }
      />
      <Route
        path="/cookies"
        element={
          <Suspense fallback={<PageLoader />}>
            <LandingLayout>
              <Cookies />
            </LandingLayout>
          </Suspense>
        }
      />
      <Route
        path="/contacted-profiles"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <ContactedProfiles />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/dashboard"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <EmployerDashboard />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/job-offers/new"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <CreateJobOffer />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/job-offers/:id/edit"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <EditJobOffer />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/job-offers/:id"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <AppShell>
                <MissionDetail />
              </AppShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/login"
        element={
          <Suspense fallback={<PageLoader />}>
            <PublicShell>
              <Login />
            </PublicShell>
          </Suspense>
        }
      />
      {/*
        "Login with Rabotka". Reached only by a redirect from the API's
        /oauth/authorize, never linked from inside the app.

        Rendered bare — no AppShell, no PublicShell. This page is somebody
        else's login dialog, usually running in a ~480x720 popup opened by a
        partner site. Rabotka's app chrome would frame it as a page of this app,
        which it is not: the user is deciding whether to trust a third party,
        and every pixel of surrounding product furniture makes that decision
        harder to see. The page centres itself instead.

        Deliberately NOT behind AuthGuard: a visitor arriving from a partner
        site usually has no session yet, and this page's whole job is to
        establish one. AuthGuard would bounce them to /login, which loses the
        interaction id and with it the partner's authorization request.
      */}
      {/*
        Opened from the WhatsApp consent request. Signed in by the link's
        one-tap code; full-page and shell-less, like the login consent.
      */}
      <Route
        path="/identity-checks/:id"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <IdentityCheck />
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/oauth/consent"
        element={
          <Suspense fallback={<PageLoader />}>
            <OAuthConsent />
          </Suspense>
        }
      />
      <Route
        path="/onboarding/avatar"
        element={
          <Suspense fallback={<AppSkeleton />}>
            <AuthGuard>
              <PublicShell>
                <OnboardingAvatar />
              </PublicShell>
            </AuthGuard>
          </Suspense>
        }
      />
      <Route
        path="/onboarding/success"
        element={
          <Suspense fallback={<PageLoader />}>
            <PublicShell>
              <OnboardingSuccess />
            </PublicShell>
          </Suspense>
        }
      />
      <Route
        path="/onboarding/error"
        element={
          <Suspense fallback={<PageLoader />}>
            <PublicShell>
              <OnboardingError />
            </PublicShell>
          </Suspense>
        }
      />
      <Route
        path="/verify/whatsapp"
        element={
          <Suspense fallback={<PageLoader />}>
            <VerifyWhatsApp />
          </Suspense>
        }
      />
      {/* A partner app's wallet top-up: a full-width web checkout, outside
          the app's phone-width shell, for a payer with no Rabotka account. */}
      <Route
        path="/checkout/:token"
        element={
          <Suspense fallback={<PageLoader />}>
            <PartnerCheckout />
          </Suspense>
        }
      />
      <Route
        path="/pay/:token"
        element={
          <Suspense fallback={<PageLoader />}>
            <PublicShell>
              <Pay />
            </PublicShell>
          </Suspense>
        }
      />
      {/* A Rabotka event's visio, by the personal link (no account). */}
      <Route
        path="/meeting/:room"
        element={
          <Suspense fallback={<PageLoader />}>
            <Reunion />
          </Suspense>
        }
      />
      <Route
        path="/s/:code"
        element={
          <Suspense fallback={<PageLoader />}>
            <LoginLink />
          </Suspense>
        }
      />
      <Route
        path="/r/:hash"
        element={
          <Suspense fallback={<PageLoader />}>
            <AdRedirect />
          </Suspense>
        }
      />
      {/* « Test pratique » from a business, taken here: no AuthGuard (the
          signed link is the key), and no tabs to wander off to mid-test. */}
      <Route
        path="/practical-test/:token"
        element={
          <Suspense fallback={<PageLoader />}>
            <PublicShell>
              <PracticalTest />
            </PublicShell>
          </Suspense>
        }
      />
      {/* « Références » a business asked: the worker names them here. */}
      <Route
        path="/references/:token"
        element={
          <Suspense fallback={<PageLoader />}>
            <PublicShell>
              <References />
            </PublicShell>
          </Suspense>
        }
      />
      <Route
        path="/p/:slug"
        element={
          <Suspense fallback={<PageLoader />}>
            <PublicShell>
              <PublicPortfolio />
            </PublicShell>
          </Suspense>
        }
      />
      {/* Public, like the portfolio it belongs to — no AuthGuard. */}
      <Route
        path="/p/:slug/r/:itemId"
        element={
          <Suspense fallback={<PageLoader />}>
            <PublicShell>
              <RealizationDetail />
            </PublicShell>
          </Suspense>
        }
      />
      <Route
        path="*"
        element={
          <Suspense fallback={<PageLoader />}>
            <LegacyOrNotFound />
          </Suspense>
        }
      />
    </Routes>
    </>
  );
}
