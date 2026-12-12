import { useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";

interface CinematicSplashProps {
  onComplete: () => void;
}

const LETTERS = "XTREAMIFY".split("");
const LETTER_STAGGER_MS = 60;
const PARTICLE_COUNT = 10;

// Drawn once per app run: render stays pure and re-renders don't reshuffle.
const PARTICLES = Array.from({ length: PARTICLE_COUNT }, () => ({
  left: 30 + Math.random() * 40,
  delay: 2500 + Math.random() * 800,
  duration: 1500 + Math.random() * 1000,
  size: 2 + Math.random() * 3,
}));

export function CinematicSplash({ onComplete }: CinematicSplashProps) {
  const { t } = useTranslation();
  const calledRef = useRef(false);

  const complete = useCallback(() => {
    if (calledRef.current) return;
    calledRef.current = true;
    onComplete();
  }, [onComplete]);

  // Skip for reduced motion
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      complete();
    }
  }, [complete]);

  // Skip on click or keypress
  useEffect(() => {
    const handleSkip = () => complete();
    window.addEventListener("click", handleSkip);
    window.addEventListener("keydown", handleSkip);
    return () => {
      window.removeEventListener("click", handleSkip);
      window.removeEventListener("keydown", handleSkip);
    };
  }, [complete]);

  // Auto-complete after animation
  useEffect(() => {
    const timer = setTimeout(complete, 4500);
    return () => clearTimeout(timer);
  }, [complete]);

  return (
    <>
      <style>{`
        @keyframes cs-halo {
          0% { opacity: 0; transform: scale(0.5); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes cs-letter-in {
          0% { opacity: 0; transform: translateY(8px) scale(0.8); filter: brightness(1); }
          40% { opacity: 1; transform: translateY(0) scale(1); filter: brightness(1.5) drop-shadow(0 0 12px #e50914); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: brightness(1) drop-shadow(0 0 0 transparent); }
        }
        @keyframes cs-spacing {
          0% { letter-spacing: 0.3em; }
          100% { letter-spacing: 0.08em; }
        }
        @keyframes cs-tagline {
          0% { opacity: 0; transform: translateY(6px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes cs-particle {
          0% { opacity: 0; transform: translateY(0) scale(0); }
          20% { opacity: 1; transform: translateY(-10px) scale(1); }
          100% { opacity: 0; transform: translateY(-80px) scale(0.3); }
        }
        @keyframes cs-fadeout {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
      `}</style>
      <div
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black select-none cursor-pointer"
        style={{
          animation: "cs-fadeout 500ms ease-in 4000ms forwards",
        }}
      >
        {/* Radial halo */}
        <div
          className="absolute rounded-full"
          style={{
            width: 400,
            height: 400,
            background: "radial-gradient(circle, rgba(255,255,255,0.05) 0%, transparent 70%)",
            animation: "cs-halo 1000ms ease-out forwards",
            opacity: 0,
          }}
        />

        {/* Letters */}
        <div
          className="relative flex items-center justify-center"
          style={{
            animation: "cs-spacing 1500ms ease-out 1000ms both",
            letterSpacing: "0.3em",
          }}
        >
          {LETTERS.map((letter, i) => (
            <span
              key={i}
              className="text-5xl font-bold text-white"
              style={{
                opacity: 0,
                animation: `cs-letter-in 500ms ease-out ${1000 + i * LETTER_STAGGER_MS}ms forwards`,
                display: "inline-block",
              }}
            >
              {letter}
            </span>
          ))}
        </div>

        {/* Tagline */}
        <p
          className="mt-4 text-text-muted"
          style={{
            fontSize: 14,
            letterSpacing: "0.15em",
            opacity: 0,
            animation: "cs-tagline 600ms ease-out 2500ms forwards",
          }}
        >
          {t("onboarding.splash_tagline")}
        </p>

        {/* Particles */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {PARTICLES.map(({ left, delay, duration, size }, i) => {
            return (
              <div
                key={i}
                className="absolute rounded-full"
                style={{
                  width: size,
                  height: size,
                  left: `${left}%`,
                  top: "55%",
                  background: "rgba(255,255,255,0.15)",
                  opacity: 0,
                  animation: `cs-particle ${duration}ms ease-out ${delay}ms forwards`,
                }}
              />
            );
          })}
        </div>
      </div>
    </>
  );
}
