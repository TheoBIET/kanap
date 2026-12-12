import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { cn } from "../utils/cn";
import { COUNTRY_FLAGS, detectCountryForCategory } from "../constants/countryPatterns";

interface XtreamCategory {
  category_id: string;
  category_name: string;
  parent_id: number;
}

interface CategorySelectorProps {
  categories: {
    live: XtreamCategory[];
    vod: XtreamCategory[];
    series: XtreamCategory[];
  };
  country: string;
  selectedCategories: {
    live: string[];
    vod: string[];
    series: string[];
  };
  onChange: (selected: { live: string[]; vod: string[]; series: string[] }) => void;
}

type TabKey = "live" | "vod" | "series";

interface CountryGroup {
  countryCode: string | null;
  categories: XtreamCategory[];
}

/** Localized country name ("Allemagne" / "Germany"), falling back to the code. */
function countryName(code: string, language: string) {
  try {
    return new Intl.DisplayNames([language], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer group">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "w-5 h-5 rounded flex items-center justify-center transition-colors duration-200 shrink-0",
          checked ? "bg-accent" : "border border-border bg-transparent",
        )}
      >
        {checked && (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="text-white">
            <path
              d="M2.5 6L5 8.5L9.5 3.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>
      <span className="text-sm text-text-primary group-hover:text-white transition-colors">
        {label}
      </span>
    </label>
  );
}

function CollapsibleGroup({
  title,
  categories,
  selectedIds,
  onToggle,
  onToggleAll,
  defaultOpen = false,
}: {
  title: React.ReactNode;
  categories: XtreamCategory[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onToggleAll: (ids: string[], select: boolean) => void;
  defaultOpen?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(defaultOpen);
  const ids = categories.map((c) => c.category_id);
  const allSelected = ids.length > 0 && ids.every((id) => selectedIds.includes(id));

  return (
    <div className="border border-border/50 rounded-lg overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between w-full px-3 py-2 hover:bg-bg-tertiary/50 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 text-sm text-text-secondary">
          {title}
          <span className="text-text-muted text-xs">({categories.length})</span>
        </span>
        {open ? (
          <ChevronUp size={16} className="text-text-muted" />
        ) : (
          <ChevronDown size={16} className="text-text-muted" />
        )}
      </button>

      {open && (
        <div className="px-3 pb-3 space-y-2">
          <button
            type="button"
            onClick={() => onToggleAll(ids, !allSelected)}
            className="text-xs text-text-muted hover:text-text-secondary transition-colors"
          >
            {allSelected ? t("onboarding.deselect_all") : t("onboarding.select_all")}
          </button>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {categories.map((cat) => (
              <Checkbox
                key={cat.category_id}
                checked={selectedIds.includes(cat.category_id)}
                onChange={() => onToggle(cat.category_id)}
                label={cat.category_name}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function CategorySelector({
  categories,
  country,
  selectedCategories,
  onChange,
}: CategorySelectorProps) {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabKey>("live");
  const [search, setSearch] = useState("");

  const tabs: { key: TabKey; label: string }[] = [
    { key: "live", label: t("onboarding.tab_live") },
    { key: "vod", label: t("onboarding.tab_vod") },
    { key: "series", label: t("onboarding.tab_series") },
  ];

  const currentCategories = categories[activeTab];
  const currentSelected = selectedCategories[activeTab];

  const filteredCategories = useMemo(() => {
    if (!search.trim()) return currentCategories;
    const query = search.toLowerCase();
    return currentCategories.filter((c) => c.category_name.toLowerCase().includes(query));
  }, [currentCategories, search]);

  const { userCountryGroup, internationalGroup, otherCountryGroups } = useMemo(() => {
    const userCountryCats: XtreamCategory[] = [];
    const internationalCats: XtreamCategory[] = [];
    const countryMap = new Map<string, XtreamCategory[]>();

    for (const cat of filteredCategories) {
      const detected = detectCountryForCategory(cat.category_name);

      if (detected === null) {
        internationalCats.push(cat);
      } else if (detected.toUpperCase() === country.toUpperCase()) {
        userCountryCats.push(cat);
      } else {
        const existing = countryMap.get(detected) ?? [];
        existing.push(cat);
        countryMap.set(detected, existing);
      }
    }

    const sorted = Array.from(countryMap.entries()).sort(([a], [b]) => a.localeCompare(b));

    return {
      userCountryGroup: userCountryCats,
      internationalGroup: internationalCats,
      otherCountryGroups: sorted.map(([code, cats]): CountryGroup => ({
        countryCode: code,
        categories: cats,
      })),
    };
  }, [filteredCategories, country]);

  function toggleCategory(id: string) {
    const current = [...currentSelected];
    const idx = current.indexOf(id);
    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      current.push(id);
    }
    onChange({ ...selectedCategories, [activeTab]: current });
  }

  function toggleMultiple(ids: string[], select: boolean) {
    const current = new Set(currentSelected);
    for (const id of ids) {
      if (select) {
        current.add(id);
      } else {
        current.delete(id);
      }
    }
    onChange({ ...selectedCategories, [activeTab]: Array.from(current) });
  }

  function toggleAll(select: boolean) {
    const ids = filteredCategories.map((c) => c.category_id);
    if (select) {
      const merged = new Set([...currentSelected, ...ids]);
      onChange({
        ...selectedCategories,
        [activeTab]: Array.from(merged),
      });
    } else {
      const toRemove = new Set(ids);
      onChange({
        ...selectedCategories,
        [activeTab]: currentSelected.filter((id) => !toRemove.has(id)),
      });
    }
  }

  const allFilteredSelected =
    filteredCategories.length > 0 &&
    filteredCategories.every((c) => currentSelected.includes(c.category_id));

  const userCountryIds = userCountryGroup.map((c) => c.category_id);
  const allUserCountrySelected =
    userCountryIds.length > 0 && userCountryIds.every((id) => currentSelected.includes(id));

  return (
    <div className="space-y-4">
      {/* Tabs + global toggle + search */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          {/* Tab bar */}
          <div role="tablist" className="relative flex gap-0">
            {tabs.map((tab) => {
              const count = selectedCategories[tab.key].length;
              const total = categories[tab.key].length;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "relative px-4 py-2 text-sm font-medium transition-colors duration-200 cursor-pointer",
                    activeTab === tab.key
                      ? "text-white"
                      : "text-text-muted hover:text-text-secondary",
                  )}
                >
                  {tab.label}{" "}
                  <span className="text-text-muted">
                    ({count}/{total})
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-x-0 bottom-0 h-0.5 origin-center bg-accent transition-transform duration-300 ease-in-out",
                      activeTab === tab.key ? "scale-x-100" : "scale-x-0",
                    )}
                  />
                </button>
              );
            })}
          </div>

          {/* Global toggle */}
          <button
            type="button"
            onClick={() => toggleAll(!allFilteredSelected)}
            className="text-xs text-text-muted hover:text-text-secondary transition-colors px-2 py-1"
          >
            {allFilteredSelected ? t("onboarding.deselect_all") : t("onboarding.select_all")}
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("onboarding.search_categories")}
            aria-label={t("onboarding.search_categories")}
            className="w-full bg-bg-tertiary border border-border rounded-lg pl-9 pr-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
          />
        </div>
      </div>

      {/* Category groups */}
      <div className="space-y-4 max-h-[28rem] overflow-y-auto pr-1 custom-scrollbar">
        {/* User's country group */}
        {userCountryGroup.length > 0 && (
          <div className="bg-bg-secondary rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-base">{COUNTRY_FLAGS[country.toUpperCase()] ?? ""}</span>
                <span className="text-sm font-medium text-text-primary">
                  {countryName(country.toUpperCase(), i18n.language)}
                </span>
                <span className="text-xs bg-accent/20 text-accent rounded-full px-2 py-0.5">
                  {t("onboarding.recommended")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleMultiple(userCountryIds, !allUserCountrySelected)}
                className="text-xs text-text-muted hover:text-text-secondary transition-colors"
              >
                {allUserCountrySelected ? t("onboarding.deselect_all") : t("onboarding.select_all")}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {userCountryGroup.map((cat) => (
                <Checkbox
                  key={cat.category_id}
                  checked={currentSelected.includes(cat.category_id)}
                  onChange={() => toggleCategory(cat.category_id)}
                  label={cat.category_name}
                />
              ))}
            </div>
          </div>
        )}

        {/* Others section */}
        {(internationalGroup.length > 0 || otherCountryGroups.length > 0) && (
          <div className="space-y-3">
            <h3 className="text-sm font-medium text-text-secondary">{t("onboarding.others")}</h3>

            {/* International (no country detected) */}
            {internationalGroup.length > 0 && (
              <div className="bg-bg-secondary rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text-secondary">
                    {t("onboarding.international")}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const ids = internationalGroup.map((c) => c.category_id);
                      const allSel = ids.every((id) => currentSelected.includes(id));
                      toggleMultiple(ids, !allSel);
                    }}
                    className="text-xs text-text-muted hover:text-text-secondary transition-colors"
                  >
                    {internationalGroup.every((c) => currentSelected.includes(c.category_id))
                      ? t("onboarding.deselect_all")
                      : t("onboarding.select_all")}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {internationalGroup.map((cat) => (
                    <Checkbox
                      key={cat.category_id}
                      checked={currentSelected.includes(cat.category_id)}
                      onChange={() => toggleCategory(cat.category_id)}
                      label={cat.category_name}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Per-country collapsible groups */}
            {otherCountryGroups.length > 0 && (
              <div className="space-y-1.5">
                {otherCountryGroups.map((group) => (
                  <CollapsibleGroup
                    key={group.countryCode}
                    title={
                      <span className="flex items-center gap-1.5">
                        <span>{COUNTRY_FLAGS[group.countryCode ?? ""] ?? ""}</span>
                        <span>{countryName(group.countryCode ?? "", i18n.language)}</span>
                      </span>
                    }
                    categories={group.categories}
                    selectedIds={currentSelected}
                    onToggle={toggleCategory}
                    onToggleAll={toggleMultiple}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Empty state */}
        {filteredCategories.length === 0 && (
          <div className="flex items-center justify-center py-8 text-text-muted text-sm">
            {t("onboarding.no_categories")}
          </div>
        )}
      </div>
    </div>
  );
}
