// Signs Android release builds with a private key that lives outside the repo.
//
// Set these in ~/.gradle/gradle.properties (never commit them):
//   PILL_REMINDER_STORE_FILE=/absolute/path/to/pill-reminder.jks
//   PILL_REMINDER_KEY_ALIAS=pill-reminder
//   PILL_REMINDER_STORE_PASSWORD=...
//   PILL_REMINDER_KEY_PASSWORD=...
//
// A release build fails if they are missing, so an APK is never shipped signed
// with the public debug key by mistake.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// @pill-reminder release signing';

const releaseConfig = `
        release {
            ${MARKER}
            if (project.hasProperty('PILL_REMINDER_STORE_FILE')) {
                storeFile file(PILL_REMINDER_STORE_FILE)
                storePassword PILL_REMINDER_STORE_PASSWORD
                keyAlias PILL_REMINDER_KEY_ALIAS
                keyPassword PILL_REMINDER_KEY_PASSWORD
            }
        }`;

const releaseGuard = `
// Refuse to build a release without the private key.
gradle.taskGraph.whenReady { graph ->
    if (graph.allTasks.any { it.name.toLowerCase().contains('release') && it.project == project }
            && !project.hasProperty('PILL_REMINDER_STORE_FILE')) {
        throw new GradleException('Release signing key not configured: set PILL_REMINDER_* in ~/.gradle/gradle.properties')
    }
}
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes(MARKER)) return cfg;

    // 1. Add a "release" signing config next to the debug one.
    const signingBlock = /signingConfigs\s*\{\s*\n(\s*)debug\s*\{[^}]*\}/;
    if (!signingBlock.test(gradle)) throw new Error('withReleaseSigning: signingConfigs.debug not found');
    gradle = gradle.replace(signingBlock, (m) => m + releaseConfig);

    // 2. Point the release build type at it instead of the debug key.
    const releaseBuildType = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
    if (!releaseBuildType.test(gradle)) throw new Error('withReleaseSigning: release buildType signingConfig not found');
    gradle = gradle.replace(releaseBuildType, '$1signingConfig signingConfigs.release');

    cfg.modResults.contents = gradle + releaseGuard;
    return cfg;
  });
};
