import { useId } from "react";

/** The bee's box in the mark's own drawing, squared so it sits like a letter-sized icon */
const VIEW_BOX = "42 42 416 416";
/** Gaps cut around the upper wings and the body, and the body's chevron seams, as in IronBee's icon */
const HALO_WIDTH = 16;
const SEAM_WIDTH = 12;

/** IronBee's bee alone, in the text color: black on light pages, white on dark ones */
export function IronbeeMark({ className }: { className?: string }) {
  const maskId = useId();
  return (
    <svg viewBox={VIEW_BOX} className={className} aria-hidden="true">
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
        <rect width="512" height="512" fill="black" />
        <g>
          <path d="M42.2112 281.287L194.017 134.086L124.415 242.958L155.75 235.599L140.521 289.281C109.807 298.849 69.0124 294.285 42.2112 281.287Z" fill="white" />
          <path d="M458.055 281.287L306.25 134.086L375.851 242.958L344.516 235.599L359.745 289.281C390.46 298.849 431.254 294.285 458.055 281.287Z" fill="white" />
          <path d="M214.785 209.139C203.206 183.136 200.062 166.929 206.027 132.4L153.963 224.989L180.887 218.541L149.953 284.253C180.44 267.918 194.414 251.479 214.785 209.139Z" fill="white" stroke="black" strokeWidth={HALO_WIDTH} strokeLinejoin="round" paintOrder="stroke" />
          <path d="M285.482 209.139C297.06 183.136 300.205 166.929 294.24 132.4L346.304 224.989L319.38 218.541L350.314 284.253C319.826 267.918 305.852 251.479 285.482 209.139Z" fill="white" stroke="black" strokeWidth={HALO_WIDTH} strokeLinejoin="round" paintOrder="stroke" />
          <path d="M249.3 84 C262 98 278 118 281.2 136 C284 150 282 165 276 190 L279.6 231 C290 245 296 262 297.2 275.3 C300 290 300 320 297.1 331.2 L295.6 343 C291 371 262 404 249.5 416 C237 404 208 371 202.4 343 L202.4 331.2 C199.5 320 199.5 290 203.5 275.3 C205 262 210 245 220.8 231 L224 190 C218 165 215 150 217.6 138.7 C222.4 117.6 242 92.6 249.3 84 Z" fill="white" stroke="black" strokeWidth={HALO_WIDTH} strokeLinejoin="round" paintOrder="stroke" />
          <path d="M220 214 L250 250 L280 214" fill="none" stroke="black" strokeWidth={SEAM_WIDTH} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M203 272 L250 308 L297 272" fill="none" stroke="black" strokeWidth={SEAM_WIDTH} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </mask>
      <rect width="512" height="512" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  );
}
