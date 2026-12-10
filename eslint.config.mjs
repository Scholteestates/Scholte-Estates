import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated copy of the MapLibre worker (scripts/map/copy-worker.mjs).
    "public/map/**",
    // Private provider data and work files, and published homes fetched for a build (all git-ignored).
    ".private/**",
    ".published/**",
    "public/listing-media/**",
  ]),
  {
    // Netlify build plugins are loaded as CommonJS before anything is compiled.
    files: ["netlify/plugins/**/*.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
]);

export default eslintConfig;
