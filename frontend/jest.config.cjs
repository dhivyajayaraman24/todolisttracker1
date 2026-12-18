module.exports = {
  collectCoverageFrom: [
    'src/browser/*.js',
    'src/domain/*.js',
  ],
  coveragePathIgnorePatterns: ['/node_modules/'],
  moduleNameMapper: {
    '\\.css$': '<rootDir>/tests/styleMock.cjs',
  },
  forceExit: true,
  testEnvironment: 'node',
};
