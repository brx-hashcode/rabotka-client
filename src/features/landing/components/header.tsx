import { useCallback } from "react";
import { useScroll } from "@/hooks/use-scroll";
import { navLinks } from "@/content/landing/navigation";
import { headerContent } from "@/content/landing/header";
import rabotkaLogo from "@/assets/rabotka-logo.png?format=webp";
import { Link, useLocation, useNavigate } from "react-router";
import { LoginButton } from "@/features/landing/components/login-button";
import { MobileLoginButton } from "@/features/landing/components/mobile-login-button";
import { headerHeight } from "@/features/landing/header-height";

export function Header({ banner }: Readonly<{ banner?: React.ReactNode }>) {
  const isScrolled = useScroll(50);
  const location = useLocation();
  const navigate = useNavigate();
  const isDeveloperDocs = location.pathname.startsWith("/developers");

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
                className="text-muted-foreground hover:text-foreground transition-colors font-medium"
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
          {!isDeveloperDocs && (
            <>
              <div className="hidden md:block">
                <LoginButton />
              </div>

              <div className="md:hidden">
                <MobileLoginButton />
              </div>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
