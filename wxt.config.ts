import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'FocusGuard',
    short_name: 'FocusGuard',
    description:
      'Block distracting websites and run tab-specific focus timers with gentle recurring reminders.',
    version: '0.1.0',
    permissions: [
      'storage',
      'tabs',
      'declarativeNetRequest',
      'alarms',
      'scripting',
    ],
    host_permissions: ['<all_urls>'],
    action: {
      default_title: 'FocusGuard',
    },
    web_accessible_resources: [
      {
        resources: ['blocked.html'],
        matches: ['<all_urls>'],
      },
    ],
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
