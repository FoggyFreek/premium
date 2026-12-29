import { world } from "../../engine/model";
import type { Site } from "../../engine/republic";

// Match the permanent settlement, independent of the selected year or game state.
function villagePhoto(site: Site) {
  const { coast, riverDistance, forest, elevation } = site;
  const coastal = coast < 18; // Same distance as Port names in the republic generator.
  const riverside = riverDistance < 18;
  const wooded = forest > 0.15;
  switch (site.area) {
    case 0: // Aurel
      if (coastal) return "easton";
      if (riverside) return "bellford";
      if (wooded) return "merrow";
      return riverDistance < 40 ? "venn" : "pell";
    case 1: // Brennick
      if (coastal) return "lorn";
      if (riverside) return "river-village";
      if (elevation > 0.3) return "halden";
      return elevation > 0.1 || wooded ? "mining-village" : "wick";
    case 2: // Highfold
      if (riverside) return "mill-village";
      if (wooded) return "eldwick";
      return elevation > 0.3 ? "kessel" : "dairy-hamlet";
    default: // Saltmere
      if (!coastal) return wooded || riverside ? "linden" : "corwick";
      if (site.name.startsWith("Port ")) return "port-vale";
      return wooded || coast > 8 ? "haven" : "lighthouse-village";
  }
}

export function sitePhoto(site: Site, whole: boolean) {
  if (whole || site.kind === "city")
    return world.cities[site.area].name.toLowerCase();
  const name =
    site.kind === "town"
      ? site.name.toLowerCase().replaceAll(" ", "-")
      : villagePhoto(site);
  return "towns/" + name;
}
