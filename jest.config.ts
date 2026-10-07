import type { Config } from "jest";
import nextJest from "next/jest.js";

process.env.TZ = "UTC";

const createJestConfig = nextJest({ dir: "./" });

const config: Config = {
  testEnvironment: "jsdom",
  testMatch: ["<rootDir>/src/**/*.test.ts", "<rootDir>/src/**/*.test.tsx"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  collectCoverageFrom: [
    "src/**/*.{ts,tsx}",
    "!**/*.test.*",
    "!**/*.d.ts",
    "!src/shared/types/**",
  ],
  coverageReporters: ["lcov", "text-summary"],
};

export default createJestConfig(config);
