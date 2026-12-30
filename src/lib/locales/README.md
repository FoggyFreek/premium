# Game localization

English source messages are the fallback. The browser entry point starts in Dutch unless the player has selected English. Language changes rerender the current UI without restarting the simulation. The preference uses the independent local storage key `premium:language`.

## Adding a message

1. Use the translator for the feature, for example `const tr = translator("products")`. Keep full messages together so the Dutch copy can change the word order. Translate accessible names, help and chart labels too.
2. Add the source and translation to the corresponding JSON file in [nl](nl/). Register new catalogs in [nl/index.ts](nl/index.ts). The feature's own translation takes precedence. For example, “Cover” is “Dekking” for products and “Terugkopen” for a short position. Put reusable messages in `common.json`.
3. Supply values as separate arguments, such as `tr("Practice {0}y challenge", years)`. Use a singular and a plural message when the wording changes. Format numbers with the helpers in [format.ts](../format.ts). Pass player names through unchanged.
4. Keep identifiers, option values, rule comparisons and simulation data in their original form. For saved news, journal entries and reports, put the original message template in [nl/engine](nl/engine/). The display layer can match already formatted English strings and translate their embedded labels. Interview stories preserve their named placeholders and resolve evidence before highlighting it.
5. Run `node --import tsx --test tests/i18n.test.ts` and check both languages in the affected screen. A new combination of generated text needs a representative rendering test as well as an entry in the catalog.

## Dutch terminology

Use direct, informal Dutch for instructions and the polite form when addressing a customer during a claim interview. Keep established terms such as claim, COR, loss ratio, expense ratio, compliance and short. Translate deductible as eigen risico and reinsurance retention as eigen behoud. Use verdiende premie, geleden schade, verzekeringstechnisch resultaat and portefeuille in financial statements and annual reports. Name the steps of that result technisch resultaat voor rente, na rente and na herverzekering. Use schadelast for reported or expected claims costs in analyses. Premievoorziening is unearned premium. Call the solvency charge kapitaaleis premie.

Terminology follows the Verbond van Verzekeraars [overview of insurance ratios](https://www.verzekeraars.nl/publicaties/actueel/de-ava-staat-voor-de-deur-een-overzicht-met-kengetallen-verzekeraars), the [glossary in the 2024 financial report](https://www.verzekeraars.nl/media/3suplwhx/financieel-jaarverslag-verzekeringsbranche-2024.pdf#page=39) and the [market report on delegated underwriting](https://www.verzekeraars.nl/media/gyldgvca/marktrapport-volmachten-2025-1e-halfjaar-def.pdf#page=3).
