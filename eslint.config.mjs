import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "**/.next/**",
    ".claude/**",
    "**/.claude/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // next-pwa / Workbox generated bundles (production build artifacts)
    "public/sw.js",
    "public/sw *.js",
    "public/workbox-*.js",
    // Capacitor native build artifacts
    "android/**",
    "ios/**",
    // next-pwa worker bundles
    "public/worker-*.js",
    // Design handoff references (not app code)
    "design/**",
    // Static HTML mockup sources (browser scripts, not app code)
    "docs/mockups/**",
    // Generated test coverage report
    "coverage/**",
    // design-sync artifacts: the generated design-system bundle, the emitted
    // declaration tree, and the staged converter scripts. All regenerated, never
    // hand-edited, and all gitignored.
    "ds-bundle/**",
    "ds-types/**",
    ".ds-sync/**",
    ".design-sync/**",
  ]),
]);

export default eslintConfig;
