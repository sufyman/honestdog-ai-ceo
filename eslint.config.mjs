import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

// Native flat config (Next 16 removed `next lint`). typescript-eslint's recommended
// set lints the app without the eslintrc/FlatCompat shim that breaks with
// eslint-config-next under ESLint 9.
export default tseslint.config(
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "public/**",
      "scripts/**",
      "next-env.d.ts",
      "*.config.mjs",
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
);
