// Two-color company marks on a 64 × 64 grid. The secondary paths sit on top.
// Saves and archives store the IDs, so append new logos and keep existing IDs.
export const logos = [
  {
    id: "shield",
    name: "Shield",
    colors: ["#2f6fde", "#ffd166"],
    primary: "M32 2 58 10V30Q58 51 32 62 6 51 6 30V10z",
    secondary: "M32 8.3 52 14.5V31H32zM32 31V55.4Q12 46 12 31z",
  },
  {
    id: "umbrella",
    name: "Umbrella",
    colors: ["#e4485d", "#ffe3d3"],
    primary:
      "M30 2h4v6h-4zM3 36A29 29 0 0 1 61 36Q51 28 42 36 32 28 22 36 13 28 3 36z",
    secondary:
      "M32 7Q42 17 42 36 32 28 22 36 22 17 32 7zM30 32h4v20q0 10-9 10t-9-9h4q0 5 5 5t5-6z",
  },
  {
    id: "hands",
    name: "Hands",
    colors: ["#2f9bd8", "#ff8f6b"],
    primary:
      "M3 27Q7 22 11 27L15 37Q18 35 22 38L29 45Q31 47 31 51V62H18V56Q5 49 4 38ZM61 27Q57 22 53 27L49 37Q46 35 42 38L35 45Q33 47 33 51V62H46V56Q59 49 60 38Z",
    secondary:
      "M32 41Q15 30 15 17Q15 6 24 6Q30 6 32 12Q34 6 40 6Q49 6 49 17Q49 30 32 41Z",
  },
  {
    id: "house",
    name: "House",
    colors: ["#e4574c", "#f6dfb8"],
    primary: "M32 3L43 12.5V7H51V19.5L62 29L57 35L32 13.5L7 35L2 29Z",
    secondary:
      "M32 19L52 36V60H12V36ZM32 52Q43 45 43 38Q43 33 38 33Q34 33 32 37Q30 33 26 33Q21 33 21 38Q21 45 32 52Z",
  },
  {
    id: "peaks",
    name: "Mountains",
    colors: ["#4c8dc9", "#f4f8ff"],
    primary: "M1 56 24 12 37 37 43 27 63 56z",
    secondary:
      "M24 12 33 29.3 27 26 23 32 19 27 14.9 29.4zM43 27 49.2 36 44 34 41 38 38 35.3zM49 7a7 7 0 1 0 .01 0z",
  },
  {
    id: "oak",
    name: "Oak",
    colors: ["#4fae62", "#c98a4b"],
    primary:
      "M32 3A15 15 0 0 1 47 17 13.5 13.5 0 0 1 48 44H16A13.5 13.5 0 0 1 17 17 15 15 0 0 1 32 3z",
    secondary: "M29 56V45L18 34l4-4 7 7V21h6v11l7-7 4 4-11 11v16h11v5H18v-5z",
  },
  {
    id: "lion",
    name: "Lion",
    colors: ["#c8601f", "#ffcf6b"],
    primary:
      "M32 2L37.6 8.6L45.5 5.1L47.6 13.5L56.2 13.7L54.5 22.2L62.2 26.1L57 33L62.2 39.9L54.5 43.8L56.2 52.3L47.6 52.5L45.5 60.9L37.6 57.4L32 64L26.4 57.4L18.5 60.9L16.4 52.5L7.8 52.3L9.5 43.8L1.8 39.9L7 33L1.8 26.1L9.5 22.2L7.8 13.7L16.4 13.5L18.5 5.1L26.4 8.6Z",
    secondary:
      "M17 14A5 5 0 1 1 17 24 5 5 0 1 1 17 14ZM47 14A5 5 0 1 1 47 24 5 5 0 1 1 47 14ZM32 13Q48 13 48 29Q48 35 44 39Q44 53 32 53Q20 53 20 39Q16 35 16 29Q16 13 32 13ZM22 27Q25 31 29 28Q26 24 22 27ZM42 27Q38 24 35 28Q39 31 42 27ZM26 37L30.5 43V46Q27 48 25 45L23.5 46.5Q27 51 32 48.5Q37 51 40.5 46.5L39 45Q37 48 33.5 46V43L38 37Z",
  },
  {
    id: "stag",
    name: "Stag",
    colors: ["#f0dfbd", "#b8733f"],
    primary:
      "M31 33Q29 27 21 25Q7 21 6 5H10.5Q11.5 12 16 16L15 3H19.5L21 19Q24 20.5 26.5 21.5L25 9H29.5L31 26ZM33 33Q35 27 43 25Q57 21 58 5H53.5Q52.5 12 48 16L49 3H44.5L43 19Q40 20.5 37.5 21.5L39 9H34.5L33 26Z",
    secondary:
      "M23 36L8 31Q11 41 23 42ZM41 36L56 31Q53 41 41 42ZM32 29L42 33L39 48L36 60Q32 63 28 60L25 48L22 33ZM25.5 40L26.5 45L30 43ZM38.5 40L34 43L37.5 45ZM29 56L32 59.5L35 56Z",
  },
  {
    id: "phoenix",
    name: "Phoenix",
    colors: ["#ef4f33", "#ffc247"],
    primary:
      "M29 40Q29 24 21 16Q12 8 4 2Q1 14 6 22Q4 22 2 21Q4 32 12 35Q9 36 7 36Q14 45 29 45ZM35 40Q35 24 43 16Q52 8 60 2Q63 14 58 22Q60 22 62 21Q60 32 52 35Q55 36 57 36Q50 45 35 45Z",
    secondary:
      "M33 9Q38 11 40 17L35 17.5Q40 32 35 44Q46 46 46 62Q41 53 37 53Q37 59 32 63Q27 59 27 53Q23 53 18 62Q18 46 29 44Q24 32 28 17Q29 11 33 9Z",
  },
  {
    id: "sun",
    name: "Sun",
    colors: ["#f28c28", "#ffe08a"],
    primary:
      "M27.5 15.6L32 1L36.5 15.6ZM40.4 17.2L53.9 10.1L46.8 23.6ZM48.4 27.5L63 32L48.4 36.5ZM46.8 40.4L53.9 53.9L40.4 46.8ZM36.5 48.4L32 63L27.5 48.4ZM23.6 46.8L10.1 53.9L17.2 40.4ZM15.6 36.5L1 32L15.6 27.5ZM17.2 23.6L10.1 10.1L23.6 17.2ZM34.9 15.3L42.3 7.1L41.8 18.1ZM45.9 22.2L56.9 21.7L48.7 29.1ZM48.7 34.9L56.9 42.3L45.9 41.8ZM41.8 45.9L42.3 56.9L34.9 48.7ZM29.1 48.7L21.7 56.9L22.2 45.9ZM18.1 41.8L7.1 42.3L15.3 34.9ZM15.3 29.1L7.1 21.7L18.1 22.2ZM22.2 18.1L21.7 7.1L29.1 15.3ZM32 14A18 18 0 1 1 32 50 18 18 0 1 1 32 14Z",
    secondary:
      "M32 16A16 16 0 1 1 32 48 16 16 0 1 1 32 16ZM26 25.6A2.4 2.4 0 1 0 26 30.4 2.4 2.4 0 1 0 26 25.6ZM38 25.6A2.4 2.4 0 1 0 38 30.4 2.4 2.4 0 1 0 38 25.6ZM23.5 35Q32 47 40.5 35Q32 40.5 23.5 35Z",
  },
  {
    id: "eagle",
    name: "Eagle",
    colors: ["#7f9fd6", "#ffd98a"],
    primary:
      "M12 61Q15 53 10 49Q12 48 15 48Q15 42 8 38Q11 37 15 38Q14 31 8 27Q12 26 16 27Q20 6 40 6Q51 7 53 17L38 23Q35 31 42 38Q51 47 51 61Z",
    secondary:
      "M40 20L53 16Q62 19 60 34Q55 26 47 27Q42 27 40 20ZM30 16L42 14Q41 21 35 20Z",
  },
  {
    id: "anchor",
    name: "Anchor",
    colors: ["#24508f", "#f3e3b5"],
    primary: "M32 1a31 31 0 1 0 .01 0z",
    secondary:
      "M32 7A7 7 0 0 1 35 20.3V24H44V29H35V48Q44 46 46 39L42 40 49 30 54 41 50.5 40Q47 55 32 56 17 55 13.5 40L10 41 15 30 22 40 18 39Q20 46 29 48V29H20V24H29V20.3A7 7 0 0 1 32 7zM32 11A3 3 0 0 0 32 17 3 3 0 0 0 32 11z",
  },
] as const;

export type LogoColors = readonly [primary: string, secondary: string];
export type CompanyLogo = {
  id: (typeof logos)[number]["id"];
  colors: LogoColors;
};
