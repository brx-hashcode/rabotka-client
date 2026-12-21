import { useCallback, useState } from "react";
import { Briefcase, Menu } from "lucide-react";
import { useScroll } from "@/hooks/use-scroll";
import { navLinks } from "@/content/landing/navigation";
import { headerContent } from "@/content/landing/header";
import rabotkaLogo from "@/assets/rabotka-logo.png?format=webp";
import { Link, useLocation, useNavigate } from "react-router";
import { LoginButton } from "@/features/landing/components/login-button";
import { MobileLoginButton } from "@/features/landing/components/mobile-login-button";
import { headerHeight } from "@/features/landing/header-height";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** Where a company recruits: the header's button on the job board, whose readers are candidates already. */
const RECRUIT_URL = "https://business.rabotka.work/?utm_source=rabotka.work&utm_medium=job_board_header";
const JOB_BOARD = "/job-board";

export function Header({ banner }: Readonly<{ banner?: React.ReactNode }>) {
  const isScrolled = useScroll(50);
  const location = useLocation();
  const navigate = useNavigate();
  const isDeveloperDocs = location.pathname.startsWith("/developers");
  // On the job board the visitor is a candidate with « Postuler » in front of
  // them: « Commencer » on WhatsApp would pull them away from it. The header
  // speaks to the other reader there, the company that wants its offers listed.
  const isJobBoard = location.pathname.startsWith(JOB_BOARD);
  const [menuOpen, setMenuOpen] = useState(false);
  // On a phone the links live in the menu, the job board first: it is the
  // one page there, the others are parts of the home page.
  const menuLinks = [
    ...navLinks.filter((l) => l.href === JOB_BOARD),
    ...navLinks.filter((l) => l.href !== JOB_BOARD),
  ];

  const scrollToElement = useCallback((id: string, retries = 5) => {
    const element = document.getElementById(id);
    if (element) {
      const headerOffset = headerHeight();
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.scrollY - headerOffset;
      window.scrollTo({ top: offsetPosition, behavior: "smooth" });
    } else if (retries > 0) {
      setTimeout(() => scrollToElement(id, retries - 1), 100);
    }
  }, []);

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (href.startsWith("#")) {
      e.preventDefault();
      const id = href.slice(1);

      if (location.pathname === "/") {
        scrollToElement(id);
      } else {
        navigate("/");
        setTimeout(() => scrollToElement(id), 150);
      }
    } else {
      // A page of the site: in the app, without the browser reloading it.
      e.preventDefault();
      navigate(href);
    }
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-background/80 backdrop-blur-lg border-b border-border/50"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      {banner}
      <nav className="section-container">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <Link to="/" className="flex items-center gap-2">
            <img
              src={rabotkaLogo}
              alt={headerContent.logo.alt}
              className="w-10 h-10 object-contain mix-blend-multiply"
            />
            <div className="flex flex-col leading-none">
              <span className="font-display text-xl font-bold text-foreground">
                {headerContent.logo.brandName}
              </span>
              <span className="text-[11px] text-muted-foreground leading-none">
                {headerContent.logo.slogan}
              </span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                aria-current={link.href === JOB_BOARD && isJobBoard ? "page" : undefined}
                className="text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground transition-colors font-medium"
              >
                {link.label}
              </a>
            ))}
          </div>

          {/*
            No sign-up CTA on the developer documentation.

            The reader there is a partner's engineer wiring up an integration,
            not someone deciding whether to join Rabotka — "Commencer" would
            point them at a worker signup that is nothing to do with why they
            came. Credentials are issued by an administrator, and the page says
            so; a button offering otherwise contradicts it.
          */}
          <div className="flex items-center gap-2">
            {!isDeveloperDocs &&
              (isJobBoard ? (
                <Button variant="whatsapp" asChild>
                  <a href={RECRUIT_URL}>Recruter</a>
                </Button>
              ) : (
                <>
                  <div className="hidden md:block">
                    <LoginButton />
                  </div>
                  <div className="md:hidden">
                    <MobileLoginButton />
                  </div>
                </>
              ))}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={headerContent.menu.openLabel}
              className="flex size-10 items-center justify-center rounded-full bg-card md:hidden"
            >
              <Menu className="size-5" />
            </button>
          </div>
        </div>
      </nav>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="right"
          // Rendered outside the landing's wrapper: it takes the landing's colours itself.
          className="theme-classic flex w-[85vw] max-w-sm flex-col gap-6 border-0 bg-background text-foreground"
          // No focus ring drawn on the close button as the menu opens.
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <SheetHeader className="text-left">
            <SheetTitle className="font-display text-xl">Menu</SheetTitle>
          </SheetHeader>
          <ul className="space-y-1">
            {menuLinks.map((link) => {
              const board = link.href === JOB_BOARD;
              return (
                <li key={link.label}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      setMenuOpen(false);
                      handleNavClick(e, link.href);
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl px-4 py-3 text-base font-medium transition-colors",
                      board ? "bg-lime text-lime-foreground" : "text-foreground hover:bg-card",
                    )}
                  >
                    {board && <Briefcase className="size-5" />}
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
          {!isDeveloperDocs && !isJobBoard && (
            <div className="mt-auto space-y-2 pb-[env(safe-area-inset-bottom)]">
              <p className="text-sm text-muted-foreground">Missions et recrutement de travailleurs, sur WhatsApp.</p>
              <MobileLoginButton />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </header>
  );
}

