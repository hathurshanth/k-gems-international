import { modelLibrary } from "./models";
import { education, type EducationProfile } from "./education";

const vault = "/gem-vault-all/";
const quartz = "natural-clear-quartz-cluster";
const slugs = [
  ...Object.values(modelLibrary).map(({ model }) => model),
  quartz,
];

export interface Exhibit {
  slug: string;
  profile: EducationProfile;
  name: string;
  colour: string;
  family: string;
  model: string;
  alternate?: string;
  poster: string;
  tilt: number;
  yaw: number;
  scale: number;
  cameraX: number;
  cameraY: number;
  visible: boolean;
  revision: number;
}
export const exhibition: Exhibit[] = slugs.map((slug) => {
  const profile = education[slug];
  if (!profile) throw new Error("Missing educational profile for " + slug);
  return {
    slug,
    profile,
    name: profile.name,
    colour: profile.colours,
    family: profile.group || profile.species,
    model:
      vault +
      (slug === quartz
        ? "Natural_Clear_Quartz_Cluster.glb"
        : slug + "-glass.glb"),
    alternate: slug === quartz ? undefined : vault + slug + "-jewel.glb",
    poster: vault + slug + ".png",
    yaw: 0,
    scale: 1,
    cameraX: 0,
    cameraY: 0,
    visible: true,
    revision: 0,
    tilt: slug === quartz ? 0.12 : 0.94,
  };
});
