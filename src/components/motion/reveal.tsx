"use client";

import { motion, type Easing, type Variants } from "motion/react";

export const EASE: Easing = [0.16, 1, 0.3, 1];

const VIEWPORT = { once: false, margin: "-15% 0px -15% 0px", amount: 0.2 as const };

/**
 * Fades, rises, and settles a section into view every time it crosses into
 * the viewport, in either scroll direction — scrolling back up visibly
 * un-reveals it, scrolling down re-reveals it. Scroll position only ever
 * decides WHEN this fires (in-view or not), never drives the animated
 * values continuously, so it can't hijack scrolling or jump content around.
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
      initial={{ opacity: 0, y: 36, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.65, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

const GROUP: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
};

const ITEM_VARIANTS: Record<"up" | "left" | "right", Variants> = {
  up: {
    hidden: { opacity: 0, y: 28, scale: 0.96 },
    show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: EASE } },
  },
  left: {
    hidden: { opacity: 0, x: -48 },
    show: { opacity: 1, x: 0, transition: { duration: 0.55, ease: EASE } },
  },
  right: {
    hidden: { opacity: 0, x: 48 },
    show: { opacity: 1, x: 0, transition: { duration: 0.55, ease: EASE } },
  },
};

/** Wraps a grid/list of cards: RevealGroup around the container, RevealItem around each card. */
export function RevealGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div className={className} initial="hidden" whileInView="show" viewport={VIEWPORT} variants={GROUP}>
      {children}
    </motion.div>
  );
}

export function RevealItem({
  children,
  className,
  direction = "up",
}: {
  children: React.ReactNode;
  className?: string;
  direction?: "up" | "left" | "right";
}) {
  return (
    <motion.div className={className} variants={ITEM_VARIANTS[direction]}>
      {children}
    </motion.div>
  );
}
