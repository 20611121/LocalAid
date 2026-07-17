// Jest configuration for mobile app tests
// Requires: jest-expo, @testing-library/react-native
// Run: pnpm --filter @workspace/mobile test
module.exports = {
  preset: "jest-expo",
  transform: {
    "^.+\\.(js|jsx|ts|tsx)$": "babel-jest",
  },
  // jest-expo preset handles transformIgnorePatterns correctly
  // Only override if you need to transform specific node_modules packages
  testEnvironment: "jsdom",
  setupFiles: [],
  setupFilesAfterEnv: ["./tests/setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
    "\\.(jpg|jpeg|png|gif|webp|svg)$": "<rootDir>/tests/fileMock.js",
  },
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json"],
};
