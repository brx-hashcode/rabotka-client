import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { GraduationCap } from "lucide-react";
import { prepareContent } from "@/content/landing/prepare";

/** « Préparez vos candidatures »: practice, voice answers, tests and references, laid out like the trust section. */
export function PrepareSection() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section id="prepare" className="py-20 lg:py-32 bg-muted/40" ref={ref}>
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto mb-16"
        >
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-whatsapp-light mb-6">
            <GraduationCap className="w-8 h-8 text-whatsapp-dark" />
          </div>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground leading-tight mb-6">
            {prepareContent.title}
          </h2>
          <p className="text-lg text-muted-foreground">{prepareContent.description}</p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {prepareContent.features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.3 + index * 0.1 }}
              className="p-6 rounded-3xl bg-card shadow-soft"
            >
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-whatsapp/10 mb-5">
                <feature.icon className="w-6 h-6 text-whatsapp" />
              </div>
              <h3 className="font-display text-lg font-bold text-foreground mb-2">{feature.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
