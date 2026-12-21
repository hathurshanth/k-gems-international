/** Approved local mesh pairs and their material colours. */
export const modelLibrary = {
  Sapphire: { model: "sapphire", colour: "#5f88e3" },
  Ruby: { model: "ruby", colour: "#f149a4" },
  Emerald: { model: "emerald", colour: "#4fd1a4" },
  Spinel: { model: "spinel", colour: "#ff95af" },
  Alexandrite: { model: "alexandrite", colour: "#77cec5" },
  Amethyst: { model: "amethyst", colour: "#cda3f3" },
  Aquamarine: { model: "aquamarine", colour: "#97e5f5" },
  Citrine: { model: "citrine", colour: "#ffd400" },
  "Demantoid Garnet": { model: "demantoid-garnet", colour: "#b0eb63" },
  Diamond: { model: "diamond", colour: "#f5f8ff" },
  Garnet: { model: "garnet", colour: "#c35a72" },
  Heliodor: { model: "heliodor", colour: "#f5ef63" },
  "Imperial Topaz": { model: "imperial-topaz", colour: "#ffb875" },
  Iolite: { model: "iolite", colour: "#94a1ec" },
  Kunzite: { model: "kunzite", colour: "#f7bcf0" },
  Kyanite: { model: "kyanite", colour: "#71bbeb" },
  Morganite: { model: "morganite", colour: "#ffcfd4" },
  Peridot: { model: "peridot", colour: "#d4f147" },
  Rhodolite: { model: "rhodolite", colour: "#e256a1" },
  Tanzanite: { model: "tanzanite", colour: "#a094ea" },
  Topaz: { model: "topaz", colour: "#88cdff" },
  Tourmaline: { model: "tourmaline", colour: "#55ddc6" },
  Tsavorite: { model: "tsavorite", colour: "#47e089" },
  Zircon: { model: "zircon", colour: "#77e3f5" },
} as const;
export type GemFamily = keyof typeof modelLibrary;
export type GemModel = (typeof modelLibrary)[GemFamily]["model"];
