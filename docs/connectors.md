# Pippin connectors

Open **Settings → Data Management → Export** and choose **Download portfolio workbook** for the current browser or team portfolio. The export recalculates the figures using the same functions as the API.

If the portfolio has imported evidence, **Include imported sources** adds a second sheet with file locations, original text and each choice or alternative at import. Later edits can change current figures. Treat the filenames and excerpts as company data. The option starts off and the command-line export omits the sheet.

The CLI preview below uses the original fictional Specialty Materials data offline and makes no calls to vendor services.

From the repository root after `npm ci`, run the same examples offline.

```sh
npx tsx scripts/connectors/index.ts preview
```

## Live setup

The commands below each run once. Each requires `--apply`, including reads. Run one company's jobs in its own environment with only its own settings, network access and private output folder. Supply credentials via the job's secret store. Use the company's HTTPS origin for `PIPPIN_SITE_URL` and a member's token from **Settings → API** for `PIPPIN_API_TOKEN`. The API is available in team mode. Use a read token except for Jira. Site URLs take only the HTTPS origin. The Teams workflow takes the complete signed HTTPS URL. The client refuses redirects and reports status without printing live records or response bodies.

The commands below illustrate the parameters. Replace sample IDs with ones from your approved test accounts and choose unused output paths outside the repository. The mappings have local contract tests. Verification with vendor accounts remains open.

### Excel

```sh
npx tsx scripts/connectors/index.ts excel /private/reports/projects.xlsx --apply
```

This writes a filterable workbook from `GET /api/v1/projects`. Every row includes its project ID and version. Pippin supplies the ECV, PI, rank, caveats and PRISM score. Missing figures stay blank, resource units travel with amounts, and text remains literal even if it begins with a formula character. Use Pippin's JSON export to back up the full portfolio.

### Jira Cloud

```sh
npx tsx scripts/connectors/index.ts jira LAB-42 --apply
```

Supply `JIRA_SITE_URL`, `JIRA_ACCOUNT_EMAIL` and `JIRA_API_TOKEN` for a Jira account that can read the issue through the site's REST v3 endpoint using Basic authentication. Use one Jira site per portfolio. Give the Pippin token **Read and change** and permission to submit ideas. The command reads the issue key and summary, then submits a new idea with a link to the issue through `POST /api/v1/ideas`. The title stays tied to the key. The API recognizes exact retries with that token and refuses a duplicate open title. Review and undo in **Settings → API**. An edited summary needs manual review.

### Teams Workflows

```sh
npx tsx scripts/connectors/index.ts teams proj-hffr-pa6 --apply
```

Set `TEAMS_WORKFLOW_URL` to a Teams Workflows webhook that accepts a signed URL and posts an Adaptive Card to the intended channel. One invocation sends the project name, stage, last gate, next gate date when present and a link to its Pippin page. Confirm the destination before running. The workflow accepting a message and the card appearing in Teams are separate events. Check delivery before repeating a request because each accepted call may post a card.

### SAP S/4HANA

```sh
npx tsx scripts/connectors/index.ts sap proj-hffr-pa6 4500000099 00010 Testing /private/reports/comparison.json --apply
```

Supply `SAP_SITE_URL` and a bearer `SAP_ACCESS_TOKEN` with read access to the OData v2 service `API_PURCHASEORDER_PROCESS_SRV`. Give the Pippin project ID, ten-digit purchase order, five-digit item, stage cost name (Feasibility, Development, Testing or Launch) and a JSON destination. The operator pairs the item and stage explicitly.

The file preserves the selected item's net price, price quantity, unit and currency from `A_PurchaseOrderItem`, alongside Pippin's stage estimate and spend in dollars, with both source addresses and the project version. A deleted item, missing price basis or mismatched identifier stops the report. This is a read-only comparison. It leaves currency conversion, invoice reconciliation and any changes to recorded spend to the team.
