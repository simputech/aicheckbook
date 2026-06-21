"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const ENTRY_CHIPS = [
  {
    id: "chat",
    emoji: "💬",
    label: "Tell me what you spent",
    hint: "Just say it - 'Paid $47 at Whole Foods' - I'll handle the rest.",
  },
  {
    id: "receipt",
    emoji: "📷",
    label: "Snap a receipt",
    hint: "I'll read the amount, merchant, and date automatically.",
  },
  {
    id: "import",
    emoji: "📄",
    label: "Upload a statement",
    hint: "OFX, QFX, or CSV from any bank. I'll map the columns.",
  },
];

export function OnboardingScreen() {
  const router = useRouter();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div className="onboarding" role="dialog" aria-label="Welcome to AI Checkbook">
      <div className="onboarding-inner">
        <div className="onboarding-icon" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={64} height={64} />
        </div>

        <h1 className="onboarding-title serif">
          Your money, finally legible.
        </h1>
        <p className="onboarding-sub">
          AI Checkbook keeps a running ledger so you always know your safe-to-spend
          balance — not just your bank balance. How do you want to start?
        </p>

        <div className="onboarding-chips">
          {ENTRY_CHIPS.map((chip) => (
            <button
              key={chip.id}
              className="onboarding-chip"
              onClick={() => {
                setDismissed(true);
                // Route to the right entry point
                if (chip.id === "import") {
                  router.push("/?import=1");
                } else if (chip.id === "receipt") {
                  router.push("/?receipt=1");
                } else {
                  router.push("/");
                }
              }}
            >
              <span className="chip-emoji" aria-hidden="true">{chip.emoji}</span>
              <span className="chip-body">
                <span className="chip-label">{chip.label}</span>
                <span className="chip-hint">{chip.hint}</span>
              </span>
            </button>
          ))}
        </div>

        <button
          className="onboarding-skip"
          onClick={() => setDismissed(true)}
          aria-label="Skip onboarding"
        >
          I&apos;ll explore on my own
        </button>
      </div>

      <style>{`
        .onboarding {
          position: fixed;
          inset: 0;
          background: color-mix(in srgb, var(--paper) 92%, transparent);
          backdrop-filter: blur(6px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 200;
          padding: 1.5rem;
        }
        .onboarding-inner {
          background: var(--paper);
          border: 1px solid var(--rule);
          border-radius: 1.25rem;
          max-width: 420px;
          width: 100%;
          padding: 2.5rem 2rem 2rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1rem;
          box-shadow: 0 8px 40px rgba(0,0,0,.08);
        }
        .onboarding-icon {
          width: 72px;
          height: 72px;
          border-radius: 18px;
          overflow: hidden;
          border: 1.5px solid var(--rule);
        }
        .onboarding-icon img { display: block; width: 72px; height: 72px; }
        .onboarding-title {
          font-size: 1.6rem;
          line-height: 1.2;
          text-align: center;
          color: var(--ink);
          margin: 0;
        }
        .onboarding-sub {
          font-size: .875rem;
          color: color-mix(in srgb, var(--ink) 60%, transparent);
          text-align: center;
          line-height: 1.5;
          margin: 0;
        }
        .onboarding-chips {
          display: flex;
          flex-direction: column;
          gap: .625rem;
          width: 100%;
          margin-top: .5rem;
        }
        .onboarding-chip {
          display: flex;
          align-items: flex-start;
          gap: .875rem;
          padding: .875rem 1rem;
          background: var(--panel);
          border: 1px solid var(--rule);
          border-radius: .75rem;
          cursor: pointer;
          text-align: left;
          transition: border-color .15s, background .15s;
          width: 100%;
        }
        .onboarding-chip:hover {
          border-color: var(--ink);
          background: color-mix(in srgb, var(--ink) 4%, var(--panel));
        }
        .chip-emoji {
          font-size: 1.5rem;
          line-height: 1;
          flex-shrink: 0;
        }
        .chip-body {
          display: flex;
          flex-direction: column;
          gap: .25rem;
        }
        .chip-label {
          font-family: var(--font-sans, sans-serif);
          font-weight: 500;
          font-size: .9rem;
          color: var(--ink);
        }
        .chip-hint {
          font-family: var(--font-sans, sans-serif);
          font-size: .8rem;
          color: color-mix(in srgb, var(--ink) 55%, transparent);
          line-height: 1.4;
        }
        .onboarding-skip {
          font-size: .8rem;
          color: color-mix(in srgb, var(--ink) 45%, transparent);
          background: none;
          border: none;
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 3px;
          padding: .25rem;
          margin-top: .25rem;
        }
        .onboarding-skip:hover {
          color: var(--ink);
        }
        @media (prefers-reduced-motion: reduce) {
          .onboarding-chip { transition: none; }
        }
      `}</style>
    </div>
  );
}
