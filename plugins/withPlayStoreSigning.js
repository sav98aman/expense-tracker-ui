const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_SIGNING_BLOCK = `        release {
            def ksFile = findProperty('FINLEY_STORE_FILE') ?: System.getenv('FINLEY_STORE_FILE')
            if (ksFile) {
                storeFile file(ksFile)
                storePassword(findProperty('FINLEY_STORE_PASSWORD') ?: System.getenv('FINLEY_STORE_PASSWORD') ?: '')
                keyAlias(findProperty('FINLEY_KEY_ALIAS') ?: System.getenv('FINLEY_KEY_ALIAS') ?: 'finley')
                keyPassword(findProperty('FINLEY_KEY_PASSWORD') ?: System.getenv('FINLEY_KEY_PASSWORD') ?: '')
            } else {
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }`;

module.exports = function withPlayStoreSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;

    if (!contents.includes('FINLEY_STORE_FILE')) {
      contents = contents.replace(
        /signingConfigs\s*\{\s*\n\s*debug\s*\{[\s\S]*?\n\s*\}\s*\n\s*\}/,
        (match) => `${match.slice(0, -1)}${RELEASE_SIGNING_BLOCK}\n    }`
      );
      contents = contents.replace(
        /(buildTypes\s*\{[\s\S]*?\brelease\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
        '$1signingConfig signingConfigs.release'
      );
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
};
