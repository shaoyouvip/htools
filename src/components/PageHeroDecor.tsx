import type { ReactNode } from "react";

type HeroDecorVariant = "tools" | "articles" | "submit" | "privacy" | "terms" | "about";

function Glyph({ children, className }: { children: ReactNode; className: string }) {
  return (
    <svg aria-hidden="true" className={`decor-glyph ${className}`} fill="none" viewBox="0 0 64 64">
      {children}
    </svg>
  );
}

function Spark({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={`decor-spark ${className}`}>
      <svg fill="none" viewBox="0 0 64 80">
        <path
          d="M32 4C36 22 42 30 60 36C42 42 36 50 32 68C28 50 22 42 4 36C22 30 28 22 32 4Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

function WrenchGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <path d="M47 7c6 1 11 6 12 12 1 6-2 12-8 14-3 1-6 1-9-1l-4-3L15 52c-2 2-6 2-8 0s-2-6 0-8l23-23-1-1c-3-3-3-8 0-11 4-4 11-5 18-2z" />
      <path d="M45 12l-6 7M55 17l-8 6" />
    </Glyph>
  );
}

function GearGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <path d="M32 17a15 15 0 1 1 0 30 15 15 0 0 1 0-30z" />
      <path d="M32 9v8M32 47v8M9 32h8M47 32h8M15.7 15.7l5.6 5.6M42.7 42.7l5.6 5.6M48.3 15.7l-5.6 5.6M21.3 42.7l-5.6 5.6" />
      <circle cx="32" cy="32" r="5.5" />
    </Glyph>
  );
}

function BookGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <path d="M7 15c8-4 17-4 25 2 8-6 17-6 25-2v32c-8-4-17-4-25 2-8-6-17-6-25-2z" />
      <path d="M32 17v32" />
      <path d="M13 23c4-1 8-1 12 1M13 30c4-1 8-1 12 1M13 37c3-.8 6-.8 9 .6" />
      <path d="M39 24c4-2 8-2 12-1M39 31c4-2 8-2 12-1M42 38c3-1.2 6-1.2 9-.5" />
      <path
        d="M50 3c.7 2.6 2.2 4 4.8 4.8-2.6.7-4.1 2.1-4.8 4.8-.7-2.7-2.2-4.1-4.8-4.8 2.6-.8 4.1-2.2 4.8-4.8z"
        fill="currentColor"
        stroke="none"
      />
    </Glyph>
  );
}

function QuillGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <path d="M55 6C41 7 28 15 22 29c-2 5-3 10-2 15 4-1 8-2 11-4 12-6 21-18 24-34z" />
      <path d="M21 41 8 58" />
      <path d="M23 31c6-6 12-10 19-13" />
      <path d="M10 60c5-3 9 1 14-1s9-4 14-2" />
    </Glyph>
  );
}

function CubeGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`decor-glyph ${className}`}
      fill="none"
      strokeLinejoin="round"
      viewBox="0 0 48 48"
    >
      <path d="M24 7 40 16v16L24 41 8 32V16L24 7Z" />
      <path d="M8 16l16 9 16-9M24 25v16" />
      <path d="M9 7v8M5 11h8" strokeLinecap="round" />
    </svg>
  );
}

function DiamondGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`decor-glyph ${className}`}
      fill="currentColor"
      viewBox="0 0 32 32"
    >
      <path d="M16 2c1.2 7.5 4.5 10.8 12 12-7.5 1.2-10.8 4.5-12 12-1.2-7.5-4.5-10.8-12-12 7.5-1.2 10.8-4.5 12-12Z" />
    </svg>
  );
}

function PlaneGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`decor-glyph ${className}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 56 56"
    >
      <path d="M49 8 7 23l14 6 5 16 7-11 12-4L49 8Z" />
      <path d="M21 29 49 8" />
    </svg>
  );
}

function DotGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`decor-dot ${className}`}
      fill="currentColor"
      viewBox="0 0 24 24"
    >
      <path d="M12 3c.9 5 3.1 7.2 8 8-4.9.8-7.1 3-8 8-.9-5-3.1-7.2-8-8 4.9-.8 7.1-3 8-8Z" />
    </svg>
  );
}

function ShieldGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <path d="M32 6l21 7v16c0 13-8 23-21 28C19 52 11 42 11 29V13z" />
      <circle cx="32" cy="26" r="5" />
      <path d="M32 31v9" />
    </Glyph>
  );
}

function KeyGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <circle cx="16" cy="16" r="8" />
      <path d="M22 22l30 30" />
      <path d="M41 41l6-6M48 48l6-6" />
    </Glyph>
  );
}

function ScrollGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <path d="M15 8h27l10 10v38H15z" />
      <path d="M42 8v10h10" />
      <path d="M22 24h13M22 31h18M22 38h9" />
      <circle cx="44" cy="46" r="9" />
      <path
        d="M44 41.5l1.4 2.9 3.1.4-2.3 2.1.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.1 3.1-.4z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M40 54l-2 6 6-3 6 3-2-6" />
    </Glyph>
  );
}

function CheckGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <path d="M32 10c12 0 22 10 22 22S44 54 32 54 10 44 10 32 20 10 32 10z" />
      <path d="M21 33l8 8 15-18" />
    </Glyph>
  );
}

function HouseGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <path d="M8 30 32 6l24 24" />
      <path d="M14 30v24h36V30" />
      <path d="M27 54V40h10v14" />
      <path
        d="M32 25c-1.5-2.4-5.2-2.4-5.2.6 0 2.4 5.2 5.1 5.2 5.1s5.2-2.7 5.2-5.1c0-3-3.7-3-5.2-.6z"
        fill="currentColor"
        stroke="none"
      />
    </Glyph>
  );
}

function CoffeeGlyph({ className }: { className: string }) {
  return (
    <Glyph className={className}>
      <path d="M13 26h28v13a10 10 0 0 1-10 10h-8a10 10 0 0 1-10-10z" />
      <path d="M41 30h4a6 6 0 0 1 0 12h-4" />
      <path d="M21 18c-2-3 2-4 0-7M29 18c-2-3 2-4 0-7M37 18c-2-3 2-4 0-7" />
    </Glyph>
  );
}

export function PageHeroDecor({ variant }: { variant: HeroDecorVariant }) {
  if (variant === "tools") {
    return (
      <div aria-hidden="true" className="page-hero-decor is-tools">
        <Spark className="is-side" />
        <WrenchGlyph className="is-wrench" />
        <GearGlyph className="is-center" />
      </div>
    );
  }
  if (variant === "articles") {
    return (
      <div aria-hidden="true" className="page-hero-decor is-articles">
        <BookGlyph className="is-book" />
        <QuillGlyph className="is-quill" />
        <Spark className="is-small" />
      </div>
    );
  }
  if (variant === "submit") {
    return (
      <div aria-hidden="true" className="page-hero-decor is-submit">
        <CubeGlyph className="is-cube" />
        <DiamondGlyph className="is-diamond" />
        <PlaneGlyph className="is-plane" />
        <DotGlyph className="is-small" />
      </div>
    );
  }
  if (variant === "privacy") {
    return (
      <div aria-hidden="true" className="page-hero-decor is-privacy">
        <ShieldGlyph className="is-shield" />
        <KeyGlyph className="is-key" />
        <Spark className="is-small" />
      </div>
    );
  }
  if (variant === "terms") {
    return (
      <div aria-hidden="true" className="page-hero-decor is-terms">
        <ScrollGlyph className="is-scroll" />
        <CheckGlyph className="is-check" />
        <Spark className="is-small" />
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="page-hero-decor is-about">
      <div className="decor-row">
        <HouseGlyph className="is-house" />
        <CoffeeGlyph className="is-coffee" />
        <Spark className="is-small" />
      </div>
    </div>
  );
}
