/** @type {import('jest').Config} */
module.exports = {
  projects: ['ios', 'android', 'web'].map((platform) => ({
    displayName: platform,
    preset: `jest-expo/${platform}`,
    roots: ['<rootDir>/src'],
  })),
};
