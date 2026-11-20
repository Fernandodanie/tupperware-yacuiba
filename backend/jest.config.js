module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup-env.js'],
  testMatch: ['<rootDir>/tests/*.test.js'],
  testPathIgnorePatterns: ['seguridad-tokens.node.test.js']
}
