import {themes as prismThemes} from 'prism-react-renderer';

const config = {
  title: 'Tantilium CloudRunner',
  tagline: 'AI-Native Infrastructure Intelligence Platform',
  favicon: 'img/favicon.ico',
  headTags: [
    {tagName: 'link', attributes: {rel: 'icon', type: 'image/png', sizes: '32x32', href: '/img/favicon-32x32.png'}},
    {tagName: 'link', attributes: {rel: 'icon', type: 'image/png', sizes: '16x16', href: '/img/favicon-16x16.png'}},
    {tagName: 'link', attributes: {rel: 'apple-touch-icon', sizes: '180x180', href: '/img/apple-touch-icon.png'}},
  ],
  
  // Public origin, used for canonical links, the sitemap and social cards.
  // Set at build time (the dockerfile's DOCS_SITE_URL build arg); the image
  // is the same for dev and production, so both point at the public site.
  url: (process.env.DOCS_SITE_URL || 'https://docs.tantilium.cloud').replace(/\/$/, ''),
  baseUrl: '/',
  
  organizationName: 'tantiliumlabs',
  projectName: 'kubeopera-docs',
  
  onBrokenLinks: 'warn',
  onBrokenMarkdownLinks: 'warn',
  
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.js',
          editUrl: 'https://github.com/tantiliumlabs/kubeopera-docs/tree/main',
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      },
    ],
  ],

  themeConfig: {
    image: 'img/tantilium-social-card.png',

    colorMode: {
      defaultMode: 'dark',
      disableSwitch: false,
      respectPrefersColorScheme: true,
    },
    
    navbar: {
      title: '',
      style: 'primary',
      logo: {
        alt: 'Tantilium CloudRunner',
        // Light mode sits on the magenta→indigo navbar gradient, so the mark
        // goes all-white there; dark mode keeps the magenta T.
        src: 'img/tantilium-logo-white.png',
        srcDark: 'img/tantilium-logo-on-dark.png',
      },
      items: [
        {
          to: '/docs',
          label: 'Getting Started',
          position: 'left',
        },
        {
          to: '/docs/guides/setup',
          label: 'Guides',
          position: 'left',
        },
        {
          to: '/docs/api/rest-api',
          label: 'Developer',
          position: 'left',
        },
        {
          to: '/docs/api/overview',
          label: 'Reference',
          position: 'left',
        },
        {
          to: '/docs/tutorials/installation',
          label: 'Tutorials',
          position: 'left',
        },
        {
          to: '/status',
          label: 'Status',
          position: 'left',
        },
      
        {
          href: 'https://github.com/tantiliumlabs/cloudrunner',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },

    footer: {
      style: 'dark',
     
      copyright: `Copyright © ${new Date().getFullYear()} The CloudRunner Authors. Documentation licensed under Apache-2.0.`,
    },

    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['bash', 'yaml', 'json', 'go', 'python', 'javascript', 'typescript'],
    },

    mermaid: {
      theme: {light: 'default', dark: 'dark'},
    },
  },

  plugins: [
    '@docusaurus/plugin-ideal-image',
    [
      require.resolve('@easyops-cn/docusaurus-search-local'),
      {
        indexDocs: true,
        indexBlog: false,
        indexPages: true,
        docsRouteBasePath: '/docs',
        hashed: true,
        language: 'en',
      },
    ],
  ],

  markdown: {
    mermaid: true,
  },

  themes: ['@docusaurus/theme-mermaid'],
};

export default config;
