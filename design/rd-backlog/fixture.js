import { create } from "../../src/engine/model";
import { ictTeam } from "../../src/engine/systems";

// The current screen is a read-only reference, including its quarter pause.
export let game;
export let speed;
export const reviewing = null;
export const useGame = () => game;
export const dispatch = () => {};
export const changeSpeed = () => {};

const company = create(42);
export function resetGame(current) {
  speed = current ? 0 : 2;
  game = {
    ...company,
    office: 0,
    day: 93,
    cash: 2240000,
    policies: 8320,
    annual: 3050000,
    y: { ...company.y, premium: 725000, claims: 400000, costs: 251000 },
    teams: company.teams.map((team, i) => ({
      ...team,
      count: i === ictTeam ? 4 : 2,
    })),
    rd: structuredClone(company.rd),
  };
  game.rd.quarter = 1;
  game.rd.done.tickets = 20;
  game.rd.done.stp = 55;
  game.rd.systems[0].quality = 44;
}
