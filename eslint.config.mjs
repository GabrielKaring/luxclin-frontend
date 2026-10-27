import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const BARREL_ONLY_PRIMITIVES = {
  group: [
    "@/shared/ui/primitives/*",
    "@/shared/ui/primitives/**",
    "**/ui/primitives/*",
    "**/ui/primitives/**",
  ],
  message:
    "Importe do barril @/shared/ui. Os primitives de gráfico ficam em @/shared/ui/charts.",
};

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "coverage/**",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": "warn",
      "@typescript-eslint/no-restricted-imports": [
        "error",
        { patterns: [BARREL_ONLY_PRIMITIVES] },
      ],
    },
  },
  {
    files: ["src/shared/ui/**"],
    rules: { "@typescript-eslint/no-restricted-imports": "off" },
  },
  {
    files: ["src/shared/ui/primitives/lux-signed-image.tsx"],
    rules: { "@next/next/no-img-element": "off" },
  },
];

export default eslintConfig;
