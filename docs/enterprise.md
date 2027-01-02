# Enterprise pilot

Use a fresh browser profile with fictional data. A browser stores its own edits on this origin. A team server stores shared records in one company's database. Keep live records out of a demo. The pilot makes no claim about adoption, price, accuracy on customer files or readiness for production.

## Run a gate meeting

1. Open **Portfolio Review → Start meeting**. You can also press Ctrl K or Command K and find **Gate meeting**. Projects needing attention come first, in the order on the dashboard. Other eligible projects follow. The order stays fixed until you leave the meeting or reload.
2. Use **Next** or choose a project. Check the funding request, the date of the next review, staffing clashes and high risks. **Gate sheet** opens the supporting detail in another tab. **Print brief** prints the current project.
3. In **What if**, select projects to exclude. On the unchanged Specialty Materials sample, try Laser-Marking and Halogen-Free together. Compare the remaining expected commercial value (ECV), its coverage and total staffing clashes across all scheduled weeks. One person over capacity for two weeks counts as two clashes. The selection leaves bookings and funding unchanged.
4. Return to **Agenda**. In team mode, only directors can choose **Record decision**. Recording applies the decision immediately. Evaluators and viewers can follow the agenda, compare options and print.
5. Open **Decisions**, choose the review date and select **Print minutes**. Pippin builds the minutes from all portfolio decisions for that date, including reviews made from project pages. **End meeting** returns to the review pack without saving a separate copy of the minutes. Keep an approved printout or PDF if you need a fixed record. A director can use **Undo decision** on a project’s latest eligible review under **Gate Reviews**, which removes it from future copies.

## Follow up after a decision

Open **Actions** in the meeting or press Ctrl K or Command K and search for **Gate actions**. This list spans all review dates. It shows open conditions and current gate Holds for active projects, with the earliest deadline first. A later review can restate a condition. The list uses its latest terms and removes met conditions, including those met through a linked customer milestone.

- Find a project, owner or customer milestone, or narrow the list by deadline. **No date** finds older Holds that lack follow-up terms. Missing owners and dates stay blank in the export. A manually paused project alone creates no gate action.
- Open the project to work on the condition, or **Recorded gate sheet** to see the original decision. Both open in another tab. Resolve a Hold by recording a new review.
- **Print actions** and **Export actions to CSV** use the displayed selection. The CSV includes the project, review and condition IDs. Keep these files within your company.

## Update or export projects

In **Pipeline → Grid**, check the projects you want. Filtering removes hidden rows from the selection. Choose **Export selected to CSV** for checked rows only. The top **Export CSV** button includes all projects by default, even hidden killed and completed projects. With a search or filter applied, it exports the matching rows.

**Assign people** lets a director change the lead or sponsor name on the checked projects. Review the changes before saving. This does not book hours, grant access or send messages.

Use **Undo** after saving or **Settings → Data Management → Previous Data → Put Back** later. Batch assignments, imports and data replacements share one saved copy. A later edit to an affected project can prevent Undo. In team mode, the copy stays in the same tab until you close it or sign out.

## Prepare the supporting evidence

1. Open **Capacity**. On a new Specialty Materials portfolio, Kenji Watanabe has a shortfall of eight hours. Open the Laser-Marking assignment from the clash. Change it to eight hours a week, check the projected workload, save and reload. Only assignments to active projects reserve hours. In team mode, a director can choose **Add person → Team member** to copy a display name once, then enter a staffing role and available hours. A stable planning ID prevents picking the same account twice. Account changes leave the plan intact and staffing changes leave access intact. Manual entry works in both modes.
2. Open **Settings → Data Management → Import & Reconcile Documents** (or `/migration`) and choose **Try fictional files**. Compare the $160,000 spreadsheet entry with the $180,000 meeting note. Select one or skip the field, review changes, then confirm. Open **Imported sources** to see the location and original excerpt, including the alternative. Check the current financials and use the source link to return. A later manual edit can differ from an imported estimate.
3. **Portfolio Review** shows the gate agenda. Open a project’s gate sheet or choose **Start meeting** for the full meeting pack. Check the gate, funding and staffing decisions with the portfolio owner. Reference US trademark filing accuracy lives under **Methodology → Launch odds**.
4. Under [Settings → Data Management → Export](connectors.md), download the current portfolio Excel workbook. Include imported sources only if the recipients may read the filenames and excerpts.

### Compare assignments

