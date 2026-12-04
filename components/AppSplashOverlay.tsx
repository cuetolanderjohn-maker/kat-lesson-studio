"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { KatSealLogo } from "./KatSealLogo";

interface AppSplashOverlayProps {
  visible: boolean;
  onFinish: () => void;
}

export const AppSplashOverlay: React.FC<AppSplashOverlayProps> = ({
  visible,
  onFinish,
}) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const sealWrapRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);
  const outerLineRef = useRef<SVGPathElement>(null);
  const innerLineRef = useRef<SVGPathElement>(null);
  const textGroupRef = useRef<SVGGElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    if (!visible) return;

    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      onFinishRef.current();
    };

    const safetyTimer = window.setTimeout(finishOnce, 2200);

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: finishOnce,
      });

      const outerLen = outerLineRef.current?.getTotalLength?.() || 650;
      const innerLen = innerLineRef.current?.getTotalLength?.() || 610;

      if (outerLineRef.current) {
        gsap.set(outerLineRef.current, {
          strokeDasharray: outerLen,
          strokeDashoffset: outerLen,
        });
      }
      if (innerLineRef.current) {
        gsap.set(innerLineRef.current, {
          strokeDasharray: innerLen,
          strokeDashoffset: innerLen,
        });
      }

      tl.fromTo(
        haloRef.current,
        { scale: 0.5, opacity: 0 },
        { scale: 1.12, opacity: 1, duration: 0.45, ease: "power2.out" }
      )
        .fromTo(
          sealWrapRef.current,
          { scale: 0.5, rotation: -14, opacity: 0 },
          {
            scale: 1,
            rotation: 0,
            opacity: 1,
            duration: 0.55,
            ease: "back.out(1.65)",
          },
          "<0.05"
        )
        .to(
          [outerLineRef.current, innerLineRef.current],
          {
            strokeDashoffset: 0,
            duration: 0.6,
            stagger: 0.08,
            ease: "power2.inOut",
          },
          "<0.1"
        )
        .fromTo(
          textGroupRef.current,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" },
          "-=0.3"
        )
        .fromTo(
          subtitleRef.current,
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
          "-=0.2"
        )
        .to({}, { duration: 0.3 })
        .to(overlayRef.current, {
          opacity: 0,
          scale: 1.05,
          duration: 0.32,
          ease: "power2.inOut",
        });
    }, overlayRef);

    return () => {
      window.clearTimeout(safetyTimer);
      ctx.revert();
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      ref={overlayRef}
      onClick={() => onFinishRef.current()}
      className="fixed inset-0 z-[100] bg-canvas flex flex-col items-center justify-center p-6 select-none cursor-pointer"
      aria-label="Kat's Studio opening animation"
    >
      <div className="relative flex flex-col items-center justify-center">
        {/* Soft Buttercream Radial Halo */}
        <div
          ref={haloRef}
          aria-hidden="true"
          className="absolute w-64 h-64 rounded-full bg-butter-200/80 blur-2xl -z-10"
        />

        {/* Animated Scalloped Seal Logo */}
        <div ref={sealWrapRef} className="drop-shadow-sm">
          <KatSealLogo
            size={196}
            outerLineRef={outerLineRef}
            innerLineRef={innerLineRef}
            textGroupRef={textGroupRef}
          />
        </div>

        <p
          ref={subtitleRef}
          className="mt-4 font-display text-xs font-semibold tracking-widest uppercase text-espresso-700"
        >
          Lesson Plan Studio
        </p>
      </div>
    </div>
  );
};
