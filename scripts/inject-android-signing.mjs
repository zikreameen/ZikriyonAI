/**
 * Adds the ZEAIPC release signing config to the Gradle file that `expo prebuild` generates.
 * Usage: node scripts/inject-android-signing.mjs mobile-rn/android/app/build.gradle
 */
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('usage: node inject-android-signing.mjs <path/to/app/build.gradle>');
  process.exit(1);
}

let gradle = readFileSync(file, 'utf8');
if (gradle.includes('zeaipcRelease')) {
  console.log('signing config already present');
  process.exit(0);
}

const signing = `
    signingConfigs {
        zeaipcRelease {
            storeFile file(System.getenv('ZEAIPC_KEYSTORE') ?: '../zeaipc-release.keystore')
            storePassword System.getenv('ZEAIPC_STORE_PASSWORD') ?: 'ZEAIPC'
            keyAlias System.getenv('ZEAIPC_KEY_ALIAS') ?: 'ZEAIPC'
            keyPassword System.getenv('ZEAIPC_KEY_PASSWORD') ?: 'ZEAIPC'
            storeType 'PKCS12'
            enableV1Signing true
            enableV2Signing true
        }
    }
`;

// 1) add signingConfigs right after the `android {` block opens
const androidIdx = gradle.indexOf('android {');
if (androidIdx === -1) {
  console.error('could not find the android { } block');
  process.exit(1);
}
gradle = gradle.slice(0, androidIdx + 'android {'.length) + '\n' + signing + gradle.slice(androidIdx + 'android {'.length);

// 2) point the release build type at it
gradle = gradle.replace(
  /release\s*\{([\s\S]*?)\}/,
  (m, inner) =>
    inner.includes('signingConfig')
      ? m
      : `release {${inner.trimEnd()}\n            signingConfig signingConfigs.zeaipcRelease\n        }`,
);

writeFileSync(file, gradle);
console.log('ZEAIPC signing config injected into', file);
