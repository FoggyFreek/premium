export const scoreMoney = (n: number) =>
  n.toLocaleString("en-IE", { style: "currency", currency: "EUR" });

export const sections = ["New company", "Leaderboards", "Company history"];
