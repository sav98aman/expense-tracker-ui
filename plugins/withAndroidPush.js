const fs = require('node:fs');
const path = require('node:path');
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withProjectBuildGradle,
} = require('expo/config-plugins');

const GOOGLE_SERVICES_CLASSPATH = 'com.google.gms:google-services:4.4.2';

/**
 * Configures Android 13+ POST_NOTIFICATIONS permission and wires Firebase
 * google-services.json automatically whenever the real file is present in mobile/.
 * Never writes a fake or placeholder google-services.json.
 */
module.exports = function withAndroidPush(config) {
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    const permName = 'android.permission.POST_NOTIFICATIONS';
    const exists = manifest['uses-permission'].some(
      (p) => p.$?.['android:name'] === permName
    );
    if (!exists) {
      manifest['uses-permission'].push({ $: { 'android:name': permName } });
    }
    return mod;
  });

  config = withProjectBuildGradle(config, (mod) => {
    const rootGoogleServices = path.join(mod.modRequest.projectRoot, 'google-services.json');
    if (!fs.existsSync(rootGoogleServices)) {
      return mod;
    }
    if (!mod.modResults.contents.includes('com.google.gms:google-services')) {
      mod.modResults.contents = mod.modResults.contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n        classpath('${GOOGLE_SERVICES_CLASSPATH}')`
      );
    }
    return mod;
  });

  config = withAppBuildGradle(config, (mod) => {
    const rootGoogleServices = path.join(mod.modRequest.projectRoot, 'google-services.json');
    if (!fs.existsSync(rootGoogleServices)) {
      return mod;
    }
    if (!mod.modResults.contents.includes('com.google.gms.google-services')) {
      mod.modResults.contents += `\napply plugin: 'com.google.gms.google-services'\n`;
    }
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    (mod) => {
      const src = path.join(mod.modRequest.projectRoot, 'google-services.json');
      if (fs.existsSync(src)) {
        const dest = path.join(mod.modRequest.platformProjectRoot, 'app', 'google-services.json');
        fs.copyFileSync(src, dest);
      } else {
        console.warn(
          '[withAndroidPush] mobile/google-services.json not found yet — add the real Firebase Android config before building an FCM-enabled APK.'
        );
      }
      return mod;
    },
  ]);

  return config;
};
