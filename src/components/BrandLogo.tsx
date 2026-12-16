interface BrandLogoProps {
  className?: string;
}

/**
 * Custom KAZAMEZA brand mark: sleek kitchenware pot with sparkle for kitchen,
 * home essentials, and bridal trousseau marketing.
 */
export function BrandLogo({ className = 'w-5 h-5' }: BrandLogoProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Lid knob */}
      <path d="M10.3 6.8a1.7 1.7 0 0 1 3.4 0" />
      {/* Domed lid */}
      <path d="M5.8 10c0-1.9 2.8-3.1 6.2-3.1s6.2 1.2 6.2 3.1H5.8Z" />
      {/* Side handles */}
      <path d="M3.8 12.2h2" />
      <path d="M18.2 12.2h2" />
      {/* Pot body */}
      <path d="M6.2 11.8h11.6v3.7a4 4 0 0 1-4 4h-3.6a4 4 0 0 1-4-4v-3.7Z" />
      {/* Bridal / clean shine sparkle */}
      <path
        d="M19.5 3.2l.55 1.35 1.35.55-1.35.55-.55 1.35-.55-1.35-1.35-.55 1.35-.55.55-1.35Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}
