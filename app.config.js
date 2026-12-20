const appJson = require('./app.json');
const expoConfig = appJson.expo;

module.exports = {
  ...expoConfig,
  android: {
    ...expoConfig.android,
    // EAS can provide the gitignored Firebase file as a secret file variable.
    googleServicesFile:
      process.env.GOOGLE_SERVICES_JSON || expoConfig.android.googleServicesFile,
  },
};
