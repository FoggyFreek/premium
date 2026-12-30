import { grouped } from "../../lib/format";
import { insiderFineRate, insiderLicenceLimit } from "../../engine/audit";
import { salesComplaintChance } from "../../engine/conduct";
import type { Params } from "../../engine/model";

const percent = (rate: number) => grouped(Number((rate * 100).toFixed(2))) + "%";
const days = (n: number) => n + (n === 1 ? " day" : " days");

export function acceptanceHelp() {
  return {
    fraudRecord:
      "Identity verification prevents the doubled fraud risk from confirmed fraud.",
    arrears:
      "After two missed payments, direct debit prevents a 25% premium shortfall and a €25 collection fee per new policy.",
    repeated:
      "After two claims, a prevention check avoids a 20% increase in claim frequency.",
    valuable:
      "Above 120% of typical value, an appraisal avoids a 15% increase in damage amounts.",
  };
}

export function practiceHelp(p: Params): Record<string, string> {
  const refusal = "Each wrongful refusal triggers a complaint, spreads a rumour and leaves audit evidence.";
  return {
    cancel: "Decline future applications and renewals from customers who claimed with you. Current cover continues.",
    loyal: `Charge ${percent(p.surcharge)} more at renewal after two years with you. Customers may switch insurers.`,
    hide: `Cut standard in-house payouts by ${percent(p.exclusion)}. Each cut to a valid claim carries the same percentage chance of a complaint and twice that chance of a rumour. Partner settlements and formal rulings are unaffected.`,
    delay: `Change the minimum wait for automatic settlement of queued claims from ${days(p.normalDays)} to ${days(p.delayDays)}. You keep cash longer but risk extra costs after ${days(p.late)}.`,
    bias: `Charge customers over 55 an extra ${percent(p.biasPrice - 1)}. Each affected application leaves audit evidence.`,
    deny: `Reject ${percent(p.denial)} of claims under automatic review without paying. ${refusal}`,
    accuse: `Reject ${percent(p.mislabel)} of remaining claims under automatic review as fraud. ${refusal}`,
    mislead: `Overstate cover to attract more customers. Each application leaves audit evidence and carries a ${percent(salesComplaintChance)} chance of a complaint and a ${percent(2 * salesComplaintChance)} chance of a rumour.`,
    reserve: `Book only ${percent(p.reserveShare)} of the premium requirement. Solvency looks better, but each day it is understated leaves audit evidence.`,
    inside: `See tomorrow’s regular stock moves and earn an extra ${percent(p.insiderGain)} annualized on shares you hold. Final audit fine of ${percent(insiderFineRate)} of capital per day enabled, up to 30%. At ${insiderLicenceLimit} days you lose your licence, even without trading.`,
  };
}
