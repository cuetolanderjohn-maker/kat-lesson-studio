"use client";

import React, { useMemo } from "react";

function buildScallopedPath(
  cx: number,
  cy: number,
  rMid: number,
  amp: number,
  lobes = 16,
  steps = 240
): string {
  const parts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const theta = (2 * Math.PI * i) / steps;
    const wave = Math.cos(lobes * theta) - 0.14 * Math.cos(2 * lobes * theta);
    const r = rMid + amp * wave;
    const x = cx + r * Math.cos(theta - Math.PI / 2);
    const y = cy + r * Math.sin(theta - Math.PI / 2);
    parts.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  parts.push("Z");
  return parts.join(" ");
}

interface KatSealLogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
  outerLineRef?: React.Ref<SVGPathElement>;
  innerLineRef?: React.Ref<SVGPathElement>;
  textGroupRef?: React.Ref<SVGGElement>;
}

export const KatSealLogo: React.FC<KatSealLogoProps> = ({
  size = 64,
  className = "",
  showText = true,
  outerLineRef,
  innerLineRef,
  textGroupRef,
}) => {
  const paths = useMemo(() => {
    const cx = 100;
    const cy = 100;
    const rMid = 84;
    const amp = rMid * 0.068;
    return {
      outerFill: buildScallopedPath(cx, cy, rMid, amp),
      innerFill: buildScallopedPath(cx, cy, rMid * 0.94, amp * 0.94),
      outerLine: buildScallopedPath(cx, cy, rMid * 0.925, amp * 0.925),
      innerLine: buildScallopedPath(cx, cy, rMid * 0.875, amp * 0.875),
    };
  }, []);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Kat's Studio scalloped seal"
    >
      {/* Soft warm shadow */}
      <path d={paths.outerFill} transform="translate(0, 3)" fill="#C49834" fillOpacity="0.16" />

      {/* Outer pastel yellow scalloped seal */}
      <path d={paths.outerFill} fill="#FDE8A4" />

      {/* Inner buttercream yellow field */}
      <path d={paths.innerFill} fill="#FEF3C4" />

      {/* Double fine espresso outlines */}
      <path
        ref={outerLineRef}
        d={paths.outerLine}
        stroke="#2E2318"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        ref={innerLineRef}
        d={paths.innerLine}
        stroke="#2E2318"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {showText && (
        <g ref={textGroupRef} transform="rotate(-8.5 100 100)">
          <text
            x="100"
            y="92"
            textAnchor="middle"
            fill="#2E2318"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontStyle="italic"
            fontWeight="700"
            fontSize="27"
            letterSpacing="-0.5"
          >
            Kat&apos;s
          </text>
          <text
            x="100"
            y="123"
            textAnchor="middle"
            fill="#2E2318"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontStyle="italic"
            fontWeight="700"
            fontSize="27"
            letterSpacing="-0.5"
          >
            Studio
          </text>
        </g>
      )}
    </svg>
  );
};
