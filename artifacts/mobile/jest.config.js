// Jest configuration for mobile app tests
// Requires: jest-expo, @testing-library/react-native
// Run: pnpm --filter @workspace/mobile test
module.exports = {
  preset: "jest-expo",
  transform: {
    "^.+\\.(js|jsx|ts|tsx)$": "babel-jest",
  },
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|react-native-reanimated|react-native-gesture-handler|react-native-screens|react-native-safe-area-context|react-native-maps|react-native-get-random-values|expo-secure-store|expo-font|expo-haptics|expo-image-picker|expo-notifications|expo-router|react-native-worklets)/)",
  ],
  testEnvironment: "jsdom",
  setupFiles: [],
  setupFilesAfterEnv: ["./tests/setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
    "\\.(jpg|jpeg|png|gif|webp|svg)$": "<rootDir>/tests/fileMock.js",
  },
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json"],
};
