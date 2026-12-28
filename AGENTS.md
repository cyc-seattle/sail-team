# AGENTS.md

Guidance for coding agents working in this repository.

Follow `cyc:conventions` (the rules shared by every cyc-seattle repo).

## Overview

`sail-team` is Sail Team, the web app at `cycsail.team`. It's a single-page React app, built by Vite into static files
and served by Caddy on the club's cluster. It has no server of its own. The browser talks to Directus
([cyc-seattle/platform](https://github.com/cyc-seattle/platform)) with the user's own session, and Directus decides what
each person can see and change. The app adds no security of its own.

The app serves all of `cycsail.team`, which isthmia's portal had until #1, and puts its built files under `/_app`
(`vite.config.ts`). The home page (`/`) lists announcements, newest first, and `/links` the other sites the team
uses, both from Directus, so adding one needs no deploy. `/rosters`, where the roster was while the portal had its
own, and `/roster`, where it was until each race team had its own, send old links to the person's own team's roster,
and `/welcome`, where the portal's sign-in pages sent people, sends them to `/`.

## Tasks

mise provides the tools. Run `mise trust`, then `mise run install`.

- `mise run ci`: `check`, then `test`
- `mise run check`: build, typecheck, Prettier check, ESLint, public-data check
- `mise run dev`: serve the app locally, with made-up data from `src/mocks/` in place of Directus, signed in as a
  planner who is also a parent on a team, or, after `?as=team` or `?as=community`, as a parent on a team or on none
- `mise run storybook`: serve Storybook, the catalog of every component. Each push to `main` publishes it to
  [cyc-seattle.github.io/sail-team](https://cyc-seattle.github.io/sail-team/) (`.github/workflows/storybook.yml`).
- `mise run build-storybook`: build Storybook into `storybook-static/`
- `mise run format`: fix formatting and lint
- `mise run test`: run the tests with Vitest
- `mise run build`: build into `dist/`
- `mise run ci-stack`: start platform's CI stack in containers, from `.platform`, a checkout of the platform release
  `package.json` names. It needs Docker and Directus's license in `DIRECTUS_LICENSE_KEY`. `mise run ci-stack-down`
  stops it: stop it the same day, since the license allows a throwaway Directus only if it's gone within 24 hours.
  Its Directus sends a sign-in back only to the app on ports 4173 and 5173 (`CI_STACK_REDIRECTS` in
  `scripts/ci-stack`).
- `mise run integration-ci`: run the journeys in `features/` in a browser against the CI stack, with the app built
  for it and served on `http://localhost:4173`. It isn't part of `ci`.
- `mise run ci-seed`: fill the CI stack with platform's sample data, and print its logins
- `mise run dev-ci-stack`: serve the app on `http://localhost:5173` against the CI stack, in place of made-up data

## Layout

- `src/routes/` holds TanStack Router's file routes. A file's path is its URL: `src/routes/plans/index.tsx` is `/plans`.
  The router plugin regenerates `src/routeTree.gen.ts` on every build and dev run. Commit it, and never edit it.
- `src/router.ts` makes the router. Tests make their own with a memory history.
- `public/` is served as it is. `public/sign-in/` holds the logo and photo on the sign-in page, which platform's
  Authentik links to (`stacks/authentik/index.ts`), so renaming one breaks that page.
- `src/components/ui/` holds shadcn's components on Base UI, `src/components/` the club's own, each with a story beside
  it. `src/components/data-table/` holds the Data Table, a table people change in place, on TanStack Table 9. The
  page holds its changes (`TableEdits`: `useDrafts`, or a plan's held changes) and saves them with the one Changes Bar
  at the foot of the window (`src/components/changes-bar.tsx`), the same on every page. It knows nothing of Inventory, the router, TanStack Query or Directus, so the
  website can share it later. `src/components/date-picker.tsx` is the Date Picker, shadcn's Calendar in a Popover. `src/components/plans/` holds Planning's shared parts: Page Header, Money, Inputs, Version Badge, the
  Financial Plan Actions, and the Plan Details Dialog. `src/components/plans/reports/` holds Planning itself: the
  Planning Page that lists every Financial Plan, and a Financial Plan's reports, each on a Report Page with its Report
  Nav: Overview, Calendar (Plan Calendar), Inputs (Rates Report, with Storage), then in the order of the
  Overview's Revenue and expenses: one Program Area Report for each program area, Non-program (Operations Report:
  other revenue, management and general, and the Operations Plan's own program services and program service revenue,
  by account, `nonProgramOf`), and Fundraising and capital (contributions and grants, fundraising expenses and Capital
  purchases) ([#63](https://github.com/cyc-seattle/sail-team/issues/63)). Their words are platform's planning glossary
  (`docs/glossary.md`, cyc-seattle/platform#478), and the style guide's Words.
  `src/components/teams/` holds Teams: the Teams List, and a race team's Team Page, with its Overview and its Roster
  (`src/components/roster/`).
  `src/components/home/` holds the home page's Announcement List, and `src/components/links/` the Links page's Link
  List. `src/components/website/` holds
  Website's tabs, Monitoring and Problems, with the linked Visit Lists Monitoring shows, and `src/components/bar-line-chart.tsx` the Bar Line Chart it draws. `src/components/household/` holds the household page's
  Share Contact, Member Card, School Field, and Household View, and `src/components/phone-field.tsx` the Phone Field. `src/components/shell/` holds the App Shell around every
  signed-in page: the sidebar on a laptop, and the tab bar on a phone, whose More opens the sidebar. Support, at the
  sidebar's foot, emails the office, and the account menu holds the tools a role gets, such as Directus for Staff
  (`toolsFor` in `src/model/nav.ts`).
  `src/styles/tokens.css` holds the design tokens. Read the style guide's
  [Color and type](https://cyc-seattle.github.io/sail-team/?path=/docs/style-guide-color-and-type--docs) before changing
  any of them, or use the [`design`](.agents/skills/design/SKILL.md) skill.
- `src/guide/` holds the style guide, as MDX pages in Storybook: words, layout, color and type, notes and descriptions,
  editing in the app, and the shared components. Each push to `main` publishes it with Storybook, at
  [cyc-seattle.github.io/sail-team](https://cyc-seattle.github.io/sail-team/?path=/docs/style-guide-introduction--docs).
- `src/directus/` talks to Directus. `client.ts` makes a client that sends the browser's Directus session cookie, and
  `app.ts` is the app's own, at `directus.<the app's hostname>`. `sign-in.ts` sends a visitor with no session to
  Directus's sign-in, and stops instead of looping if they come straight back without one (`session.ts`).
  Directus's session lasts a day from the last sign-in or renewal, so `keep-session.ts` renews it hourly while the app
  is open, and when a request is refused for want of one, renews it and tries again, or sends the person back through
  sign-in to the same page.
  Sign out, in the person's menu, ends the Directus session, then Authentik's (`signOutUrl`), which also ends an
  admin's impersonation.
  `access.ts` reads `/permissions/me` to decide what to show; Directus still checks every request.
- `src/directus/financial-plans.ts` reads Financial Plans (`financial_plans`): the organization's plan for a year,
  holding an Operations Plan and a Program Plan for each of its program areas (`plans`, by `financial_plan_id`). Every
  one shows the results platform calculated (`plan_results`, `plan_result_*`): a frozen one's once, when it was
  frozen, and a draft's about a second after every change to it, wherever it's made. The app never calculates them.
  Each result row names the plan it's charged in (`plan_id`), so one plan's full P&L, with its wages and its indirect
  costs, is one filter. An open draft checks only its results' `calculated_at` every five seconds, and a plan with no results yet every two,
  until they arrive, and reads its inputs and results again when it changes, since platform reruns a draft after every
  change to it (cyc-seattle/platform#426); after 30 seconds without results the page says they couldn't be calculated
  (`src/hooks/use-financial-plan.ts`). Platform never calculates a draft's again when its engine changes (cyc-seattle/platform#284), so a draft whose
  results record another engine hash in `platform_version` than `GET /frozen-plans/engine` says it was calculated
  with an older engine, though a new release with the same engine doesn't, and someone who can edit it can recalculate it (`POST /frozen-plans/drafts/<id>/results`). The reports
  also read what planners entered in its plans (`src/directus/plan-inputs.ts`): each plan's notes, each program's
  settings, each offering with its activities, and the Operations Plan's rates, with each bonus's bonus rate and
  shared cost rate for each program (`plan_bonus_owner_products`). `src/model/reports.ts` makes each report from those and the results: an offering's part of a pool (`pool:`
  lines) is a plan's indirect costs, under the pool its line names in `pool_id`, and everything else of its own is
  direct. Nothing is read from a line's name. The Overview is for the board: Programs, then its Revenue and expenses,
  then its Statement of activity, in the order of a program area's report. Revenue and expenses is the year as Form 990 groups it: revenue by source, by
  the top line of each revenue account's Form 990 line, platform's `revenueSource`, with cost of goods sold netted from
  other revenue, beside expenses by function (`yearOf`). Program service revenue and program services split by
  program area (`yearByReport`), both tables list their lines in the same order as the reports that hold them, and
  each line links there.
  The Statement of activity is the year by account, as the treasurer's workbook lays it out (`activityOf`):
  operating revenue, variable costs (the 6000 accounts, cost of goods sold among them) and general and administrative
  (every other cost) to the net operating income, then outside support (contributions and grants less fundraising) to
  the change in net assets, and capital purchases to the net change in cash. Each account sits under its parent in the
  chart of accounts, its rows the same as a program area's Revenue and expenses' (`statement-rows.tsx`). Programs is
  each program from revenue to net under its area (`programRows`), then other revenue and what's not charged to a
  program (the Operations Plan's lines on no offering, `operationsSplit`) to the same net operating income. An area's
  name opens its report at its Revenue and expenses, and a program's sets it to that program (`?for=`), both keeping
  `?per=`. Programs and each program area's Offerings are the same Steps Table (`steps-table.tsx`), differing only in
  their rows: revenue and each cost have their share of the whole in a narrow column of their own, and sorted by a
  figure it's one ranked list, with gross margin and net tinted green or red by size
  (`src/components/plans/report-table.tsx`). Both show their money Overall, Per participant or Per hour, from a
  dropdown beside the heading (`PerSelect`, kept in the address as `?per=`): every row's own figures Overall over its
  own offerings' target, with target and capacity beside them, or over their activity hours, platform's
  `plan_result_pnl.activity_hours`, with its hours beside them (`divisorOf`). What's outside an area's programs is
  over all its offerings; shares and the rows with no participants show only Overall.
  `/plans` lists every Financial Plan under its year,
  newest first, with the day each is active from: a plan is active from its `effective_from`, and the one in force on a day is its year's
  with the latest date on or before it (`inForce` in `src/model/financial-plans.ts`, cyc-seattle/platform#251). Its
  note, at most 280 characters of inline Markdown (`src/components/inline-markdown.tsx`), shows behind its ⓘ, with the release that calculated its results, from their `platform_version`. A draft opens to its
  checkpoints, newest first, listed under it with who saved each, its note and totals; a checkpoint's own page leads
  back to Planning. Show drafts and Show archived narrow the list. Its status, details, and warnings are icons in fixed places, so they line up. There,
  a Plan Admin sets or clears the date it's active from in its Active column. Its ⋯ menu freezes a draft (`status`) for
  good and archives it (`archived_at`), for a Plan Admin, and deletes a draft, for a Plan Writer. The menus follow `/permissions/me`: `canAdminPlans` in `access.ts`. `/plans/financial/<set>` is its Overview, and
  `/plans/financial/<set>/<report>` its other reports: a Program Plan's program area id, the same in every Financial
  Plan, `non-program` (Non-program, the Operations Plan's), `fundraising` (Fundraising and capital), `calendar`, or
  `rates` (Inputs). The Overview's
  Notes, closed at first, show the Financial Plan's note, then the Operations Plan's notes. Storage, on Inputs, lists the lines on the Storage account, 7351 under 7350 Occupancy/Rent:
  what each program area pays, then what every product pays as indirect costs. A program area's Offerings is each offering's revenue to net, under its program and term,
  and what's outside its programs; per participant, after its target, capacity and break even, which its Inputs
  change. Its rows don't open: each program's and offering's name links to the area's Revenue and
  expenses, set to that one. Revenue and expenses is each account under its parent, from revenue to net, in two
  columns: Excluded, the direct costs on an account outside MTDC (`included_in_mtdc`), and MTDC, everything else
  (`netStatementOf`), for the whole area, a program or an offering, from a dropdown beside its heading kept in the
  address (`?for=`). An amount opens on hover to how it's calculated, which the app writes from the values platform
  stores for each result, never from its words (`calculated_as`, `quantity`, `share_percent` and the rest,
  cyc-seattle/platform#554, `src/model/explain.ts`): a quantity at its rate, a rate as % × $, a share as its percent
  of the whole with the percent on its own step, then the whole's own steps (each share linked to its whole, a
  `plan_result_shared_costs` row, a position's salary or a program's part of a bonus, `src/model/values.ts`). Lines
  added up across offerings read as one share of their whole, the whole itself where all its shares are there, or one
  quantity at its average rate, by account, `line_kind` and unit; with no single unit, nothing. An account with
  sublines leaves it to them, and an entered amount (a fixed cost, a capital purchase, an amount for a date, a
  salary) opens to nothing. A row from before platform stored values shows platform's own words whole, alone. An
  indirect line reads "Z% MTDC share × $Y Insurance", and Indirect costs' heading gives that MTDC share, from its P&L
  row's `indirect_share_percent`, and opens to it.
  Where a program has a bonus (`plan_result_bonus_programs`), Offerings and Revenue and expenses switch together
  between Net and Bonus (`?view=bonus`, `src/model/bonus-base.ts`), from a dropdown at each one's right, in the same
  rows and columns, so switching moves amounts and nothing else. Revenue and expenses shows each account's Excluded
  and Included amounts as platform's `plan_result_bonus_lines` count them, Shared costs in place of indirect costs,
  their heading giving the shared cost rate, each indirect account with its part, then the bonus base. Offerings
  shows each offering's base from its own lines (`bonusStepsOf`), which add up to its program's and term's, with
  Shared costs and Bonus base in place of Indirect costs and Net; a program with no bonus shows none, and per
  participant or hour, a total divides by only the offerings with one. Every bonus base opens to its bonus
  (`bonusHowOf`). Both sections' headings and controls, and their tables' column headings, stay in view as they
  scroll by (`sticky` on `ReportSection`, `stickyHead` on `Table`). A program area's report groups offerings by term: one of the
  Operations Plan's `plan_terms`, which an offering names by `term_id` (cyc-seattle/platform#457). A term's name
  leaves out the year; the one with no name covers the whole year, and the reports head it with the year. Under its
  term and program, an offering is named by its session. Elsewhere, such as on the Calendar, it's labelled by platform's
  `offeringNames`: "J-Pod · Spring", "Guppies · Week 3". The Calendar shows every program area, each area's row with its participants each week, and a first row with every
  program's; it and each area's
  report keep their day in the address (`?day=<date>`). An offering's activity has its program's color down its left,
  solid while its boats are on the water and pale off it, from the activity's `on_water_start_time` and `on_water_end_time`
  (`onWaterOf` in `src/model/schedule.ts`); with either empty it isn't on the water, and the bar is all pale
  (cyc-seattle/platform#544). Each activity shows its times after ◷, and under them, when they differ, its time on the
  water after ≋. On hover or focus it grows in place, over its neighbours and kept on the screen, to show all of it. A block's warnings, which platform names by the block's id
  (cyc-seattle/platform#535), are marked after its name and open on hover. Those about the organization's boats, which
  every area's blocks share (`isFleet` in `src/model/warnings.ts`), name no block, so the Calendar marks them beside the
  day's date, with any other day warning on no block drawn; they're listed on the Overview, each date linked to its day, and
  left out of an area's report and its count. A Calendar day shows the light at CSC, by Shilshole Bay Marina, which suncalc calculates in the browser
  for the day in Seattle's time (`src/model/daylight.ts`): a strip beside its hours, over the hour lines, fading
  from daylight through civil twilight to night at nautical dawn and dusk, with a line and an icon at sunrise and sunset,
  which opens to all six times. The report pages hold no explanatory captions. The engine's warnings and errors show where they apply (`placeOf` in `src/model/warnings.ts`): on a calendar
  day and its activity block, a program, or an offering's row in Offerings. Each program area's report lists its own in a table, a row
  for each kind, which opens to each date's (`groupsOf`),
  and the Overview those about no area, with each area's count beside it, but for capital's: they show on their rows in
  Capital purchases, and are marked on Cash's Capital purchases row (`isCapital`). The count beside a plan's status on every
  report links there. Each report's header is where a
  Plan Writer renames it, changes its note, or duplicates it, and a Plan Admin freezes a draft or makes it active
  from a date. A program area's Inputs, closed at first, above its warnings, are the area's notes, staff time
  and fixed costs, then Programs (each program's settings, with its notes), then each offering's fee, target, capacity
  and note, by program (`area-inputs.tsx`), each a Data Table. On a draft, a Plan Writer changes them in place
  (`src/hooks/use-plan-edits.ts`, `src/directus/plan-edits.ts`): its notes and its programs' notes save as they're written, and the rest, each offering's note included, are held
  (`useHeldTable`) until the Changes Bar's Save, which writes each table's rows in one request and waits for platform's
  new numbers. A draft's
  Inputs groups the Operations Plan's under Staff, Revenue, Resources, Other costs and Calendar, each a Data
  Table, and a Plan Admin changes its numbers, staff levels and dates there, held until Save the same way, a salaried position's salary
  and hourly rate included; names stay as they are, except the rates', and a
  charge's kinds of product, a payroll tax's kind, and Storage, which is a result, don't change. A salary is set, never
  calculated from hours, and split over the hours charged to it (cyc-seattle/platform#512): its Salaried hours, which
  whoever Directus lets add, change and remove `plan_salaried_bookings` does there, each row's position, what it's
  charged to (a program, a program area or a pool, `bookingTargets`), and its hours, held until Save, which creates,
  updates and deletes each table's rows in a request of each kind (`batchesOf` in `src/model/held-edits.ts`), and a bonus with no term is paid for each term its programs run in. Whether a cost
  counts in MTDC is its account's (`included_in_mtdc`), so it shows but doesn't change there. A club plan's
  old address, `/plans/club/<set>`, sends people to its
  Financial Plan. The Form 990 tab's, `/plans/financial/<set>/form-990`, sends them to the Overview's Revenue and expenses.
- `src/directus/inventory.ts` reads and writes Inventory: `assets`, each with its `boats` row when it's a sailboat or
  powerboat, and `boat_classes`. `/inventory` lists every asset by boat class, or by storage area, in a Data Table a Catalog Writer changes in place, and `/inventory/classes` each boat class with
  how many boats CSC has today. `/inventory/storage` shows each storage area (`storage_areas`, by name) with what's kept there, by boat class and kind, and the ft² its boats take against the area's own; each asset names its area in `location_id` (Location). A Catalog Writer adds and edits them in the app, a boat's model showing its class until it has one of its own; an asset that leaves is disposed of
  (`disposed_on`), and Bring back clears it. An asset and its boat details are written in one request, so they never
  disagree. Boat rates belong to each plan, on its Inputs, not here. Anyone who reads `assets` sees Inventory.
- `src/directus/catalog.ts` reads the catalog for `/catalog`, read only, for anyone who reads `accounts`: Programs
  (each product under its program area, with the revenue account it's booked to, and a program's color, its program
  group, whether that's a race team, and the race team's Google Group), Offerings (below), Accounts (the chart of accounts by type, and
  where each cost the planning engine calculates is booked, `organization_cost_accounts`), and Qualifications, each with
  the others it also meets. It reads only the tables the person can read.
- `src/directus/sessions.ts` reads Offerings and Clubspot ([cyc-seattle/platform#430](https://github.com/cyc-seattle/platform/issues/430)).
  A session (`sessions`) is what a family signs up for, such as Week 8, with its dates: one Clubspot session
  (`clubspot_session_id`) in a Clubspot camp (`clubspot_camp_id`), which is what families sign up on at once. An
  offering is one program in a session, sold as one Clubspot class (`clubspot_class_id`); its name and dates are its
  session's (`src/directus/offering-session.ts`). `/catalog/offerings` lists offerings for a year, with each one's term
  (`terms`, by `offerings.term_id`), grouped by camp, program, session or term, both kept in the address. Nothing there is edited: an offering changes in the plan, then Sync
  from plan, on Catalog's Sync tab (`/catalog/sync`), which only a Catalog Writer sees. Each warns where it differs from the active plan or from Clubspot: price against the class's fee in that
  session (`clubspot_session_classes.fee_cents`), capacity against its cap (`clubspot_entry_caps`), and dates
  (`src/model/offering-checks.ts`). Clubspot, for anyone who reads `clubspot_camps`, lists its camps with their status
  (`campStatus` in `src/model/sessions.ts`) and links to each camp's entries and registration form in Clubspot, and
  `/clubspot/camps/<id>` shows a camp's classes by session. Registrations are counted by Directus (`aggregate`), and
  `RegistrationCount` shows how full something is wherever it appears.
- `src/directus/crew.ts` reads and writes Crew ([cyc-seattle/platform#263](https://github.com/cyc-seattle/platform/issues/263)):
  `crew_members`, each someone already in People; `crew_positions`, each with the qualifications it needs;
  `crew_terms`, one crew member in one position, maybe on a race team (`race_team_id`) or in a program area, from a day
  to a day; and
  `crew_qualifications`, each earned on a day and maybe expiring on one. The app never says "term", which already
  means the part of the year an offering runs in: a crew member holds a position. `/crew` lists everyone by name, with
  their current positions and what they're missing or must renew in the next 90 days (`src/model/crew.ts`), its
  filters kept in the address; `/crew/<id>` is one crew member, with their email, positions, qualifications, and website
  profile, whose name the website takes from People, first name only for anyone under 18: the lists on Our Crew and the
  program groups' pages that show them (platform's `website_crew`, [cyc-seattle/platform#464](https://github.com/cyc-seattle/platform/issues/464)), saved with their bio and photo in one request; and `/crew/positions` lists each position with who holds it today. A Crew Writer adds someone found in
  People by name or email, and changes everything here, a photo going into platform's public Website folder. A term's
  pay shows only to those who read it (`canSeePay`). Crew Readers and Writers see Crew (`canSeeCrew`, from
  `crew_qualifications`), not the CRM and Plan policies, who read only who holds which position. Until platform's
  Crew schema is in its published types, its writes go by path.
- `src/directus/announcements.ts` reads `announcements`, which everyone who signs in reads: a title, a Markdown body,
  drawn without its raw HTML, and the day it was posted (`published_on`). The
  [`weekly-announcement`](.agents/skills/weekly-announcement/SKILL.md) skill writes the week's roundup.
  `src/directus/links.ts` reads `links`, which a Link Writer keeps in order (`sort`). Platform's hook fills each one's
  preview from the site (`preview_description`, `preview_image`), and the page's content security policy lets images
  load from any https site for it.
- `src/directus/monitoring.ts` reads the website's problems, visitors, pages, referrers and domains from platform's
  `monitoring` endpoint, which asks Google when the page opens and keeps nothing
  ([its docs](https://github.com/cyc-seattle/platform/blob/main/docs/website.md#the-monitoring-page)). `/website` is
  Monitoring, and `/website/problems` Problems, which share how far back they look (`?weeks=`). Whoever reads
  `website_settings` sees Website (`canSeeWebsite`), though platform's endpoint may still refuse them. A section Google
  didn't answer for is null, and says so in its place. Its tabs are listed in
  `src/components/website/website-page.tsx`. `/monitoring`, where it was, sends old links there.
- `src/directus/teams.ts` reads the race teams ([cyc-seattle/platform#404](https://github.com/cyc-seattle/platform/issues/404)):
  a race team is a program group (`program_groups`) with a `race_teams` row, and the groups form a tree, such as
  Junior Race Teams > Doublehanded Race Team > J-Pod. A race team inside another is a pod; one whose parent isn't a
  race team, or can't be read, is top-level (`src/model/teams.ts`). A program is on a team when its
  `program_group_id` is the team's group. `/teams` lists the top-level teams, each with its pods, and
  `/teams/<group id>` is a team's Overview: its Google Group, its pods, who holds a position on it today
  (`crew_terms.race_team_id`), and the offerings of its programs and its pods' that haven't ended.
- `src/directus/roster.ts` reads the rosters. A roster is a top-level race team's, and its divisions are its pods, or,
  for a team with none, its programs. It reads each program's current or most recent offering, its confirmed
  registrations, the sailors' guardians, their names and schools, and the email and phone Directus lets the person
  see. Directus's rules decide who appears, so the page filters only on ids, statuses, and dates, which platform's
  query guard allows, and joins the rest in the browser (`src/model/roster.ts`). `/teams/<group id>/roster` is a
  team's Roster: a table on a laptop and a card each on a phone, narrowed to one of its divisions or a school, with a
  search by sailor's or guardian's name that looks across every team. All of it is kept in the address. A pod's
  roster is its team's, narrowed to the pod. `/roster` opens the person's own team's roster, or the first they can
  see. Only households on a team and Crew, Staff, and Admin see Teams (`canSeeTeams`, from `race_teams`).
- `src/directus/household.ts` reads the signed-in person's household: the people Clubspot links through a shared
  sailor, which platform's sync groups (`people.household_id`). It finds their own record by
  `id = $CURRENT_USER.person_id`, the person their login is linked to (a person can have several logins), then their household with its `members`, since the query guard refuses a Team
  user's filter on `household_id`, and their guardian links, which make them a guardian or a sailor
  (`src/model/household.ts`). `/household` shows them, and anyone in it, children included, changes each person's display
  name and phone, and a sailor's school: one of the known `schools` (`school_id`), or none with the one typed in after
  choosing Other (`school`), never both. Phones are
  saved in E.164 and shown formatted (`src/model/phone.ts`), since Clubspot stores most as bare digits. Only an adult
  changes the household's one `share_contact`, which decides whether its adults' email and phone show on the rosters.
  Directus still checks every edit.
- `src/mocks/` answers Directus's requests with made-up people and permissions, in `mise run dev` and in tests. Never
  put real club data there.
- `mise run check` and the pre-commit hook fail on a uuid, phone number or email that isn't made up, added to a test,
  mock, fixture, story or feature (`cyc-check-public-data` from `@cyc-seattle/ts-config`). Use uuids like
  `00000000-0000-4000-8000-000000000001`, `example.org` emails and 555-01xx numbers. A value that is public on
  purpose goes in `.public-data-allow` with a comment that says why.
- `mise run integration-ci` runs the journeys against a CI stack, reading its services and logins from
  `.platform/.ci-stack/target.json` (`CI_STACK_TARGET`, `test/features/target.ts`). Each scenario's visitor is made up for it (`test/features/visitors.ts`): a Directus user on the
  Community role and, for a planner, a person in a group that gives their Plan policies (Plan Reader; Plan Writer; or Plan
  Writer and Plan Admin), the way the club gives policies.
  The sign-in journeys sign in through Authentik's emailed link, which Authentik sends to Mailpit, one at a
  time. Every other journey gives its visitor a password and signs in to Directus directly, three scenarios at a
  time. A plans scenario also makes a made-up organization (`test/features/club.ts`): its accounts, a program area and
  product, and Financial Plans, each holding an Operations Plan and an area's plan with its program's settings and
  blocks, frozen the way a Plan Admin freezes them, so platform calculates their results. A teams scenario makes a race team, its pods and programs, its crew, and
  households (`test/features/squad.ts`), with the Clubspot rows
  clubspot-sync would read them from, and waits for platform's hook to move a parent on a team to the Team role. The CI stack's `backend:frozenPlansDeletable` lets its admin delete them afterwards; prod refuses it.
  Everything is deleted when the scenario ends, and a later run on the same stack deletes what an earlier one left.
  The steps reach only the CI stack that `CI_STACK_TARGET` names, never prod.
- `features/` holds the journeys in Gherkin, with their steps in `test/features/`. Each is living documentation of how
  the app behaves for a club member, so write it in their words. A scenario tagged `@fixme` is agreed but not built
  yet: a features PR adds it, and the PR that builds it removes the tag.
- `test/` holds the unit tests, `*.test.ts` or `*.test.tsx`. `mise run test` also runs every story as a test in
  Chromium, with axe (the style guide's Shared components).

Claude Code reads skills only from `.claude/skills`, so link them there once:
`mkdir -p .claude && ln -s ../.agents/skills .claude/skills`.

Playwright downloads a Chromium that runs on most Linux, macOS, and Windows machines. Where it can't, such as on NixOS,
point `PLAYWRIGHT_BROWSERS_PATH` at a matching set of browsers in a git-ignored `mise.local.toml`.

## Deploys

`stacks/app` is the app's one Pulumi project: a platform `WebService` that serves the image on the environment's
domain. The image is Caddy serving `dist/` (`Dockerfile`, `Caddyfile`), with a content security
policy that lets the page call only itself and Directus.

- A PR's push runs CI and the journeys, and once both pass a maintainer merges it, squashed.
  Contributors push branches and open PRs; only maintainers merge. A push to `main` previews prod, and applies prod
  once a maintainer approves. The deploy runs the image tagged with the commit, and builds and pushes it when the
  registry hasn't got it yet (`deployedImage` in `stacks/app/cluster.ts`). All of it goes through the org's
  `deploy.yml` (`.github/workflows/pull-request.yml`). `gh workflow run pull-request.yml --ref main` retries main's
  deploy.
- `integration-ci.yml` runs the journeys on every PR and every push to `main`, on a CI stack started from the
  platform release `package.json` names (platform's `docs/testing.md`, "From another repo"). Its `integration` job
  passes only when they do, so it's the one to require. It needs the `DIRECTUS_LICENSE_KEY` secret, and skips with a notice without it, as on a PR from a fork. When the journeys fail, it
  uploads `test-results/` as `test-results-ci`, kept 7 days: each failed scenario's page snapshot
  (`error-context.md`) and trace.
- Never force-push. To bring a branch up to date, merge `origin/main` into it.
- When the journeys fail, reproduce the failure locally on a CI stack of your own before you push a fix:
  `mise run ci-stack`, `mise run integration-ci`, then `mise run ci-stack-down`.
- Prod is the only stack: there's no dev ([cyc-seattle/platform#171](https://github.com/cyc-seattle/platform/issues/171)).
  `mise run preview` and `mise run deploy` act on `$PULUMI_STACK`, which defaults to `prod`. Preview before every
  apply. Local deploys are only for breaking glass.
- Prod's stack also holds the domain's A record (`apexRecord` in `stacks/app/cluster.ts`), adopted from isthmia's
  portal.
- Directus already allows `https://<domain>` as an origin and a sign-in redirect, because the portal was there, so the
  app needs nothing from platform's Directus settings.

## Words people read

Write and review every word a person reads in the app, such as a label, a button, a warning, or an empty state, with the
`ui-copy` skill from [cyc-seattle/agent-skills](https://github.com/cyc-seattle/agent-skills). A review checks any
change to those words against it. The planning warnings come from platform's engine, so fix their wording there.

## Pull requests that change what people see

The maintainer reviews a UI change from screenshots in its PR description, not by checking out the branch. Every PR
that changes a page or component shows them there:

- Both review sizes from `cyc:conventions`, laptop and phone, but only the laptop for an admin screen, which needs no
  phone layout (the style guide's Layout). Before and after, when it changes an existing page.
  Light and dark, when it changes colors.
- Host them on the `screenshots` branch, which is never merged: commit them to `pr-<number>/` on it, push, and embed
  each with `https://raw.githubusercontent.com/cyc-seattle/sail-team/<commit>/pr-<number>/<name>.png`, using that
  commit's SHA so the link never changes. Never put them on the PR's own branch, or only in `.plans/`.
- Storybook or Playwright's `page.screenshot()` can take them. For a page with real data, take them on a CI stack of
  your own, never on prod: `mise run ci-stack`, `mise run ci-seed`, then `mise run dev-ci-stack`, and sign in as one
  of the sample logins `ci-seed` prints. Run `mise run ci-stack-down` the same day. Storybook's Laptop and Phone viewports use these sizes,
  the story tests run at both, and the journeys run at the laptop's (`playwright.config.ts`).

Before asking for review, run the [`ux-review`](.agents/skills/ux-review/SKILL.md) skill on the change, and fix what it
finds. It checks the change against the
[style guide](https://cyc-seattle.github.io/sail-team/?path=/docs/style-guide-introduction--docs): shared components,
words, layout, notes and descriptions, and editing in the app.

## Code style

TypeScript with ESLint and Prettier from `@cyc-seattle/ts-config`. ESM: relative import paths carry the `.ts` or `.tsx`
extension. Imports through `@/`, which is `src/`, leave it off, as shadcn writes them. PR titles are conventional commits. Never push to `main`.

### Comments

Comments explain **why**, not what. Keep them to a line or two. Write one where a reader would otherwise get it wrong: a
non-obvious constraint, a surprising API behavior, or a decision that looks arbitrary but isn't.

- Don't narrate the code, restate the diff, or argue for the approach you chose.
- Cite an issue instead of recounting its discussion.
- Don't cite a local plan file. A `docs/` reference is fine.

The same applies to docs: record the outcome, not the path to it.
