const { transform } = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/ui/**/*.test.tsx'],
  transform: { '\\.mjs$': transform['\\.[jt]sx?$'] },
  transformIgnorePatterns: [
    '/node_modules/(?!(react-native|@react-native|expo|@expo|lucide-react-native))',
    '/node_modules/@react-native/babel-preset/',
  ],
};
