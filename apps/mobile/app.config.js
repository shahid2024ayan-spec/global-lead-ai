const appJson = require('./app.json');

module.exports = ({ config }) => {
  const expo = { ...appJson.expo, ...config };
  const projectId = process.env.EAS_PROJECT_ID;

  expo.plugins = [...new Set([...(expo.plugins || []), 'expo-status-bar'])];
  expo.extra = { ...(appJson.expo.extra || {}), ...(config.extra || {}) };
  delete expo.extra.apiBaseUrl;

  if (projectId) {
    expo.extra.eas = { ...(expo.extra.eas || {}), projectId };
  }

  return expo;
};
