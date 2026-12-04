"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Camera,
  Download,
  FileText,
  Layers,
  Presentation,
  ShieldCheck,
  Sparkles,
  WifiOff,
  BookOpen,
} from "lucide-react";
import { InstallPromptCard, usePwaInstall } from "./InstallPromptCard";
import { withBasePath } from "@/lib/basePath";

gsap.registerPlugin(ScrollTrigger);

interface WelcomeViewProps {
  onEnterStudio: () => void;
}

const SUBJECT_ACCORDION = [
  {
    id: "filipino",
    name: "Filipino",
    grade: "Grade 1 & Kinder 2",
    format: "DepEd MATATAG Banghay-Aralin",
    detail:
      "Four-column layout with DO 3 s. 2026 Annex AI declaration, Augustinian Core Values, five-part discussion, and quiz items.",
    seed: "notebook-yellow",
  },
  {
    id: "language",
    name: "Language",
    grade: "Kinder 2",
    format: "LCCP Institutional Plan",
    detail:
      "Phonics, stories, and oral drills formatted with Catholic Values Statement, Routine Activities, Learning Strategies, and three Signatories.",
    seed: "classroom-books",
  },
  {
    id: "science",
    name: "Science",
    grade: "Kinder 2",
    format: "LCCP Institutional Plan",
    detail:
      "Hands-on discovery lessons paired with wordless 2D storybook illustrations and quick classroom assessments.",
    seed: "botanical-desk",
  },
  {
    id: "math",
    name: "Mathematics",
    grade: "Kinder 2",
    format: "LCCP Institutional Plan",
    detail:
      "Visual number concepts, guided practice prompts, and matching SlideBot decks ready for iPad classroom projection.",
    seed: "pastel-geometry",
  },
  {
    id: "rve",
    name: "RVE",
    grade: "Kinder 2",
    format: "Portrait & 5-Col ADIDSE",
    detail:
      "Switch smoothly between LCCP Portrait (Weeks 9 to 15) and the 5-Column Landscape ADIDSE Scripture layout (Weeks 1 to 8).",
    seed: "morning-light",
  },
];

const MARQUEE_ITEMS = [
  "DepEd MATATAG K-12",
  "LCCP Institutional Plan",
  "5-Column ADIDSE",
  "SlideBot AI 2.0 Decks",
  "Official Word .docx",
  "iOS & Android Share Sheet",
  "Offline Tesseract OCR",
  "2D Storybook Art",
];

