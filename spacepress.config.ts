import { defineConfig } from "spacepress";

// Sampiyonlar sunucusu: yalnizca veritabani ve API. Site sayfalari statik kalir.
export default defineConfig({ name: "ilimsaray", frontend: false, admin: false });
