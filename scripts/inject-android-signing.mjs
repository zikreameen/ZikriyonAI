/**
 * `expo prebuild` ke banaye android/app/build.gradle me ZEAIPC release signing jodta hai.
 * Usage: node scripts/inject-android-signing.mjs mobile-rn/android/app/build.gradle
 *
 * Do kaam karta hai (idempotent):
 *  1. maujooda `signingConfigs { ... }` ke andar `zeaipcRelease` add karta hai (naya block nahi banata)
 *  2. `buildTypes` ke `release` me `signingConfig signingConfigs.debug` ko zeaipcRelease se badalta hai
 */
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('usage: node inject-android-signing.mjs <path/to/app/build.gradle>');
  process.exit(1);
}

let gradle = readFileSync(file, 'utf8');

const signingBlock = `
        zeaipcRelease {
            storeFile file(System.getenv('ZEAIPC_KEYSTORE') ?: '../zeaipc-release.keystore')
            storePassword System.getenv('ZEAIPC_STORE_PASSWORD') ?: 'ZEAIPC'
            keyAlias System.getenv('ZEAIPC_KEY_ALIAS') ?: 'ZEAIPC'
            keyPassword System.getenv('ZEAIPC_KEY_PASSWORD') ?: 'ZEAIPC'
            storeType 'PKCS12'
            enableV1Signing true
            enableV2Signing true
        }
`;

// 1) signingConfigs ke andar add karo
if (!gradle.includes('zeaipcRelease {')) {
  const idx = gradle.search(/signingConfigs\s*\{/);
  if (idx === -1) {
    console.error('signingConfigs block nahi mila — build.gradle ka format badal gaya hai');
    process.exit(1);
  }
  const open = gradle.indexOf('{', idx);
  gradle = gradle.slice(0, open + 1) + signingBlock + gradle.slice(open + 1);
}

// 2) release buildType ko zeaipcRelease par point karo
const btIdx = gradle.indexOf('buildTypes');
if (btIdx === -1) {
  console.error('buildTypes block nahi mila');
  process.exit(1);
}
const relIdx = gradle.indexOf('release {', btIdx);
if (relIdx === -1) {
  console.error('buildTypes.release nahi mila');
  process.exit(1);
}

const head = gradle.slice(0, relIdx);
let tail = gradle.slice(relIdx);
if (!/signingConfig\s+signingConfigs\.zeaipcRelease/.test(tail)) {
  if (/signingConfig\s+signingConfigs\.debug/.test(tail)) {
    tail = tail.replace(/signingConfig\s+signingConfigs\.debug/, 'signingConfig signingConfigs.zeaipcRelease');
  } else {
    // line hi nahi hai to release block ke start me daal do
    tail = tail.replace('release {', 'release {\n            signingConfig signingConfigs.zeaipcRelease');
  }
}
gradle = head + tail;

writeFileSync(file, gradle);
console.log('ZEAIPC signing config applied to', file);
