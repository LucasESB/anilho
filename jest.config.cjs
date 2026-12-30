const { transform } = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/ui/**/*.test.tsx'],
  passWithNoTests: false,
  collectCoverageFrom: ['App.tsx', 'index.ts', 'src/**/*.{ts,tsx}', '!src/**/*.d.ts'],
  coverageProvider: 'babel',
  coverageDirectory: '<rootDir>/coverage/ui',
  coverageReporters: ['text', 'html', 'json', 'lcovonly'],
  // App.tsx lives at the root; keep it discoverable without indexing local outputs.
  modulePathIgnorePatterns: [
    '<rootDir>/(?:\\.cache|\\.expo|\\.expo-export[^/]*|\\.metro-cache|build|coverage|dist|web-build)/',
  ],
  transform: { '\\.mjs$': transform['\\.[jt]sx?$'] },
  transformIgnorePatterns: [
    '/node_modules/(?!(react-native|@react-native|expo|@expo|lucide-react-native))',
    '/node_modules/@react-native/babel-preset/',
  ],
};
