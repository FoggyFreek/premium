import { clamp, random } from "../../engine/core";
import type { Site } from "../../engine/republic";

// Use the launch census, independent of the year selected on the map.
export function cityLayout({ id, pop }: Pick<Site, "id" | "pop">) {
  const gen = { rng: 123875 + id * 342 };
  const houses = clamp(6 + Math.round(pop / 50_000), 6, 28);
  const towers = clamp(Math.round((pop - 160_000) / 90_000), 0, 10);

  // Keep the waterfront low beside Saltmere's single bell tower.
  const waterfront = id === 3;
  const skyline = Array.from({ length: towers }, (_, i) => {
    if (waterfront)
      return {
        x: 77 + (i - towers / 2) * 11,
        y: 56,
        w: 11,
        h: 23 + random(gen) * 6,
      };
    // Grow outwards on either side of the landmark in the 140 × 80 engraving.
    const pair = Math.floor(i / 2);
    const gap = (id < 2 ? 23 : 14) + pair * 8;
    return {
      x: i % 2 ? 70 + gap : 70 - gap - 8,
      y: 56,
      w: 8,
      h: 29 + random(gen) * 11 - pair * 2,
    };
  });

  function street(count: number, y: number, height: number) {
    let x = 70 - (count * 9) / 2;
    return Array.from({ length: count }, (_, i) => {
      const right = 70 + (i + 1 - count / 2) * 9;
      const edge = i === count - 1 ? right : right + random(gen) * 4 - 2;
      const house = { x, y, w: edge - x, h: height + random(gen) * 7 };
      x = edge;
      return house;
    });
  }
  const front = Math.floor(houses / 2) - 1;
  return [skyline, street(houses - front, 62, 12), street(front, 68, 6)];
}
