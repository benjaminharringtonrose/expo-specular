import { defineConfig } from 'vitepress';

const repository = 'https://github.com/benjaminharringtonrose/expo-specular';

export default defineConfig({
  title: 'expo-specular',
  description: 'Native 3D models for Expo: SceneKit on iOS, Filament on Android',
  base: '/expo-specular/',
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/expo-specular/icon.svg' }],
    ['meta', { property: 'og:title', content: 'expo-specular' }],
    ['meta', { property: 'og:description', content: 'Native 3D models for Expo' }],
  ],
  themeConfig: {
    logo: '/icon.svg',
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'Recipes', link: '/guide/recipes' },
      { text: 'Props', link: '/reference' },
    ],
    sidebar: [
      {
        text: 'Guide',
        items: [
          { text: 'Getting started', link: '/guide/getting-started' },
          { text: 'Modes', link: '/guide/modes' },
          { text: 'Your own motion', link: '/guide/motion' },
          { text: 'Recipes', link: '/guide/recipes' },
          { text: 'Labels', link: '/guide/labels' },
          { text: 'Making a model', link: '/guide/models' },
          { text: 'Troubleshooting', link: '/guide/troubleshooting' },
        ],
      },
      { text: 'Reference', items: [{ text: 'Props', link: '/reference' }] },
    ],
    socialLinks: [{ icon: 'github', link: repository }],
    editLink: { pattern: `${repository}/edit/main/docs/:path`, text: 'Edit this page on GitHub' },
    search: { provider: 'local' },
    footer: { message: 'Released under the MIT License.' },
  },
});
