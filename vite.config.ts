import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    // Offline-first app shell: precaches the built JS/CSS/HTML so the app can
    // actually open with no network connection (IndexedDB alone only covers
    // data — it can't make the page load in the first place without this).
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["favicon.ico", "placeholder.svg"],
      manifest: {
        name: "SmartEdu",
        short_name: "SmartEdu",
        description: "Student/Teacher/Parent/Admin school management app",
        start_url: "/",
        display: "standalone",
        background_color: "#0b1020",
        theme_color: "#2563eb",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Precache the app shell (hashed JS/CSS + index.html) so a reload while
        // offline still opens the app rather than a browser network-error page.
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        navigateFallback: "/index.html",
        runtimeCaching: [
          {
            // Uploaded material/homework/attachment files served from Supabase
            // Storage: cache-first so a file opened once while online stays
            // available offline (mirrors the IndexedDB file-blob path used for
            // files created while offline).
            urlPattern: /\/api\/storage\/.*/,
            handler: "CacheFirst",
            options: {
              cacheName: "mongo-storage-cache",
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
