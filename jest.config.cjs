const { transform } = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/ui/**/*.test.tsx'],
  passWithNoTests: false,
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
