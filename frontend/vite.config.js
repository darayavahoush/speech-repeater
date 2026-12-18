import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

// Puts the API address into index.html (same value and fallback as src/utils/config.js), so the
// page can open the connection to the API and wake it while the app code is still downloading.
const apiBaseInHtml = () => ({
  name: "api-base-in-html",
  transformIndexHtml: (html) => html.replaceAll("__API_BASE__", process.env.VITE_API_BASE_URL || "https://api.vaakify.manaslearning.com"),
})

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    apiBaseInHtml(),
  ],
})
