import { locations as offices } from "@/lib/site";
export const locationStatuses = [
  "Coming Soon",
  "Opening Soon",
  "Now Open",
  "Temporarily Closed",
  "Permanently Closed",
] as const;
export const locationCategories = [
  "Corporate Office",
  "Gems & Jewellery Showroom",
  "Gemstone Mining Location",
  "Partner Company Location",
] as const;
export type LocationRecord = {
  id: string;
  name: string;
  category: string;
  address: string;
  latitude: number;
  longitude: number;
  mapsLink: string;
  floor: string;
  unit: string;
  contact: string;
  whatsapp: string;
  openingDate: string;
  hours: string;
  description: string;
  cover: string;
  gallery: string[];
  architecturalPreview: boolean;
  marker: "gemstone" | "office" | "mining" | "partner";
  order: number;
  visible: boolean;
  status: string;
};
export type LocationDocument = { revision: number; items: LocationRecord[] };
export const blankLocation: LocationRecord = {
  id: "",
  name: "",
  category: "Gems & Jewellery Showroom",
  address: "",
  latitude: 0,
  longitude: 0,
  mapsLink: "",
  floor: "",
  unit: "",
  contact: "",
  whatsapp: "",
  openingDate: "",
  hours: "",
  description: "",
  cover: "",
  gallery: [],
  architecturalPreview: false,
  marker: "gemstone",
  order: 0,
  visible: false,
  status: "Coming Soon",
};
export const defaultLocations: LocationDocument = {
  revision: 0,
  items: [
    {
      ...blankLocation,
      id: "majestic-city",
      name: "K GEMS INTERNATIONAL",
      address:
        "Majestic City Shopping Mall, No. 10, Station Road, Bambalapitiya, Colombo 04, Sri Lanka.",
      latitude: 6.8941733,
      longitude: 79.8550363,
      mapsLink:
        "https://www.google.com/maps/dir/?api=1&destination=Majestic+City+10+Station+Road+Colombo+Sri+Lanka",
      description:
        "Discover the beauty of natural gemstones and exquisite jewellery at our upcoming K GEMS INTERNATIONAL showroom, located at Majestic City, Colombo. Experience timeless craftsmanship, elegance and the extraordinary world of gemstones.",
      visible: true,
    },
    ...offices.map((o, i) => ({
      ...blankLocation,
      id: o.id,
      name: "K Gems International — " + o.label,
      category: "Corporate Office",
      address: o.lines.join(", "),
      latitude: i ? 7.9096875 : 6.9128125,
      longitude: i ? 81.5309375 : 79.8493125,
      mapsLink:
        "https://www.google.com/maps/dir/?api=1&destination=" +
        encodeURIComponent(o.plusCode),
      marker: "office" as const,
      order: i + 10,
      visible: true,
      status: "Now Open",
    })),
  ],
};
