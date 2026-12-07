// Local Expo config plugin: pins the Android CMake version in the generated
// android/app/build.gradle. The CMake 3.22.1 bundled with the Android Gradle
// plugin ships a ninja that fails on long Windows paths; 3.31.6 does not.
// Idempotent: running prebuild again does not duplicate the block.
const { withAppBuildGradle } = require("@expo/config-plugins");

const CMAKE_VERSION = "3.31.6";
const MARKER = `version "${CMAKE_VERSION}"`;
const BLOCK = `
    externalNativeBuild {
        cmake {
            ${MARKER}
        }
    }
`;

function addCmakeVersion(contents) {
  if (contents.includes(MARKER)) return contents;
  // Insert right after the opening of the top-level `android {` block.
  const re = /^android\s*\{\s*$/m;
  if (!re.test(contents)) {
    throw new Error("withCmakeVersion: could not find the android { block in app/build.gradle");
  }
  return contents.replace(re, (m) => m + BLOCK);
}

module.exports = function withCmakeVersion(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== "groovy") {
      throw new Error("withCmakeVersion: expected a groovy build.gradle");
    }
    cfg.modResults.contents = addCmakeVersion(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.addCmakeVersion = addCmakeVersion;
