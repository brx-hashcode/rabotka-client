import { motion } from "framer-motion";
import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import heroImage from "@/assets/hero-image-1.avif?format=webp";
import heroImageAvif from "@/assets/hero-image-1.avif";
import rabotkaLogo from "@/assets/rabotka-logo.png?format=webp";
import { heroContent } from "@/content/landing/hero";
import { config } from "@/config";
import { trackWhatsAppClick } from "@/lib/analytics/events";
import { useBoardPreview } from "@/features/job-board/use-board-preview";

const flowGuides = [
  { label: "Guide travailleurs", href: "#flow-travailleurs" },
  { label: "Guide recruteurs", href: "#flow-recruteurs" },
] as const;

export function HeroSection() {
  const { title, description, cta, stats, floatingCard, imageAlt } =
    heroContent;
  const { total } = useBoardPreview();

  const handleGuideClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    e.preventDefault();
    const element = document.getElementById(href.slice(1));
    if (element) {
      const offsetPosition =
        element.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: offsetPosition, behavior: "smooth" });
    }
  };

  return (
    <section className="relative overflow-hidden bg-linear-to-br from-background via-background to-whatsapp-light pt-28 pb-12 lg:pt-36 lg:pb-16">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-whatsapp/10 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-accent/10 blur-3xl" />
        {/* Fades into the page, so the hero has no hard bottom edge. */}
        <div className="absolute inset-x-0 bottom-0 h-48 bg-linear-to-b from-transparent to-background" />
      </div>

      <div className="section-container relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center lg:text-left space-y-8"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className="space-y-4"
            >

              <h1 className="font-display text-4xl sm:text-5xl lg:text-5xl font-extrabold text-foreground leading-tight text-balance mb-6">
                {title.main}{" "}
                <span className="text-whatsapp-dark">{title.highlight}</span>
              </h1>

              <p className="text-lg sm:text-xl text-muted-foreground max-w-xl mx-auto lg:mx-0">
                {description}
              </p>
            </motion.div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <Button variant="hero" size="lg" asChild>
                <a
                  href={config.whatsapp.links.worker}
                  onClick={() => trackWhatsAppClick("worker", "hero")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {cta.primary}
                </a>
              </Button>
              <Button variant="hero-outline" size="lg" asChild>
                <a
                  href={config.whatsapp.links.employer}
                  onClick={() => trackWhatsAppClick("employer", "hero")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {cta.secondary}
                </a>
              </Button>
            </div>

            {/* A third way in, after the two WhatsApp ones: a job in a company,
                applied to on the site with a CV. Only once there are offers. */}
            {total > 0 && (
              <p className="text-muted-foreground">
                Un emploi en entreprise ?{" "}
                <Link
                  to="/job-board"
                  className="inline-flex items-center gap-1 font-semibold text-whatsapp-dark underline-offset-4 hover:underline"
                >
                  Voir les {total} offres
                  <ArrowRight className="size-4" />
                </Link>
              </p>
            )}

            <div className="sr-only">
              {flowGuides.map((guide) => (
                <a
                  key={guide.href}
                  href={guide.href}
                  onClick={(e) => handleGuideClick(e, guide.href)}
                  className="text-whatsapp-dark hover:text-whatsapp font-medium underline-offset-4 hover:underline transition-colors"
                >
                  {guide.label}
                </a>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="flex items-center justify-center flex-wrap lg:justify-start gap-x-6 gap-y-2 text-sm text-muted-foreground"
            >
              {stats.map((stat) => (
                <div key={stat.label} className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-whatsapp animate-pulse-soft" />
                  <span>{stat.label}</span>
                </div>
              ))}
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="relative"
          >
            <div className="relative rounded-3xl overflow-hidden">
              <picture>
                <source srcSet={heroImageAvif} type="image/avif" />
                <source srcSet={heroImage} type="image/webp" />
                <img
                  src={heroImage}
                  alt={imageAlt}
                  className="w-full h-auto object-cover aspect-4/3"
                  fetchPriority="high"
                  width={1200}
                  height={900}
                />
              </picture>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1 }}
                className="absolute bottom-6 left-6 right-6 bg-card/95 backdrop-blur-sm rounded-2xl p-4 shadow-medium animate-float"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-background flex items-center justify-center shrink-0 overflow-hidden p-1">
                    <img
                      src={rabotkaLogo}
                      alt="Rabotka"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground text-sm">
                      {floatingCard.title}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {floatingCard.subtitle}
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
