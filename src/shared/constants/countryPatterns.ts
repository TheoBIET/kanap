export const COUNTRY_PATTERNS: Record<string, string[]> = {
  FR: ["FR |", "FR:", "FR -", "| FR", "FRANCE"],
  GB: ["UK |", "UK:", "UK -", "| UK", "ENGLAND", "UNITED KINGDOM"],
  US: ["US |", "US:", "US -", "| US", "USA", "UNITED STATES"],
  DE: ["DE |", "DE:", "DE -", "| DE", "GERMANY", "ALLEMAGNE", "DEUTSCHLAND"],
  ES: ["ES |", "ES:", "ES -", "| ES", "SPAIN", "ESPAGNE", "ESPAÑA"],
  IT: ["IT |", "IT:", "IT -", "| IT", "ITALY", "ITALIE", "ITALIA"],
  PT: ["PT |", "PT:", "PT -", "| PT", "PORTUGAL"],
  NL: ["NL |", "NL:", "NL -", "| NL", "NETHERLANDS", "PAYS-BAS"],
  BE: ["BE |", "BE:", "BE -", "| BE", "BELGIUM", "BELGIQUE"],
  CH: ["CH |", "CH:", "CH -", "| CH", "SWITZERLAND", "SUISSE", "SCHWEIZ"],
  CA: ["CA |", "CA:", "CA -", "| CA", "CANADA"],
  MA: ["MA |", "MA:", "MA -", "| MA", "MOROCCO", "MAROC"],
  DZ: ["DZ |", "DZ:", "DZ -", "| DZ", "ALGERIA", "ALGÉRIE"],
  TN: ["TN |", "TN:", "TN -", "| TN", "TUNISIA", "TUNISIE"],
  TR: ["TR |", "TR:", "TR -", "| TR", "TURKEY", "TURQUIE", "TÜRKIYE"],
  PL: ["PL |", "PL:", "PL -", "| PL", "POLAND", "POLOGNE", "POLSKA"],
  RO: ["RO |", "RO:", "RO -", "| RO", "ROMANIA", "ROUMANIE"],
  SE: ["SE |", "SE:", "SE -", "| SE", "SWEDEN", "SUÈDE"],
  NO: ["NO |", "NO:", "NO -", "| NO", "NORWAY", "NORVÈGE"],
  DK: ["DK |", "DK:", "DK -", "| DK", "DENMARK", "DANEMARK"],
  FI: ["FI |", "FI:", "FI -", "| FI", "FINLAND", "FINLANDE"],
  AT: ["AT |", "AT:", "AT -", "| AT", "AUSTRIA", "AUTRICHE", "ÖSTERREICH"],
  CZ: ["CZ |", "CZ:", "CZ -", "| CZ", "CZECH", "TCHÉQUIE"],
  HU: ["HU |", "HU:", "HU -", "| HU", "HUNGARY", "HONGRIE"],
  GR: ["GR |", "GR:", "GR -", "| GR", "GREECE", "GRÈCE"],
  BG: ["BG |", "BG:", "BG -", "| BG", "BULGARIA", "BULGARIE"],
  HR: ["HR |", "HR:", "HR -", "| HR", "CROATIA", "CROATIE"],
  RS: ["RS |", "RS:", "RS -", "| RS", "SERBIA", "SERBIE"],
  BA: ["BA |", "BA:", "BA -", "| BA", "BOSNIA"],
  AL: ["AL |", "AL:", "AL -", "| AL", "ALBANIA", "ALBANIE"],
};

export const COUNTRY_FLAGS: Record<string, string> = {
  FR: "\u{1F1EB}\u{1F1F7}",
  GB: "\u{1F1EC}\u{1F1E7}",
  US: "\u{1F1FA}\u{1F1F8}",
  DE: "\u{1F1E9}\u{1F1EA}",
  ES: "\u{1F1EA}\u{1F1F8}",
  IT: "\u{1F1EE}\u{1F1F9}",
  PT: "\u{1F1F5}\u{1F1F9}",
  NL: "\u{1F1F3}\u{1F1F1}",
  BE: "\u{1F1E7}\u{1F1EA}",
  CH: "\u{1F1E8}\u{1F1ED}",
  CA: "\u{1F1E8}\u{1F1E6}",
  MA: "\u{1F1F2}\u{1F1E6}",
  DZ: "\u{1F1E9}\u{1F1FF}",
  TN: "\u{1F1F9}\u{1F1F3}",
  TR: "\u{1F1F9}\u{1F1F7}",
  PL: "\u{1F1F5}\u{1F1F1}",
  RO: "\u{1F1F7}\u{1F1F4}",
  SE: "\u{1F1F8}\u{1F1EA}",
  NO: "\u{1F1F3}\u{1F1F4}",
  DK: "\u{1F1E9}\u{1F1F0}",
  FI: "\u{1F1EB}\u{1F1EE}",
  AT: "\u{1F1E6}\u{1F1F9}",
  CZ: "\u{1F1E8}\u{1F1FF}",
  HU: "\u{1F1ED}\u{1F1FA}",
  GR: "\u{1F1EC}\u{1F1F7}",
  BG: "\u{1F1E7}\u{1F1EC}",
  HR: "\u{1F1ED}\u{1F1F7}",
  RS: "\u{1F1F7}\u{1F1F8}",
  BA: "\u{1F1E7}\u{1F1E6}",
  AL: "\u{1F1E6}\u{1F1F1}",
};

export function detectCountryForCategory(
  categoryName: string,
): string | null {
  const upper = categoryName.toUpperCase();

  for (const [isoCode, patterns] of Object.entries(COUNTRY_PATTERNS)) {
    for (const pattern of patterns) {
      if (upper.includes(pattern.toUpperCase())) {
        return isoCode;
      }
    }
  }

  return null;
}
