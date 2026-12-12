import { useState, useRef, useEffect, useMemo } from "react";
import { cn } from "../utils/cn";
import { useTranslation } from "react-i18next";
import { ChevronDown, Search } from "lucide-react";

interface Country {
  code: string;
  flag: string;
  fr: string;
  en: string;
}

const COUNTRIES: Country[] = [
  { code: "FR", flag: "\u{1F1EB}\u{1F1F7}", fr: "France", en: "France" },
  { code: "BE", flag: "\u{1F1E7}\u{1F1EA}", fr: "Belgique", en: "Belgium" },
  { code: "CH", flag: "\u{1F1E8}\u{1F1ED}", fr: "Suisse", en: "Switzerland" },
  { code: "CA", flag: "\u{1F1E8}\u{1F1E6}", fr: "Canada", en: "Canada" },
  { code: "GB", flag: "\u{1F1EC}\u{1F1E7}", fr: "Royaume-Uni", en: "United Kingdom" },
  { code: "US", flag: "\u{1F1FA}\u{1F1F8}", fr: "\u00C9tats-Unis", en: "United States" },
  { code: "DE", flag: "\u{1F1E9}\u{1F1EA}", fr: "Allemagne", en: "Germany" },
  { code: "ES", flag: "\u{1F1EA}\u{1F1F8}", fr: "Espagne", en: "Spain" },
  { code: "IT", flag: "\u{1F1EE}\u{1F1F9}", fr: "Italie", en: "Italy" },
  { code: "PT", flag: "\u{1F1F5}\u{1F1F9}", fr: "Portugal", en: "Portugal" },
  { code: "NL", flag: "\u{1F1F3}\u{1F1F1}", fr: "Pays-Bas", en: "Netherlands" },
  { code: "MA", flag: "\u{1F1F2}\u{1F1E6}", fr: "Maroc", en: "Morocco" },
  { code: "DZ", flag: "\u{1F1E9}\u{1F1FF}", fr: "Alg\u00E9rie", en: "Algeria" },
  { code: "TN", flag: "\u{1F1F9}\u{1F1F3}", fr: "Tunisie", en: "Tunisia" },
  { code: "TR", flag: "\u{1F1F9}\u{1F1F7}", fr: "Turquie", en: "Turkey" },
  { code: "PL", flag: "\u{1F1F5}\u{1F1F1}", fr: "Pologne", en: "Poland" },
  { code: "RO", flag: "\u{1F1F7}\u{1F1F4}", fr: "Roumanie", en: "Romania" },
  { code: "SE", flag: "\u{1F1F8}\u{1F1EA}", fr: "Su\u00E8de", en: "Sweden" },
  { code: "NO", flag: "\u{1F1F3}\u{1F1F4}", fr: "Norv\u00E8ge", en: "Norway" },
  { code: "DK", flag: "\u{1F1E9}\u{1F1F0}", fr: "Danemark", en: "Denmark" },
  { code: "FI", flag: "\u{1F1EB}\u{1F1EE}", fr: "Finlande", en: "Finland" },
  { code: "AT", flag: "\u{1F1E6}\u{1F1F9}", fr: "Autriche", en: "Austria" },
  { code: "CZ", flag: "\u{1F1E8}\u{1F1FF}", fr: "Tch\u00E9quie", en: "Czechia" },
  { code: "HU", flag: "\u{1F1ED}\u{1F1FA}", fr: "Hongrie", en: "Hungary" },
  { code: "GR", flag: "\u{1F1EC}\u{1F1F7}", fr: "Gr\u00E8ce", en: "Greece" },
  { code: "BG", flag: "\u{1F1E7}\u{1F1EC}", fr: "Bulgarie", en: "Bulgaria" },
  { code: "HR", flag: "\u{1F1ED}\u{1F1F7}", fr: "Croatie", en: "Croatia" },
  { code: "RS", flag: "\u{1F1F7}\u{1F1F8}", fr: "Serbie", en: "Serbia" },
  {
    code: "BA",
    flag: "\u{1F1E7}\u{1F1E6}",
    fr: "Bosnie-Herz\u00E9govine",
    en: "Bosnia and Herzegovina",
  },
  { code: "AL", flag: "\u{1F1E6}\u{1F1F1}", fr: "Albanie", en: "Albania" },
];

interface CountryPickerProps {
  value: string;
  onChange: (code: string) => void;
  language: "fr" | "en";
  className?: string;
}

export function CountryPicker({ value, onChange, language, className }: CountryPickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selected = COUNTRIES.find((c) => c.code === value);

  const filtered = useMemo(() => {
    if (!search) return COUNTRIES;
    const q = search.toLowerCase();
    return COUNTRIES.filter((c) => c[language].toLowerCase().includes(q));
  }, [search, language]);

  // Close on click outside, or with Escape (focus back on the trigger).
  useEffect(() => {
    if (!open) return;
    const close = () => {
      setOpen(false);
      setSearch("");
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) close();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close();
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      {/* Trigger button */}
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setSearch("");
        }}
        className={cn(
          "flex items-center gap-3 w-full h-12 px-3.5 bg-bg-tertiary border border-border rounded-lg text-sm text-text-primary transition-colors duration-200 cursor-pointer",
          "hover:border-text-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20",
        )}
      >
        {selected ? (
          <>
            <span className="text-lg">{selected.flag}</span>
            <span className="flex-1 text-left">{selected[language]}</span>
          </>
        ) : (
          <span className="flex-1 text-left text-text-muted">{t("onboarding.choose_country")}</span>
        )}
        <ChevronDown
          size={16}
          className={cn("text-text-muted transition-transform duration-200", open && "rotate-180")}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div
          data-nav-scope
          className="absolute z-50 mt-1 w-full bg-bg-secondary border border-border rounded-lg shadow-xl overflow-hidden"
        >
          {/* Search */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-border">
            <Search size={14} className="text-text-muted shrink-0" />
            <input
              autoFocus
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("onboarding.search_country")}
              aria-label={t("onboarding.search_country")}
              className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            />
          </div>

          {/* List */}
          <div role="listbox" className="max-h-[19rem] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-sm text-text-muted text-center">
                {t("onboarding.no_country")}
              </div>
            ) : (
              filtered.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  role="option"
                  aria-selected={country.code === value}
                  onClick={() => {
                    triggerRef.current?.focus();
                    onChange(country.code);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={cn(
                    "flex items-center gap-3 w-full px-3 py-2.5 text-sm text-text-primary transition-colors duration-150 cursor-pointer",
                    "hover:bg-bg-hover",
                    country.code === value && "bg-bg-hover",
                  )}
                >
                  <span className="text-lg">{country.flag}</span>
                  <span>{country[language]}</span>
                  <span className="ml-auto text-xs text-text-muted">{country.code}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
