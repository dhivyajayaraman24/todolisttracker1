module.exports = {
  collectCoverageFrom: [
    'src/**/*.{js,jsx}',
    '!src/main.jsx',
  ],
  coveragePathIgnorePatterns: ['/node_modules/'],
  moduleNameMapper: {
    '\\.css$': '<rootDir>/tests/styleMock.cjs',
  },
  forceExit: true,
  testEnvironment: 'node',
};
