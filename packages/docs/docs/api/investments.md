---
title: Investments API
---

import { objects, StructType, Method } from './types';

These methods work with [investment accounts](../accounts/investments.md). To create one, pass `investment: true` and a `currency` of `USD` or `CAD` to [`createAccount`](reference.md#createaccount).

Prices, quantities and split ratios are decimals. Fees and all the amounts in a [`Holding`](#holding) are [`amount`](reference.md#primitives) integers.

## Types

### Security

<StructType fields={objects.security} />

### Trade

<StructType fields={objects.trade} />

### SecurityPrice

<StructType fields={objects.securityPrice} />

### SecuritySplit

<StructType fields={objects.securitySplit} />

### Holding

<StructType fields={objects.holding} />

### ReconcilePosition

<StructType fields={objects.reconcilePosition} />

### ReconcileRow

<StructType fields={objects.reconcileRow} />

### ReconcileChange

<StructType fields={objects.reconcileChange} />

### ImportActivity

<StructType fields={objects.importActivity} />

### ActivityRow

<StructType fields={objects.activityRow} />

### ActivityChange

<StructType fields={objects.activityChange} />

## Methods

### `getSecurities`

<Method name="getSecurities" args={[]} returns="Promise<Security[]>" />

Get all securities.

### `createSecurity`

<Method name="createSecurity" args={[{ name: 'security', type: 'Security' }]} returns="Promise<id>" />

Add a security, or update the name of one that is already stored. Returns its `id`, which comes from the exchange and symbol.

An option listed in the US is a security too. Its symbol is its OCC symbol, like `MU270115C00840000`; one written with padding, like `MU    270115C00840000`, or as `MU 2027-01-15 840 call` is stored without it. Its name is always the contract, like `MU 2027-01-15 840 call`. Trades of an option count its shares, 100 for each contract, at the price per share.

### `getTrades`

<Method name="getTrades" args={[{ name: 'filter', type: '{ account?: id, security?: id }' }]} returns="Promise<Trade[]>" />

Get trades, newest first, optionally only those of one account or security.

### `addTrade`

<Method name="addTrade" args={[{ name: 'trade', type: 'Trade' }]} returns="Promise<id>" />

Add a buy, sell, vest, dividend, reinvested dividend, return of capital, move or adjustment, and write its transaction. A vest's, reinvested dividend's, move's or adjustment's transaction has an amount of 0, since no cash moves. To move shares, add a `move-out` with the `transfer_account` they go to: the `move-in` is added there too, and the shares keep their cost. Taking out more shares than the account holds on that date is an error, as is a security in another currency than the account, or a move to an account in another currency.

### `updateTrade`

<Method name="updateTrade" args={[{ name: 'id', type: 'id' }, { name: 'fields', type: 'object' }]} />

Update the `date`, `type`, `quantity`, `price`, `fee`, `withheld` or `amount` of a trade, along with its transaction. Buys, sells, vests and reinvested dividends can change type between themselves, as can dividends and returns of capital, and `adjust-in` and `adjust-out`, but a move stays a move. Changing either half of a move changes both.

### `deleteTrade`

<Method name="deleteTrade" args={[{ name: 'id', type: 'id' }]} />

Delete a trade and its transaction. Deleting either half of a move deletes both.

Deleting a trade's transaction with `deleteTransaction` deletes the trade the same way. Updates to trade and market value transactions are ignored, as are deletes of market value transactions, which follow the account's trades and prices.

### `getHoldings`

<Method name="getHoldings" args={[{ name: 'account', type: 'id' }]} returns="Promise<{ holdings: Holding[], cash: amount, suggestedSplits: SecuritySplit[] }>" />

Get what an account holds and has sold, its cash, and any reported splits waiting for an answer.

### `previewHoldingsReconcile`

<Method name="previewHoldingsReconcile" args={[{ name: 'account', type: 'id' }, { name: 'date', type: 'date' }, { name: 'positions', type: 'ReconcilePosition[]' }, { name: 'cash', type: 'amount | null' }]} returns="Promise<{ date: date, rows: ReconcileRow[], cash: { held: amount, imported: amount | null } }>" />

Compare the positions a broker reports with what the account held at the end of `date`, without changing anything. Each row says how a security compares and suggests the trade that brings the account in line:

- Shares the account doesn't hold, or holds fewer of, are added with an `adjust-in` at the position's average cost.
- Shares it holds more of are taken out with an `adjust-out` at the account's own average cost.
- Shares it holds that the positions leave out get a row with status `missing`. Its `adjust-out` is not suggested, since the positions might leave some out on purpose.
- Positions in another currency than the account, and positions that can't be read, get a row and no change.

The account's own cost is kept for shares that match, even when the broker's cost is different. `cash` is the cash the broker shows, to compare with the account's.

### `applyHoldingsReconcile`

<Method name="applyHoldingsReconcile" args={[{ name: 'account', type: 'id' }, { name: 'date', type: 'date' }, { name: 'changes', type: 'ReconcileChange[]' }, { name: 'cashAdjustment', type: 'amount' }]} returns="Promise<{ trades: id[] }>" />

Record the changes as trades dated `date`, adding any security that isn't stored yet. A `cashAdjustment` other than 0 adds a transaction of that amount to the account's cash. Every change is checked before any is saved, so an error saves nothing.

### `previewInvestmentActivity`

<Method name="previewInvestmentActivity" args={[{ name: 'account', type: 'id' }, { name: 'activities', type: 'ImportActivity[]' }]} returns="Promise<{ rows: ActivityRow[] }>" />

Compare a broker's activity with the account, without changing anything. Each row says whether the line is already in Actual and what applying it would do:

- A line whose id is already on one of the account's transactions is `imported`. Deleted ones count too when reimporting deleted transactions is turned off for the account.
- A trade or transaction without an id that matches exactly, within 7 days, is `matched`. Its change gives it the line's id.
- One that is only close, or that came from another import, is `possible`. Its change records the line, but isn't suggested.
- A buy or sell dated on or before an adjustment of the same security is `possible` with `reason: 'adjusted'`, since the adjustment already set the shares. Its `match` is the adjustment.
- A trade whose cash is already an ordinary transaction of the account within 7 days is `possible` with `reason: 'cash-recorded'`. Its `match` is that transaction.
- A sell of more than the account holds that day is `new` with `reason: 'more-than-held'`, and isn't suggested.
- Shares moved in that the account already holds that day are `held`, and only missing shares are suggested, as an `adjust-in` whose `price` and `amount` may be null.
- Cash moved in or out that matches nothing is `deposit`, and not suggested.
- Options are recorded as trades of their shares: 100 for each contract in the line's `quantity`.

### `applyInvestmentActivity`

<Method name="applyInvestmentActivity" args={[{ name: 'account', type: 'id' }, { name: 'changes', type: 'ActivityChange[]' }]} returns="Promise<{ trades: id[], transactions: id[] }>" />

Record the changes: trades, cash transactions and links, each carrying its line's id so the line isn't imported again. Recording a dividend marks a matching suggested dividend as recorded. Every change is checked before any is saved, so an error saves nothing.

### `getSecurityPrices`

<Method name="getSecurityPrices" args={[{ name: 'security', type: 'id' }]} returns="Promise<SecurityPrice[]>" />

Get the stored closing prices of a security, newest first.

### `setSecurityPrice`

<Method name="setSecurityPrice" args={[{ name: 'price', type: 'SecurityPrice' }]} returns="Promise<id>" />

Store the closing price of a security for a day, replacing any price already stored for it. A price stored this way is not replaced by a fetched one.

### `deleteSecurityPrice`

<Method name="deleteSecurityPrice" args={[{ name: 'id', type: 'id' }]} />

Delete a stored price.

### `updateSecurityPrices`

<Method name="updateSecurityPrices" args={[]} returns="Promise<object>" />

Fetch the closing prices that held securities are missing through the sync server. Returns how many were stored as `count`, and any problems. This needs a connection to a server with [price updates set up](../accounts/investments.md#setting-up-price-updates).

### `getSecuritySplits`

<Method name="getSecuritySplits" args={[{ name: 'security', type: 'id' }]} returns="Promise<SecuritySplit[]>" />

Get the splits of a security that are confirmed or waiting for an answer, newest first.

### `setSecuritySplit`

<Method name="setSecuritySplit" args={[{ name: 'split', type: 'SecuritySplit' }]} returns="Promise<id>" />

Enter a split, or apply a suggested one. It is an error if this leaves a later sell with more shares than are held.

### `dismissSecuritySplit`

<Method name="dismissSecuritySplit" args={[{ name: 'id', type: 'id' }]} />

Ignore a suggested split, so it is not suggested again.

### `deleteSecuritySplit`

<Method name="deleteSecuritySplit" args={[{ name: 'id', type: 'id' }]} />

Delete a split. It is an error if this leaves a later sell with more shares than are held.