export const WelcomeView: React.FC<WelcomeViewProps> = ({ onEnterStudio }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [activeSubject, setActiveSubject] = useState<string>("filipino");
  const { canOneTapInstall, triggerInstall } = usePwaInstall();

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".hero-stagger", {
        opacity: 0,
        y: 24,
        duration: 0.85,
        stagger: 0.1,
        ease: "power3.out",
      });

      gsap.utils.toArray<HTMLElement>(".gsap-scale-media").forEach((el) => {
        gsap.fromTo(
          el,
          { scale: 0.86, opacity: 0.65 },
          {
            scale: 1,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top 90%",
              end: "center 55%",
              scrub: true,
            },
          }
        );
      });

      gsap.utils.toArray<HTMLElement>(".gsap-stack-card").forEach((card) => {
        gsap.fromTo(
          card,
          { y: 36, opacity: 0.4 },
          {
            y: 0,
            opacity: 1,
            ease: "power2.out",
            scrollTrigger: {
              trigger: card,
              start: "top 88%",
              end: "top 55%",
              scrub: true,
            },
          }
        );
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const scrollToInstall = () => {
    const el = document.getElementById("install-studio");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div ref={rootRef} className="min-h-screen bg-canvas text-espresso-900 relative">
      {/* Ambient Buttercream & Blush Mesh Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden -z-10"
      >
        <div className="absolute -top-32 left-1/4 w-[38rem] h-[38rem] rounded-full bg-butter-200/45 blur-[120px]" />
        <div className="absolute top-1/3 -right-24 w-[28rem] h-[28rem] rounded-full bg-blush-100/60 blur-[110px]" />
        <div className="absolute bottom-0 left-0 w-[30rem] h-[30rem] rounded-full bg-butter-100/70 blur-[100px]" />
      </div>

      {/* Floating Glass Pill Navigation */}
      <header className="sticky top-0 z-40 pt-safe px-4 sm:px-6 pt-4">
        <nav className="max-w-5xl mx-auto rounded-full bg-butter-100/80 backdrop-blur-xl border border-borderMuted px-4 sm:px-6 py-2.5 shadow-butter flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={withBasePath("/icons/icon-192.png")}
              alt="Kat's Studio monogram"
              className="w-9 h-9 rounded-xl border border-butter-300 shadow-xs"
            />
            <div>
              <span className="font-display font-semibold text-sm sm:text-base text-espresso-900 block leading-none">
                Kat&apos;s Studio
              </span>
              <span className="text-[11px] text-espresso-600 hidden sm:block mt-0.5">
                La Consolacion College - Pasig
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={scrollToInstall}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-espresso-800 hover:bg-butter-200/70 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
            <button
              type="button"
              onClick={onEnterStudio}
              className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-full bg-espresso-900 hover:bg-espresso-800 text-canvas text-xs sm:text-sm font-semibold shadow-sm transition-all active:scale-[0.98] min-h-[40px]"
            >
              <span>Open Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </nav>
      </header>

      <main className="overflow-x-hidden w-full max-w-full">
        {/* ATTENTION: Cinematic Center Hero (2-3 line iron rule + inline typography image) */}
        <section className="px-4 sm:px-8 pt-16 pb-20 md:pt-28 md:pb-32">
          <div className="max-w-5xl mx-auto text-center space-y-8">
            <h1
              className="hero-stagger font-display font-semibold tracking-tight text-espresso-900 mx-auto max-w-5xl leading-[1.08]"
              style={{ fontSize: "clamp(2.4rem, 5vw, 4.75rem)" }}
            >
              Snap textbook{" "}
              <span
                className="inline-block w-16 h-8 sm:w-24 sm:h-11 rounded-full align-middle mx-1.5 bg-cover bg-center border-2 border-butter-300 shadow-sm grayscale-[15%] contrast-110"
                style={{
                  backgroundImage:
                    "url('https://picsum.photos/seed/kat-textbook-pages/480/240')",
                }}
              />{" "}
              pages, ship ready lesson plans anywhere.
            </h1>

            <p className="hero-stagger text-base sm:text-lg text-espresso-600 max-w-2xl mx-auto leading-relaxed">
              Designed for Ms. Kathrynn Ross L. Acola on iPhone, iPad, and Android. Capture a page, refine every cell in warm buttercream comfort, and share official DepEd MATATAG or LCCP documents in seconds.
            </p>

            <div className="hero-stagger flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={onEnterStudio}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-butter-400 hover:bg-butter-300 text-espresso-900 font-semibold text-base shadow-honey transition-all active:scale-[0.98] min-h-[52px]"
              >
                <Sparkles className="w-4 h-4" />
                <span>Open Kat&apos;s Studio</span>
              </button>

              {canOneTapInstall ? (
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-espresso-900 hover:bg-espresso-800 text-canvas font-semibold text-base transition-all active:scale-[0.98] min-h-[52px]"
                >
                  <Download className="w-4 h-4" />
                  <span>Install App on Device</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={scrollToInstall}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-butter-100 hover:bg-butter-200 border border-borderMuted text-espresso-900 font-semibold text-base transition-all active:scale-[0.98] min-h-[52px]"
                >
                  <Download className="w-4 h-4" />
                  <span>Install on iPhone, iPad &amp; Android</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* INTEREST: Gapless 4-Card Bento Grid (6-col desktop interlocking: 4+2 / 2+4) */}
        <section className="px-4 sm:px-8 py-16 md:py-28">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="max-w-3xl space-y-3">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-espresso-900">
                Built for real classroom prep on touchscreens.
              </h2>
              <p className="text-sm sm:text-base text-espresso-600">
                Every workflow from the original studio works seamlessly from your camera roll, tablet split-screen, or offline commute.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 grid-flow-dense gap-4">
              {/* Card 1: col-span-4 */}
              <div className="md:col-span-4 group relative overflow-hidden rounded-3xl bg-butter-100 border border-borderMuted p-6 sm:p-8 flex flex-col justify-between min-h-[270px]">
                <div className="relative z-10 max-w-md space-y-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-surface border border-borderMuted flex items-center justify-center text-espresso-900">
                    <Camera className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-espresso-900">
                    Direct Camera Snap &amp; Compression
                  </h3>
                  <p className="text-sm text-espresso-700 leading-relaxed">
                    Open the rear camera straight from the studio, snap multiple textbook pages, and let smart client compression shrink photos 10x before scanning.
                  </p>
                </div>
                <div className="mt-6 rounded-2xl overflow-hidden border border-borderMuted h-40">
                  <img
                    src="https://picsum.photos/seed/pastel-books-desk/1200/600"
                    alt="Textbook pages arranged on a sunlit desk"
                    className="w-full h-full object-cover opacity-90 contrast-110 saturate-75 group-hover:scale-105 transition-transform duration-700 ease-out"
                  />
                </div>
              </div>

              {/* Card 2: col-span-2 */}
              <div className="md:col-span-2 group relative overflow-hidden rounded-3xl bg-blush-50 border border-blush-200 p-6 sm:p-7 flex flex-col justify-between min-h-[270px]">
                <div className="space-y-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-surface border border-blush-200 flex items-center justify-center text-espresso-900">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-espresso-900">
                    Exact MATATAG &amp; LCCP Word Files
                  </h3>
                  <p className="text-sm text-espresso-700 leading-relaxed">
                    Exports official Word (.docx) documents complete with La Consolacion College Pasig crests, banner, and signatories via iOS &amp; Android Share Sheet.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-blush-200/80 flex items-center justify-between text-xs font-semibold text-espresso-800">
                  <span>Word .docx &amp; PDF</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Card 3: col-span-2 */}
              <div className="md:col-span-2 group relative overflow-hidden rounded-3xl bg-surface border border-borderMuted p-6 sm:p-7 flex flex-col justify-between min-h-[270px]">
                <div className="space-y-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-butter-100 border border-borderMuted flex items-center justify-center text-espresso-900">
                    <WifiOff className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-espresso-900">
                    Cloud Vision + Offline OCR
                  </h3>
                  <p className="text-sm text-espresso-600 leading-relaxed">
                    Powered by the built-in multimodal AI scanner with automatic failover to on-device Tesseract.js OCR whenever Wi-Fi drops.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-borderMuted flex items-center justify-between text-xs font-semibold text-espresso-700">
                  <span>Zero extra API keys needed</span>
                  <ShieldCheck className="w-4 h-4 text-butter-600" />
                </div>
              </div>

              {/* Card 4: col-span-4 */}
              <div className="md:col-span-4 group relative overflow-hidden rounded-3xl bg-butter-200/70 border border-borderMuted p-6 sm:p-8 flex flex-col justify-between min-h-[270px]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center h-full">
                  <div className="space-y-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-surface border border-borderMuted flex items-center justify-center text-espresso-900">
                      <Presentation className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-2xl font-semibold text-espresso-900">
                      SlideBot AI 2.0 &amp; Storybook Art
                    </h3>
                    <p className="text-sm text-espresso-700 leading-relaxed">
                      Generates playful 10-slide editable PowerPoint decks and 2D children&apos;s storybook scenes ready to AirDrop or present from an iPad.
                    </p>
                  </div>
                  <div className="rounded-2xl overflow-hidden border border-borderMuted h-44 sm:h-full">
                    <img
                      src="https://picsum.photos/seed/warm-sunlit-art/900/700"
                      alt="Classroom presentation inspiration"
                      className="w-full h-full object-cover opacity-90 contrast-110 group-hover:scale-105 transition-transform duration-700 ease-out"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Infinite Marquee */}
        <section className="py-8 border-y border-borderMuted bg-butter-100/60 overflow-hidden">
          <div className="animate-butter-marquee flex items-center gap-8 whitespace-nowrap">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <div key={idx} className="inline-flex items-center gap-3 text-espresso-800">
                <BookOpen className="w-4 h-4 text-butter-600 shrink-0" />
                <span className="font-display text-base sm:text-lg font-medium tracking-tight">
                  {item}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* DESIRE: Horizontal Accordion for the 5 Subjects */}
        <section className="px-4 sm:px-8 py-20 md:py-32">
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="max-w-3xl space-y-2">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-espresso-900">
                All five subjects, routed cleanly.
              </h2>
              <p className="text-sm sm:text-base text-espresso-600">
                Tap or hover any subject slice to inspect how Kat&apos;s Studio structures its template.
              </p>
            </div>

            <div className="flex flex-col md:flex-row gap-3 md:h-[340px]">
              {SUBJECT_ACCORDION.map((subj) => {
                const isActive = activeSubject === subj.id;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onMouseEnter={() => setActiveSubject(subj.id)}
                    onClick={() => setActiveSubject(subj.id)}
                    className={`relative text-left rounded-3xl border transition-all duration-500 overflow-hidden p-5 sm:p-6 flex flex-col justify-between ${
                      isActive
                        ? "md:flex-[2.4] bg-butter-100 border-butter-400 shadow-butter"
                        : "md:flex-1 md:min-w-[130px] bg-surface border-borderMuted hover:bg-butter-50"
                    }`}
                  >
                    <div className="space-y-2">
                      <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-butter-200/80 text-espresso-900">
                        {subj.grade}
                      </span>
                      <h3 className={`font-display font-semibold text-espresso-900 ${isActive ? "text-xl sm:text-2xl" : "text-base lg:text-lg"}`}>
                        {subj.name}
                      </h3>
                    </div>

                    {isActive ? (
                      <div className="mt-4 space-y-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-butter-600">
                          {subj.format}
                        </p>
                        <p className="text-sm text-espresso-700 leading-relaxed">
                          {subj.detail}
                        </p>
                        <div className="gsap-scale-media h-24 rounded-2xl overflow-hidden border border-borderMuted">
                          <img
                            src={`https://picsum.photos/seed/${subj.seed}/800/320`}
                            alt={subj.name}
                            className="w-full h-full object-cover opacity-85 contrast-110"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-espresso-600 mt-4 md:mt-0">
                        {subj.format}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* DESIRE: Install Guide + Card Stacking GSAP Scroll */}
        <section id="install-studio" className="px-4 sm:px-8 py-16 md:py-28">
          <div className="max-w-5xl mx-auto space-y-8">
            <div className="gsap-stack-card">
              <InstallPromptCard />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="gsap-stack-card rounded-3xl bg-surface border border-borderMuted p-6 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-butter-100 border border-borderMuted flex items-center justify-center text-espresso-900">
                  <Layers className="w-4 h-4" />
                </div>
                <h3 className="font-display text-lg font-semibold text-espresso-900">
                  Tailored for iPhone &amp; Android Phones
                </h3>
                <p className="text-sm text-espresso-600 leading-relaxed">
                  Thumb-friendly bottom tabs, stacked touch-card editing, and native Share Sheet handoff directly to Word, Files, Messenger, or AirDrop.
                </p>
              </div>
              <div className="gsap-stack-card rounded-3xl bg-surface border border-borderMuted p-6 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-blush-100 border border-blush-200 flex items-center justify-center text-espresso-900">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="font-display text-lg font-semibold text-espresso-900">
                  Split-Pane Studio on iPad &amp; Tablets
                </h3>
                <p className="text-sm text-espresso-600 leading-relaxed">
                  Adjust textbook photos and subjects on the left while editing the exact LCCP or DepEd MATATAG table live on the right.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ACTION: High-Contrast Footer CTA */}
        <section className="px-4 sm:px-8 pt-12 pb-20 md:pt-20 md:pb-28">
          <div className="max-w-5xl mx-auto rounded-[2rem] bg-espresso-900 text-canvas p-8 sm:p-14 text-center space-y-6 shadow-butter">
            <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight">
              Ready to build tomorrow&apos;s lesson plan in minutes?
            </h2>
            <p className="text-sm sm:text-base text-butter-100/85 max-w-xl mx-auto">
              Made with care for Ms. Kathrynn Ross L. Acola at La Consolacion College - Pasig.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onEnterStudio}
                className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-butter-400 hover:bg-butter-300 text-espresso-900 font-semibold text-base shadow-honey transition-all active:scale-[0.98] min-h-[52px]"
              >
                <span>Launch Kat&apos;s Studio</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
