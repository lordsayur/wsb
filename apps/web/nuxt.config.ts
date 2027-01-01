import templateCompilerOptions from "@tresjs/core/template-compiler-options";
import { ICONS } from "./app/utils/icons";

export default defineNuxtConfig({
  modules: ["@nuxtjs/i18n", "@vite-pwa/nuxt", "@nuxt/icon"],
  compatibilityDate: "2024-11-01",
  // specs/web/spec.md — `<TresMesh>` and friends belong to the TresJS custom
  // renderer, not to Vue's component registry, so the compiler leaves them alone.
  vue: { compilerOptions: templateCompilerOptions.template.compilerOptions },
  // specs/web/spec.md — icons ship with the app so they render offline.
  icon: {
    mode: "svg",
    serverBundle: { collections: ["lucide"] },
    clientBundle: { icons: [...ICONS], scan: true },
  },
  devtools: { enabled: true },
  hooks: {
    // specs/web/spec.md — Nuxt prefetches every layout, so each deck page also
    // idled-in the admin layout and, through it, `supabase-js` (about 200 KB).
    // Only the admin needs that; it loads when an admin opens it.
    // The guides' library waits the same way, for a guide to start, and the map's for
    // the map to be opened, and the astronomy library for a crescent to be near.
    "build:manifest": (manifest) => {
      for (const [key, file] of Object.entries(manifest)) {
        const text = `${key} ${file.src ?? ""} ${file.file ?? ""} ${file.name ?? ""}`;
        if (/admin|supabase|guideTour|driver\.js|MapCanvas|maplibre|moon-sighting|\bmoon$|eclipse|OrbitControls/i.test(text)) {
          file.prefetch = false;
          file.preload = false;
        }
      }
    },
  },
  // specs/web/spec.md — Offline: one client-only shell, prerendered at build
  // time and precached, so any page can boot without the network.
  routeRules: { "/__shell": { ssr: false, prerender: true } },
  css: ["~/assets/css/theme.css"],
  // specs/web/spec.md — Motion: page changes use the browser's own View
  // Transitions; Nuxt skips them under prefers-reduced-motion.
  experimental: { viewTransition: true },
  app: {
    head: {
      link: [
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        { rel: "apple-touch-icon", href: "/apple-touch-icon-180x180.png" },
      ],
      // specs/web/spec.md — zoom stays allowed (WCAG 1.4.4); viewport-fit=cover
      // lets the safe-area insets reach the layout on notched phones.
      meta: [
        {
          name: "viewport",
          content:
            "width=device-width, initial-scale=1, viewport-fit=cover",
        },
        // specs/web/spec.md — Installing: iOS needs these to open the home-screen
        // app full screen; an opaque black bar keeps the status text readable on every theme.
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-title", content: "Waktu Sembahyang" },
        {
          name: "apple-mobile-web-app-status-bar-style",
          content: "black",
        },
      ],
    },
  },
  // specs/web/spec.md — offline-first PWA; prompt reload when a new build waits.
  pwa: {
    registerType: "prompt",
    manifest: {
      name: "Waktu Sembahyang Brunei",
      short_name: "Waktu Sembahyang",
      description: "Brunei prayer times, wherever you are.",
      lang: "en",
      theme_color: "#facc15",
      background_color: "#0b0d0e",
      display: "standalone",
      orientation: "portrait",
      id: "/",
      scope: "/",
      start_url: "/",
      icons: [
        { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png" },
        { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png" },
        {
          src: "/maskable-icon-512x512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    workbox: {
      globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
      // specs/mosques/spec.md — the map needs a connection anyway, so its 1.5 MB is
      // not downloaded for readers who never open it.
      globIgnores: ["**/node_modules/**/*", "**/MapCanvas*", "**/maplibre*"],
      // specs/web/spec.md — Offline: the shell fallback lives in
      // public/sw-offline.js, so the blanket navigateFallback ("/", which was
      // never precached and made every offline navigation fail) is off.
      navigateFallback: null,
      importScripts: ["/sw-offline.js"],
      runtimeCaching: [
        {
          // The shell has no server payload, so it fetches each locale's
          // messages from here. The hash in the path changes with the content,
          // so cache first is safe.
          urlPattern: /\/_i18n\/[^/]+\/[^/]+\/messages\.json$/,
          handler: "CacheFirst",
          options: { cacheName: "i18n-messages", expiration: { maxEntries: 12 } },
        },
        {
          urlPattern: /\/(patterns|mosaic|quran|eclipse)\/[^/]+\.(webp|svg|json)$/,
          handler: "CacheFirst",
          options: {
            cacheName: "lazy-assets",
            expiration: { maxEntries: 60 },
          },
        },
        {
          // specs/mosques/spec.md — a new photo has a new address, so cache first
          // is safe.
          urlPattern: /\/storage\/v1\/object\/public\/mosques\//,
          handler: "CacheFirst",
          options: {
            cacheName: "mosque-photos",
            expiration: { maxEntries: 20 },
            cacheableResponse: { statuses: [0, 200] },
          },
        },
      ],
    },
    client: {
      // specs/web/spec.md — a browser visitor is nudged to install the PWA,
      // and can still install later from the menu. The dismissal is our own
      // key, so `cancelInstall` is never called and the native prompt handle
      // stays available.
      installPrompt: true,
      periodicSyncForUpdates: 3600,
    },
    devOptions: {
      enabled: false,
    },
  },
  // Public dev previews through routeup (see VISION.md).
  runtimeConfig: {
    // specs/feedback/spec.md — the feedback form files a GitHub issue from the
    // server, so the token never reaches the browser. A reader needs no GitHub
    // account. Without a token the route logs the message instead.
    feedbackGithubToken: process.env.FEEDBACK_GITHUB_TOKEN ?? "",
    // specs/feedback/spec.md — screenshot uploads go to the public `feedback`
    // bucket with the service role; never exposed to the browser.
    supabaseServiceKey:
      process.env.SUPABASE_SERVICE_ROLE_KEY ??
      process.env.NUXT_SUPABASE_SERVICE_KEY ??
      "",
    // specs/personal-data/spec.md — sign-in for the reader's own cloud. Set at run
    // time as NUXT_CLOUD_KEY, NUXT_CLOUD_GOOGLE_ID and so on; a cloud that is not
    // set up is not offered.
    cloud: {
      key: "",
      googleId: "",
      googleSecret: "",
      microsoftId: "",
      microsoftSecret: "",
    },
    public: {
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL ?? "",
      supabaseAnonKey: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
      // specs/analytics/spec.md — a build-time tag, never the hostname.
      analyticsEnv: process.env.NUXT_PUBLIC_ANALYTICS_ENV ?? "development",
      // Opt-in for a deliberate local ingestion test; off everywhere by default.
      analyticsEnabled: process.env.NUXT_PUBLIC_ANALYTICS_DEV === "1",
      // specs/feedback/spec.md — the repo the form files into, for the GitHub
      // fallback link. The token stays server-side.
      feedbackRepo: process.env.FEEDBACK_REPO ?? "lordsayur/wsb",
    },
  },
  vite: {
    $client: {
      build: {
        rollupOptions: {
          output: {
            // Named, so that the precache above can leave it out.
            chunkFileNames: ({ name }) => `_nuxt/${name === "MapCanvas" ? "MapCanvas-" : ""}[hash].js`,
          },
        },
      },
    },
    // Loaded only when a guide starts; found late, it would reload the dev page.
    optimizeDeps: { include: ["driver.js", "maplibre-gl"] },
    plugins: [
      {
        // Dev only. The tunnel's CDN caches `*.css` by extension for hours, but
        // Vite serves one URL (theme.css) as JS to a module import and as CSS to
        // a <link>; a cached copy of the wrong kind stops the app starting. A
        // no-store header on every dev response keeps the edge from caching any.
        name: "wsb:dev-no-store",
        apply: "serve",
        configureServer(server) {
          // An empty worker, so notifications take the same way as in a build.
          server.middlewares.use((req, res, next) => {
            if (!req.url?.endsWith("/dev-notify-sw.js")) return next();
            res.setHeader("Content-Type", "text/javascript");
            res.setHeader("Cache-Control", "no-store");
            res.setHeader("Service-Worker-Allowed", "/");
            res.end("");
          });
          server.middlewares.use((_req, res, next) => {
            const writeHead = res.writeHead.bind(res);
            res.writeHead = ((...args: Parameters<typeof writeHead>) => {
              res.setHeader("Cache-Control", "no-store");
              return writeHead(...args);
            }) as typeof res.writeHead;
            next();
          });
        },
      },
    ],
    server: {
      allowedHosts: [".lordsayur.fyi", ".try.routeup.dev", ".localhost"],
    },
  },
  i18n: {
    defaultLocale: "en",
    strategy: "no_prefix",
    detectBrowserLanguage: false,
    locales: [
      { code: "ms", name: "Bahasa Melayu", language: "ms-BN", file: "ms.json", dir: "ltr" },
      { code: "ms-Arab", name: "بهاس ملايو (Jawi)", language: "ms-Arab", file: "ms-Arab.json", dir: "rtl" },
      { code: "ar", name: "العربية", language: "ar", file: "ar.json", dir: "rtl" },
      { code: "en", name: "English", language: "en", file: "en.json", dir: "ltr" },
    ],
    langDir: "locales",
  },
});
