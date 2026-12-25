# Data room report navigation

Run `node design/data-room/build.mjs` from the repository root after installing dependencies and after editing the designs. Open `reports/data-room-questions.html` directly, or run `npm run dev` and visit `/design/data-room/`. Both use the isolated preview bundle. The list layout is also available at `reports/data-room-list.html`.

Both start with earned premium per month. Switch between A and B in the header to keep the current report, five multi-select filters, time period, breakdown and view. Choose NL or EN at any point.

- **A · Report list** puts every report one click away, grouped by subject. The tradeoff is less horizontal space for the chart.
- **B · Questions** shows related reports with their figures and trend previews. The analyst desk occupies one sixth of the workspace and follows selections in the chart, matrix and claim triangle.

On the analyst desk, **Scan** compares the current selection with the level assumed in pricing. The white tick marks 1×. Expand a metric for the expected value, or select a portfolio alert to open its chart. **Studies** shows progress and findings. **Advice** lists regional price checks, perils and an expandable list of ICT projects.

Try choosing Aurel and 24 months, then open **How do claims develop?** Select a row in the claim triangle and investigate a peril. Switch between paid, incurred and loss ratio. The triangle groups periods into months, quarters or years as you change the date range. The product picker for these reports leaves the global selection intact.

**What do we insure?** includes coverage modules and risk measures. **Where do we stand out?** includes the full portfolio scorecard, group comparisons, the proposed loss ratio heatmap and the six-month trend radar.

The preview uses six years of synthetic activity. The sample retains object and settlement detail for filtered groups beyond what current saves provide. The analyst desk shows illustrative studies and company-wide advice. Actions that would change the company or open a different game screen show a preview notice. No game store or saved company is loaded.
