// Runs the Kotlin tests. They need Expo's Gradle setup, so they run through the example app.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const example = fileURLToPath(new URL('../example/', import.meta.url));
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' });

if (!existsSync(`${example}android`)) {
  run('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install'], example);
}
run('./gradlew', [':expo-specular:testDebugUnitTest'], `${example}android`);