On the unchanged Specialty Materials sample, open **Capacity** and choose **Adjust** for Kenji's Laser-Marking work. Keep the full 16 hours and choose Grace Liu instead. The person list shows how much time would remain in the tightest week after the change. Open **Weekly impact** to check both schedules. Kenji drops from 40 to 24 hours and Grace moves from 0 to 16. One person-week over capacity clears. Check for new and ongoing clashes before choosing **Save assignment**. Cancelling leaves the original assignment in place.

### Reconcile a batch

**Migration** shows up to 20 projects per page. Search by project, field or source. **Disagreements** includes differing readings even after you choose one. **Skipped inputs** shows fields you chose to omit. **Find conflict** takes you to the first unresolved choice across all pages and clears any filters hiding it. **Review changes** covers the whole selection, including other pages.

**Blank inputs** identifies an empty table cell under a recognized heading when the batch supplied no reading for that input. A reference here helps locate a gap. A blank supplies no evidence or zero. An explicit zero is a reading. **Left out** lists values the reader could not use. If several payoffs need supporting inputs, **Review payoff** takes you to the affected project.

The reader accepts tables in CSV, TSV, XLSX, PPTX and DOCX. Include a Project or Name column and at least one input such as Development cost. Repeat the header whenever columns change order. Leave missing cells blank. Numbers on cover sheets without a project column appear under **Left out**. A reference such as `Slide 1 · Table 2!C3` points to the third column and third row of the second table on the first slide, counting the header. Separate nested tables and unmerge Word or PowerPoint data cells before importing.

For a portfolio export, check the original headings under **Review inputs**. For example, Project Manager Name maps to Lead, Pipeline Status to Status, Current Gate to Gate number and Estimated Development Cost (USD) to Development cost. Pippin accepts its own stage and status names regardless of case, spaces or hyphens. Check **Left out** for unfamiliar workflow terms, ambiguous headings such as Owner or Total Cost, and calculated results. Correct the source file and reload it to include a missing input.

For labelled text in PPTX, DOCX or TXT, start with `Project: Harbor Weave`, followed by lines such as `Development cost: $160,000`. Repeat the project name on each slide and after a project table. Split batches at 20 files, 10 MB or 5,000 inputs. Give each file a distinct name.

Check skipped fields and every conflict. The reader has no OCR or general prose interpretation. It sends no document to a model. A skipped field leaves an existing value alone. The normal project importer calculates derived values using Pippin's own formulas. Project financials keep the latest imported source set for each selected field, up to 250 references per project. Excerpts and filenames travel with project data. Keep the original files separately under the company's retention policy.

Before importing a payoff that would produce an ECV, the workbench checks for missing costs and unconfirmed probabilities at the applicable gate. Supply the missing sources or deselect **Payoff PV** to import the available inputs without the projection. Pippin's usual starting values for a new project are separate from the imported sources.

## Operate a company service

Follow [team setup and recovery](self-hosting.md) and [hosting several companies](enterprise-hosting.md). Give each company a distinct origin, process, database, backup path, identity client and secrets. The reverse proxy selects the service by its fixed hostname. Never switch a database based on a request parameter. The operator and proxy remain shared trust boundaries.

### Company sign-in and directory

Bootstrap a director as in team setup. Supply `PIPPIN_OIDC_ISSUER` (exact HTTPS issuer), `PIPPIN_OIDC_CLIENT_ID` and `PIPPIN_OIDC_CLIENT_SECRET` in the server environment. Register `https://<company host>/api/auth/callback/company` with the provider. Use OIDC discovery with signing keys, authorization code with PKCE and the openid, profile and email scopes. Enable MFA with the provider. Company sign-in matches the issuer and immutable subject. An email match alone cannot join an account. Local sign-in and director invitations remain available.

To provision users, also set a separate random `PIPPIN_DIRECTORY_TOKEN` of at least 32 characters. Configure the directory's SCIM base URL as `https://<company host>/api/scim/v2`. Use a bearer token over HTTPS, suppress request and response logging, and keep credentials outside the repository. This is a subset of SCIM 2.0.

