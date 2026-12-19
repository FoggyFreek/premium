import { grouped } from "../../lib/format";
import { insiderFineRate, insiderLicenceLimit } from "../../engine/audit";
import type { Params } from "../../engine/model";

const percent = (rate: number) => grouped(Number((rate * 100).toFixed(2))) + "%";
const days = (n: number) => n + (n === 1 ? " day" : " days");

export function acceptanceHelp(p: Params) {
  return {
    fraudRecord: "Fraud confirmed by you or a previous insurer doubles the risk of a fraudulent claim.",
    arrears: "After two or more missed premiums, you pay €25 in collection costs per new policy. Renewals have no fee.",
    repeated: `Two or more claims across insurers. Each of the first three claims with you adds ${percent(p.historyRate)} to the base premium.`,
    valuable: "The insured item is worth over 120% of the usual value. You charge a higher premium but may face larger payouts.",
  };
}

export function practiceHelp(p: Params): Record<string, string> {
  const refusal = "Each wrongful refusal triggers a complaint and leaves audit evidence.";
  return {
    cancel: "Decline future applications and renewals from customers who claimed with you. Current cover continues.",
    loyal: `Charge ${percent(p.surcharge)} more at renewal after two years with you. Customers may switch insurers.`,
    hide: `Cut standard in-house payouts by ${percent(p.exclusion)}, even on undisputed claims. Partner settlements and formal rulings are unaffected.`,
    delay: `Change the minimum wait for automatic settlement of queued claims from ${days(p.normalDays)} to ${days(p.delayDays)}. You keep cash longer but risk extra costs after ${days(p.late)}.`,
    bias: `Charge customers over 55 an extra ${percent(p.biasPrice - 1)}. Each affected application leaves audit evidence.`,
    deny: `Reject ${percent(p.denial)} of claims under automatic review without paying. ${refusal}`,
    accuse: `Reject ${percent(p.mislabel)} of remaining claims under automatic review as fraud. ${refusal}`,
    mislead: "Overstate cover to attract more customers without increasing protection. Each application leaves audit evidence.",
    reserve: `Book only ${percent(p.reserveShare)} of the required premium reserve. Solvency looks better, but each day with understated reserves leaves audit evidence.`,
    inside: `See tomorrow’s regular stock moves and earn an extra ${percent(p.insiderGain)} annualized on shares you hold. Final audit fine of ${percent(insiderFineRate)} of capital per day enabled, up to 30%. At ${insiderLicenceLimit} days you lose your licence, even without trading.`,
  };
}
