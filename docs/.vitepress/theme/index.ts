import DefaultTheme from 'vitepress/theme';

import Clip from './Clip.vue';
import Layout from './Layout.vue';
import './style.css';

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('Clip', Clip);
  },
} satisfies import('vitepress').Theme;
