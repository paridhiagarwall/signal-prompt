"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, Mic, Image as ImageIcon, FileText } from "lucide-react";
import { motion, useReducedMotion, useScroll, useTransform, type Easing, type Variants } from "motion/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/components/auth/auth-provider";
import {
  HERO_HEADLINE,
  HERO_PRIMARY_CTA,
  HERO_SECONDARY_CTA,
  HERO_SUPPORTING,
} from "@/lib/brand";

const EASE: Easing = [0.16, 1, 0.3, 1];

const CONTAINER: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};

const ITEM: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

export function Hero() {
  const { user, configured } = useAuth();
  const signedIn = configured && Boolean(user);

  const reduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  // Each decorative shape drifts at its own rate as the hero scrolls past —
  // the depth cue that makes a flat hero feel like it has layers. Transform
  // only (no opacity flicker), purely decorative (aria-hidden), and skipped
  // entirely under prefers-reduced-motion (useScroll/useTransform aren't
  // covered by the app-wide MotionConfig, unlike whileInView/animate).
  const blobY = useTransform(scrollYProgress, [0, 1], reduceMotion ? [0, 0] : [0, 140]);
  const blobRotate = useTransform(scrollYProgress, [0, 1], reduceMotion ? [0, 0] : [0, 25]);
  const previewY = useTransform(scrollYProgress, [0, 1], reduceMotion ? [0, 0] : [0, -36]);

  return (
    <section ref={sectionRef} className="relative overflow-hidden border-b border-border">
      <motion.div
        aria-hidden
        style={{ y: blobY, rotate: blobRotate }}
        className="pointer-events-none absolute -right-24 top-0 -z-10 h-[460px] w-[640px] bg-[radial-gradient(closest-side,theme(colors.accent)_0%,transparent_100%)] opacity-70"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-16 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-24 lg:pb-28">
        <motion.div initial="hidden" animate="show" variants={CONTAINER}>
          <motion.h1
            variants={ITEM}
            className="text-balance font-sans text-4xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem]"
          >
            {HERO_HEADLINE}
          </motion.h1>
          <motion.p
            variants={ITEM}
            className="mt-5 max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground"
          >
            {HERO_SUPPORTING}
          </motion.p>
          <motion.div variants={ITEM} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              asChild
              className="gap-2 rounded-full px-6 transition-colors duration-[400ms]"
            >
              <Link href={signedIn ? "/app" : "/signup?next=%2Fapp"}>
                {HERO_PRIMARY_CTA}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              asChild
              className="rounded-full border-primary/30 bg-primary/10 px-6 text-primary transition-colors duration-[400ms] hover:border-primary hover:bg-primary hover:text-primary-foreground"
            >
              <Link href="/templates">{HERO_SECONDARY_CTA}</Link>
            </Button>
          </motion.div>
          <motion.p variants={ITEM} className="mt-6 text-xs text-muted-foreground">
            No credit card. Free account required, with sessions signed in for one hour at a time.
          </motion.p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: EASE, delay: 0.25 }}
          style={{ y: previewY }}
        >
          <ProductPreview />
        </motion.div>
      </div>
    </section>
  );
}

function ProductPreview() {
  return (
    <div className="relative">
      <div className="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-br from-primary/10 via-transparent to-teal/10" />
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-foreground/5">
        <div className="flex items-center justify-between border-b border-border bg-stone/50 px-4 py-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
          </div>
          <Badge className="bg-primary/10 text-primary hover:bg-primary/10">Claude Sonnet 5.5</Badge>
        </div>

        <div className="grid gap-px bg-border sm:grid-cols-2">
          <div className="space-y-3 bg-card p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Source material
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-2.5">
              <Mic className="h-4 w-4 shrink-0 text-primary" />
              <span className="text-xs text-foreground">voice-note-standup.m4a</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-2.5">
              <ImageIcon className="h-4 w-4 shrink-0 text-teal" />
              <span className="text-xs text-foreground">dashboard-sketch.png</span>
            </div>
            <div className="flex items-start gap-2 rounded-lg border border-border bg-background p-2.5">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="text-xs leading-relaxed text-foreground">
                &ldquo;Needs a usage chart, filters by date, must work on mobile.&rdquo;
              </span>
            </div>
          </div>

          <div className="space-y-2.5 bg-card p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" />
              Generated prompt
            </p>
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="font-mono text-[11px] font-semibold text-primary">## Objective</p>
              <p className="mt-1 text-xs leading-relaxed text-foreground">
                Build a usage dashboard with date filters…
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="font-mono text-[11px] font-semibold text-teal-text">## Requirements</p>
              <p className="mt-1 text-xs leading-relaxed text-foreground">
                Chart, date-range filter, responsive on mobile…
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
