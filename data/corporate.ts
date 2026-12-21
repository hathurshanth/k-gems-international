export type Founder = {
  fullName: string;
  designation: string;
  companyName: string;
  photo: string;
  introduction: string;
  biography: string;
  statement: string;
  focalX: number;
  focalY: number;
  zoom: number;
  order: number;
};
export type Partner = {
  id: string;
  name: string;
  logo: string;
  category: string;
  description: string;
  registration: string;
  phone: string;
  email: string;
  website: string;
  images: string[];
  services: string;
  relationship: string;
  order: number;
};
export type CorporateRecord<T> = { draft: T; live: T | null; visible: boolean };
export type CorporateDocument = {
  revision: number;
  heading: string;
  founder: CorporateRecord<Founder>;
  partners: CorporateRecord<Partner>[];
};
export type PublicCorporate = {
  heading: string;
  founder: Founder | null;
  partners: Partner[];
};
export const relationshipTypes = [
  "",
  "Partner Company",
  "Subsidiary",
  "Associated Company",
  "Foundation",
] as const;
export function blankPartner(id: string, order: number): Partner {
  return {
    id,
    name: "",
    logo: "",
    category: "",
    description: "",
    registration: "",
    phone: "",
    email: "",
    website: "",
    images: [],
    services: "",
    relationship: "",
    order,
  };
}
