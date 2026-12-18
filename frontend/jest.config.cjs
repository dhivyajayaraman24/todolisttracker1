module.exports = {
  collectCoverageFrom: [
    'src/**/*.{js,jsx}',
    '!src/main.jsx',
  ],
  coveragePathIgnorePatterns: ['/node_modules/'],
  testEnvironment: 'node',
};
