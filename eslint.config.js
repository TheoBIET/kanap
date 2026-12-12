import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

const FEATURES = ["admin", "auth", "home", "live", "movies", "player", "profiles", "series"];

export default tseslint.config(
  { ignores: ["dist", "src-tauri", "coverage", ".claude", ".superpowers", "docs"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      // Cross-area imports go through the @/ alias; relative imports stay local.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["../../*"], message: "Use the @/ alias for imports outside this folder." },
          ],
        },
      ],
    },
  },
  // A feature never imports another feature: shared code lives in src/shared.
  ...FEATURES.map((feature) => ({
    files: [`src/features/${feature}/**/*.{ts,tsx}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["../../*"], message: "Use the @/ alias for imports outside this folder." },
            {
              group: ["@/features/*", `!@/features/${feature}`],
              message: "Do not import from another feature; move shared code to src/shared.",
            },
          ],
        },
      ],
    },
  })),
);
