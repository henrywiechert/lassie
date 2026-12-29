import { defineConfig, globalIgnores } from 'eslint/config';
import expoConfig from 'eslint-config-expo/flat.js';

export default defineConfig([
  globalIgnores(['android/*', 'ios/*', 'dist/*', '.expo/*']),
  expoConfig,
  {
    // TypeScript prüft das selbst; die Regel übersieht „export *“ in Paketen wie expo-notifications.
    files: ['**/*.ts', '**/*.tsx'],
    rules: { 'import/namespace': 'off' },
  },
]);
