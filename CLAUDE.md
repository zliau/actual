@AGENTS.md
@.github/agents/pr-and-commit-rules.md

# Fork notes: multi-currency and investment accounts

This branch carries two features on top of upstream `master`, one commit each:
"[AI] Add multi-currency accounts", then "[AI] Add investment accounts" (which
builds on it), plus this note. Keep it that way: fold fixes and new tests into
the commit of the feature they belong to with `git commit --fixup=<commit>`
and `GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash <base>`. Nothing is
pushed unless the user asks.

## Before rebasing onto upstream

1. Save the tip: `git branch -f backup/before-upstream-rebase-<n> HEAD`.
2. `git fetch upstream master`, then look at what is new:
   `git diff --stat $(git merge-base HEAD upstream/master) upstream/master`.
3. **Check upstream's new migrations against ours.** Ours are
   `packages/loot-core/migrations/1793*` (8 files). List upstream's new ones
   and search them for the names we add:

   ```bash
   base=$(git merge-base HEAD upstream/master)
   git diff --name-only --diff-filter=A $base upstream/master -- packages/loot-core/migrations/
   git diff $base upstream/master -- packages/loot-core/migrations/ |
     grep -inE 'currency|converted_amount|investment|exchange_rates|securit|trades|dividend_suggestions'
   ```

   A hit means upstream adds a column or table we already add, which fails
   with "duplicate column" or "table exists" on budgets that ran ours, so they
   stop opening. Stop and tell the user before rebasing.

4. Check `ADDITIVE_ONLY_CUTOFF` in `packages/loot-core/src/server/migrate/migrations.ts`
   is still below our ids. Migrations after it may run out of order, which is
   what lets upstream's new migrations sit between or after ours.

Never rename, renumber, merge or edit our migration files: real budgets have
already applied them. If these features go upstream, keep the same ids.

## Migration compatibility to keep in mind

- A budget the fork migrated won't open in an official Actual that has a
  migration the fork lacks, and the reverse ("out-of-sync-migrations"). Keep
  the fork rebased onto whatever version the user's other devices run.
- Sync is fine across versions: unknown tables and columns are kept in
  `messages_pending` and replayed later.

## Where conflicts happen and how to keep them small

- Feature code lives in our own files; upstream files only get one-line seams.
  Keep it that way when resolving conflicts or adding features. Examples:
  `db/currencies.ts`, `aql/schema/currencies.ts` and `aql/schema/investments.ts`
  (spread into `schema/index.ts`), `server/api-investments.ts`,
  `types/api-investment-handlers.ts`, `api/methods-investments.ts`,
  `modals/currencyModals.ts` and `modals/investmentModals.ts` with
  `CurrencyModals.tsx` and `InvestmentModals.tsx`, and
  `docs/api/investments.md` with `investment-types.jsx`.
- Files upstream changes often that still carry real edits:
  `TransactionsTable.tsx`, `transfer.ts`, `net-worth-spreadsheet.ts`,
  `accounts/app.ts`, `budget/base.ts`, `Balance.tsx`, mobile `TransactionEdit.tsx`.
- Snapshot conflicts (`*.snap`): take upstream's version and regenerate with
  vitest `-u`, don't merge them by hand.
- `useCurrencyOptions.ts` keeps its own copy of the currency names in
  `settings/Currency.tsx`. Copy any currency upstream adds there.

## After rebasing

- `yarn typecheck`, `yarn lint`, and `yarn test:debug` (not `yarn test`, whose
  cache can skip packages).
- `desktop-client/src/exchange-rates/native-amounts.test.ts` fails when
  upstream adds a new `$amount` sum. Decide whether it adds up across accounts
  (use `$main_amount`) or within one account (allow it in the list there).
- Report queries that add up income or spending across accounts must use
  `$main_amount` and `.filter(NOT_INVESTMENT_ACTIVITY)`; see
  `reports/spreadsheets/report-amounts.test.ts`. Check upstream's new reports.
- E2E only when the user asks. The user may run dev servers on 3001 and 5006,
  so use a build on another port: `yarn build:browser`, then
  `E2E_PORT=3101 E2E_USE_BUILD=1 yarn workspace @actual-app/web exec playwright test --browser=chromium --reporter=list`.
  `reports.test.ts` "uses filtered months for average spending in a custom
  report" is flaky upstream too.