| Operation | Contract |
| --- | --- |
| POST /Users | Set userName to the email and externalId to the exact OIDC subject for this client. An optional displayName is supported. New members start as viewers. The director assigns roles in Settings. |
| GET /ServiceProviderConfig, /ResourceTypes, /Schemas | Discover supported operations and User attributes with the same bearer token. Individual records are available at /ResourceTypes/User and /Schemas/{schema URN}. |
| GET /Users | Active directory users for this issuer. Supports `userName eq "value"` and `externalId eq "value"`, startIndex and count, up to 100 per page. Subjects are case sensitive. |
| GET /Users/{id} | Fetch one directory-managed member by the returned Pippin ID. |
| PATCH /Users/{id} | Replace userName or displayName in one request using named paths or an object of attributes. For removal, send a single Replace operation with path active and boolean false. This removes the account, sessions and API tokens. The last director must remain. |
| DELETE /Users/{id} | Same removal. Provision again to return as a viewer with a new ID. |

Renaming a member preserves the Pippin ID, issuer, subject and role. Changing the email ends current sessions, cancels pending password links for the member and clears email verification. If another member has the new address, the entire update fails with HTTP 409. Group sync and dormant account reactivation require further work. Check the subject mapping, callback URL and provisioning requests with a test tenant before relying on automatic removal.

### Audit and recovery

Directors can open **Settings → Team → Audit history → View changes** to see recent activity, including sign-ins and session endings. A session can end for several reasons, including removal by a director.

Choose a **Project** by name or enter a **Record ID**, then select **View changes**. The project list shows the current names and includes the ID when names match. Use the ID to find a deleted project's history. Expand an event for the actor and record IDs, the original fields and the exact time in UTC. **Hide changes** closes the list and keeps your filter. **Older changes** moves back 50 events at a time and keeps the filter. **Clear filter** returns to all records.

To find changes by one person or service, expand an event, select **Filter by actor** and choose **View changes**. You can also paste an exact **Actor ID**. **From (UTC)** and **Through (UTC)** include both full UTC dates. Filters apply together. The project selector uses the project record ID, while a gate review or session has its own ID. Use **All records** with the appropriate **Event** filter for gate reviews, sign-ins and session endings.

**Export page to CSV** downloads the displayed events, up to 50. **Export all matches to CSV** reads every event matching the current filters, starting with the latest match when the export begins, even if you're viewing an older page. Newer events that arrive during the export wait for the next one. Your place in the list stays the same.

Follow the event count or choose **Cancel export**. The browser starts the download only after it has read every page. Cancelling, losing access or a failed read leaves no partial file. An export above 50,000 events or 16 MiB requires narrower filters. For larger histories, try separate, non-overlapping UTC date ranges.

Both exports include the event ID, UTC time, actor ID, action, record type, record ID and changed column names. Filenames include the newest and oldest event IDs. Treat the files as private. They exclude display names, project titles, field values and source excerpts. Keep a database backup for recovery.

Migration 0067 begins recording row creation, updates and deletion in the same SQLite transaction as the change. It records actor ID, record ID, operation, time and updated column names. An API actor has an `api:` prefix. Provisioning uses `directory`. Operations outside a request use the related account where available or `system`. The service omits field values, including passwords and source excerpts. History covers writes, with no reconstruction of earlier activity, read log or field-level history inside JSON columns.

The append-only triggers operate within the database. A database administrator controls that file. Maintain protected off-host copies and test restores with the service closed to users. Check membership, current directory state, tokens and sessions after a restore. A JSON export alone omits that state and the audit history.

## Reproduce the local checks

- Compare [figures against 44671a1](enterprise-figures.md) for both sample portfolios.
- Repeat the [browser and team walkthroughs](enterprise-benchmark.md) and check the fictional file reader.
- Run the [concurrent edit and recovery rehearsal](enterprise-rehearsal.md) against a disposable SQLite database.
- Follow the [two-company check](enterprise-hosting.md) to verify separate local services before considering live hosting.

## Evidence required before a live pilot

- Choose hosting, data location and a price to investigate. Confirm interest and current costs with three to five portfolio managers before treating the sales estimate as evidence.
- Obtain approval for test accounts and a file-handling agreement. Have an independent reviewer assess isolation and access controls before any real customer data is used.
- Have an independent evaluator hold the programme records and answer key. Count correct, missed and unsupported numbers and verify every reference. Compare figures against revision `44671a1` in browser and team modes. Keep raw records and keys outside the checkout and logs.
- Exercise live connectors, concurrent browser saves, recovery and backups on the proposed host. Record setup hours, corrections at the first gate meeting and whether the company returns for the next one. Keep synthetic checks separate from customer outcomes.
