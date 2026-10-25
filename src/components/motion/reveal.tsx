"use client";

import { motion, type Easing } from "motion/react";

const EASE: Easing = [0.16, 1, 0.3, 1];

/**
 * Fades + rises a section into view once, the first time it crosses into the
 * viewport. Scroll position never drives the animation (no scroll-linked
 * transforms), so it can't hijack scrolling or jump content around.
 *
 * Respects prefers-reduced-motion via the app-wide <MotionConfig
 * reducedMotion="user"> in the root layout — no per-component branching
 * needed here.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px 0px -80px 0px" }}
      transition={{ duration: 0.5, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}
