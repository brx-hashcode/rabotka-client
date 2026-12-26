import { Header } from "../components/header";
import { Footer } from "../components/footer";
import { ScrollToTop } from "../components/scroll-to-top";
import { useIsMobile } from "@/hooks/use-mobile";
import { STATUS_BAR, useStatusBarColor } from "@/hooks/use-status-bar-color";
import { useLocation } from "react-router";
import { BusinessBanner } from "../components/business-banner";
import { useBusinessBanner } from "../business-banner-state";
import { InstallPrompt } from "@/features/install/install-prompt";
import { isInstallPage } from "@/features/install/install-prompt-state";

type LandingLayoutProps = {
  readonly children: React.ReactNode;
};

export function LandingLayout({ children }: Readonly<LandingLayoutProps>) {
  const isMobile = useIsMobile();
  const location = useLocation();
  const isLanding = location.pathname === "/";
  const shouldShowScrollToTop = !isMobile || isLanding;
  // A company or an organization: the bar above the header sends them to Rabotka Business.
  const businessBanner = useBusinessBanner();
  useStatusBarColor(businessBanner.shown ? STATUS_BAR.lime : STATUS_BAR.site);

  return (
    // A column, so a short page stretches its content and the footer sits at
    // the bottom of the window instead of leaving empty space below it.
    <div className="theme-classic min-h-screen bg-background text-foreground flex w-full flex-col">
      <Header banner={businessBanner.shown && <BusinessBanner onDismiss={businessBanner.dismiss} />} />
      {/* The header is fixed: the page starts below the bar too, each page's own offset unchanged. */}
      <main className={`w-full flex-1 ${businessBanner.shown ? "pt-9" : ""}`}>{children}</main>
      <Footer />
      {shouldShowScrollToTop && <ScrollToTop />}
      {isInstallPage(location.pathname) && <InstallPrompt className="theme-classic" />}
    </div>
  );
}
