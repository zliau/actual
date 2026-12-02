# Investment Accounts

An investment account tracks the stocks and funds you hold. It lists what you bought and sold, fetches daily closing prices, and shows what your holdings are worth and how much you have gained or lost. The account's balance includes that value, so your net worth follows the market.

Investment accounts are always off budget, so nothing in them affects your budget.

## What Is Supported

- Stocks and funds listed in the US, in US dollars.
- Stocks listed on the Toronto Stock Exchange, in Canadian dollars.
- Options listed in the US, which you buy and later sell or let expire. Writing options, and exercising them, aren't supported.

Each investment account uses one currency. If your brokerage holds both, create one account for each currency, and put them in the same account group to see them together.

If your main currency is different from the account's, the balance is converted to your main currency in totals using your [exchange rates](../budgeting/multi-currency.md).

## Creating an Investment Account

1. Click **Add account** at the bottom of the sidebar. If you use a server, choose **Create a local account**.
2. Enter a name, and check **Investment account**.
3. Choose **US Dollar** or **Canadian Dollar**.
4. Under **Starting cash**, enter the cash the account holds now. If you are about to enter your past trades, enter the cash from before the first one instead.
5. Click **Create**.

The account page now shows a **Holdings** table above the transactions.

## Recording Trades

To record a trade:

1. Click **Add trade**.
2. Choose **Buy** or **Sell**, and the date.
3. Enter the symbol, like `AAPL`. If you have set up price updates, enter a symbol or company name and click **Find symbol** to search.
4. Enter the number of shares, which can be a fraction, the price per share and any fee.
5. Click **Save**.

If you have set up price updates, Actual fills in the price for you once you have entered the symbol and date. It uses that day's closing price, or the last closing price before it on a weekend or holiday, and shows the day it came from below the price. The closing price is usually a little different from the price you paid, so type over it with the price from your broker if you want an exact match. To get the closing price back, clear the price.

To change or delete a trade, click the holding in the table and then click the trade.

Each trade moves the account's cash. Buying 10 shares at $100 with a $5 fee takes $1,005 out of the cash, and selling takes the proceeds less the fee in.

:::note
Money moving into the account is an ordinary [transfer](../transactions/transfers.md) from your bank account. Record those too, or the cash shown in the account goes negative when you buy.
:::

### Stock You Receive as Pay

If your employer pays you in shares, such as RSUs, record each vest as a trade:

1. Click **Add trade** and choose **Vest**.
2. Enter the vest date and the symbol.
3. Under **Vested**, enter all the shares that vested. Under **Withheld**, enter any shares your employer held back for tax.
4. Enter the price on the vest date. Your vest statement shows it, and if you have set up price updates, Actual fills in that day's closing price.
5. Click **Save**.

Only the shares that reach your account are added, and no cash leaves the account. Their cost is the price on the vest date, which is also what your gain or loss is worked out from when you sell. Below the fields, Actual shows the shares you received, the pay the vest is worth, and how much of that was withheld for tax.

Shares you receive as pay don't affect your budget until you sell them and move the cash to a budget account, since you can't spend them before then. Shares that haven't vested yet aren't yours, so don't record them until they vest.

### Dividends

To record a dividend a stock paid you:

1. Click **Add trade** and choose **Dividend**.
2. Enter the date it was paid and the symbol.
3. Under **Amount**, enter the cash you received.
4. Click **Save**.

The dividend adds its cash to the account, and it counts toward the stock's return in the investment performance report. Click the holding to see its dividends with its trades.

If you have already entered dividends as deposits, delete them and record them as dividends instead, so that they count toward the stock's return.

#### Suggested Dividends

Actual shows a message when a stock you hold pays a dividend, once price updates are set up. It shows the amount per share, the shares you held on the ex-dividend date, and what that comes to before tax. Dividends paid before the stock's prices were first downloaded are not suggested, so enter those yourself.

- Click **Record as cash** to add the dividend. The form opens filled in, with the ex-dividend date as the date. Change it to the day the cash arrived if you like, then click **Save**.
- Click **Record reinvested** if the dividend bought more shares. Change the date to the day the shares were bought and enter the shares your broker shows, then click **Save**.
- Click **Ignore** if you don't want to record it.

The amount is before tax. If tax was withheld, change the amount to what you received.

Dividends of Toronto stocks come from Yahoo Finance, like their prices.

#### Reinvested Dividends

If a dividend bought more shares instead of paying you cash, as with a dividend reinvestment plan (DRIP), record it as a reinvested dividend:

1. Click **Add trade** and choose **Reinvested dividend**.
2. Enter the date, the symbol, the shares the dividend bought and their price.
3. Click **Save**.

The new shares cost what the dividend paid, so their cost is added to the holding's average cost. No cash moves, and the dividend counts toward the stock's return.

#### Return of Capital

Some funds pay part of their distributions as a return of capital, which is your own money paid back rather than income. Your tax slip or statement shows how much. To record it:

1. Click **Add trade** and choose **Return of capital**.
2. Enter the date, the symbol and the amount.
3. Click **Save**.

A return of capital adds its cash to the account and lowers what your shares cost. If it lowers the cost below zero, the cost stays at zero and the rest counts as a realized gain.

### Moving Shares Between Accounts

When shares move from one of your accounts to another, such as from your employer's stock plan to your own brokerage, record the move instead of a sell and a buy. A sell and a buy would count a gain you didn't make and lose what the shares cost you.

To move shares:

1. Open the account the shares are leaving, click **Add trade** and choose **Move to another account**.
2. Under **To**, choose the account the shares are going to. It needs to be another investment account in the same currency.
3. Enter the date, the symbol and the number of shares.
4. Enter the price per share on that day. Actual fills in that day's closing price if you have set up price updates. The price is only used to value the shares in each account, and doesn't change what they cost.
5. Click **Save**.

The shares leave the first account and arrive in the other, which shows them in its Holdings table at the same average cost. No cash moves. If you later change a trade from before the move in the first account, the cost in the other account follows.

To change or delete a move, click the holding in either account and then click the move. Changing or deleting it changes or deletes both sides.

### Adjusting Holdings

Sometimes the account holds shares it has no trades for, such as when you start tracking an account part-way, or your broker's statement shows a different number of shares than Actual. Record an adjustment to bring the account in line. An adjustment moves no cash and doesn't count as a gain or a loss.

To add shares:

1. Click **Add trade** and choose **Add shares (adjustment)**.
2. Enter the date, the symbol and the number of shares.
3. Enter the price per share on that day. Actual fills in that day's closing price if you have set up price updates. The price values the shares, and doesn't change what they cost.
4. Under **Cost**, enter what each share cost you. Your broker usually shows this as the average cost or book cost. They are added to the holding's average cost.
5. Click **Save**.

To remove shares, choose **Remove shares (adjustment)** instead and enter the date, the symbol, the number of shares and the price on that day. The shares leave at the holding's average cost.

If shares really were sold, record a sell instead, so the gain or loss counts. If they went to another of your accounts, record a [move](#moving-shares-between-accounts).

### Importing Holdings From Your Broker

If your broker lets you download your holdings as a CSV file, Actual can compare it with the account and record the adjustments that bring the account in line. This is useful when you start tracking an account, and to check the account against your broker from time to time.

1. Download the holdings or positions file from your broker. It needs a column with the symbol and one with the number of shares. A column with the average cost or the total cost lets Actual add shares at what they cost you.
2. Open the investment account, click **Import** above the Holdings table and choose **Holdings file…**, then choose the file. On a phone, tap **Import** next to **Add trade**.
3. If the file has lines before its column headers, such as a title or a cash summary, enter how many under **Skip start lines**. Do the same for lines after the holdings under **Skip end lines**.
4. Under **Columns**, check which column holds each value. Actual guesses from the column names. Only the symbol and the shares are needed. The others help:
   - **Currency** leaves out rows in another currency than the account's.
   - **Cost currency** says which currency the costs are in, when the file has a column for it.
   - **Exchange** tells a stock listed in the US from one listed in Toronto.
   - **Long or short** marks short positions, which Actual doesn't support and leaves out.
5. If your broker shows costs in another currency than the account, enter what one unit of that currency is worth in the account's currency. For example, a Canadian broker often shows the cost of US stocks in Canadian dollars. With a **Cost currency** column, only costs in another currency are converted, and Actual names the currency. Without a rate, you can enter those costs yourself in the list.
6. Check the date the holdings are from, and the cash. If the file says the date it is from, such as "As of 2026-12-11", Actual uses it. Rows of cash, such as a "CAD" row with a price of 1 or a "Cash" row, fill in the cash for you. Enter or change the cash if you want Actual to adjust the account's cash to match.
7. Check the list, tick the changes you want and click **Apply changes**.

The list has a row for each stock:

- **No change**: the account holds the same number of shares. It keeps the cost Actual worked out, and shows the file's cost if that is different.
- **Add**: the account is missing shares. They are added at the file's average cost. Enter the cost if the file doesn't have one.
- **Remove** or **Sell**: the account has more shares than the file. Choose **Sell** if you sold them, so the gain or loss counts, or keep **Remove** if they were never really there.
- **Not in the file**: the account holds a stock the file doesn't list. It isn't ticked, in case the file leaves some stocks out.
- **Another currency**: the file lists a stock in another currency, or on another exchange, than the account. It is left out. Import the same file into your account for that currency.

Rows the file has that aren't holdings, such as totals, show up as rows Actual couldn't read and are left out.

Actual remembers the settings for each account, so the next file from the same broker only needs checking.

### Importing Activity From Your Broker

If your broker lets you download your activity or transaction history as a CSV file, Actual can add its trades, dividends and cash to the account. Lines that are already in Actual are skipped, so you can import overlapping files.

1. Download the activity or transaction history file from your broker. It needs a column with the date and one saying what each line is, such as "Buy" or "Dividend".
2. Open the investment account, click **Import** above the Holdings table and choose **Activity file…**, then choose the file. On a phone, tap **Import** next to **Add trade**.
3. If the file has lines before its column headers, enter how many under **Skip start lines**, and lines after the activity under **Skip end lines**.
4. Under **Columns**, check which column holds each value, and check the **Date format**. Actual guesses both from the file.
5. Under **Actions**, check what each word in the action column means. Brokers word these differently, so Actual guesses from common words and asks about the rest. A **Transfer in** or **Transfer out** is a move of shares when the line has a symbol and shares, and a move of cash otherwise. Choose **Leave out** for lines you don't want, such as a row of dashes under the headers.
6. Check the list, tick the lines you want and click **Import**.

Each line of the list says how it compares with the account:

- **New**: not in Actual yet, and ticked.
- **Already imported**: imported before, so it is skipped.
- **Matches**: a trade or transaction you entered yourself is the same, within a week of the date. It is linked to the line rather than added again.
- **Probably in Actual**: something close is in Actual, such as a trade with a slightly different amount after your broker corrected a fee. It isn't ticked. Tick it only if it really is a different trade.
- **Probably counted by an adjustment**: a buy or sell dated on or before shares were adjusted, as a holdings import does. The adjustment already set the shares, so adding the trade would count them twice. It isn't ticked.
- **Its cash is probably in Actual**: the trade's cash is already in the account as an ordinary transaction, as when the broker's transactions were imported as cash. It isn't ticked. If you tick it, delete that transaction, or the cash counts twice.
- **Sells more than the account holds**: the account doesn't hold the shares that day, so the sale can't be recorded. It isn't ticked. Add the shares first, such as by importing the file that bought them.
- **Already held**: shares moved in that the account already holds. This is what happens when you move your shares to another broker but keep one account in Actual, so nothing changes. If the account holds fewer shares, the missing shares are added, and you enter their price that day and what they cost.
- **Shares moved out** and cash moved in or out that matches nothing in Actual aren't ticked, as they are often moves between brokers. Tick them if they are not.
- **Another currency**: left out. Import the same file into your account for that currency.

A trade's fee is taken from a fee column if the file has one. Otherwise it is the difference between the line's amount and its shares at its price.

Option prices are usually per share. If a file gives them per contract, Actual can tell from the line's amount and turns them into prices per share.

Options, such as `MU 270115C00840000`, are recorded as trades of their contracts. See [Options](#options).

To skip lines imported before, Actual uses the transaction ID if the file has a column for it. Otherwise it identifies each line by its date, action, symbol, shares and amount. A trade you delete comes back the next time you import the same line, as for other imports, unless you turn off reimporting deleted transactions for the account.

Actual remembers the settings for each account, including what each action means.

### Options

To buy an option, click **Add trade**, choose **Buy**, and enter the contract as the symbol. Write it as your broker does, such as `MU 270115C00840000`, or as the underlying, expiry date, strike and call or put, such as `MU 2027-01-15 840 call`. Enter the number of contracts, and the price per share as it is quoted. Each contract is for 100 shares, so 1 contract at 30 costs 3,000.

When importing holdings, check the cost of options: Actual expects it per share, as for the price. The list shows what the options cost in all, so a cost per contract, 100 times too much, stands out.

The holdings table shows each option as its contract, such as `MU 2027-01-15 840 call`, and how many contracts you hold.

When you sell, enter the contracts and price the same way. If an option is still held after its expiry date, Actual asks whether it expired. Click **Record as expired** if it expired worthless: this sells it for nothing on the expiry date, so what it cost counts as a loss. If you sold it instead, add the sale.

Prices of options come from Yahoo Finance, which needs no key. Yahoo keeps no prices of an option after it expires.

## Reading the Holdings Table

| Column          | What It Shows                                                        |
| --------------- | -------------------------------------------------------------------- |
| Shares          | How many shares you hold.                                            |
| Average cost    | What you paid per share on average, including fees.                  |
| Price           | The price used to value the holding.                                 |
| Price date      | The day of that price.                                               |
| Value           | Shares multiplied by price.                                          |
| Unrealized gain | The value less what the shares you still hold cost you.              |
| Realized gain   | What you have made or lost on the shares you sold, after their cost. |

Gains use the average cost. When you sell, the shares you sold count at the average cost at that time, and the average cost of the remaining shares stays the same.

Holdings you have sold completely stay at the bottom of the table so that you can still see their realized gain.

## Prices

The price used is the latest closing price Actual has. If you have traded the stock more recently than that, the price of your latest trade is used instead.

### Setting Up Price Updates

Fetching prices needs a [sync server](../config/index.md). Prices come from:

- [Tiingo](https://www.tiingo.com/account/api/token) for US stocks and funds, which needs a free key.
- Yahoo Finance for Toronto stocks and for options, which needs no key.

To add a Tiingo key:

1. Open an investment account and click **Set up price updates**.
2. Paste the key and click **Save**.

The key is stored on your server and applies to all the budgets on it, so it can only be set by an administrator of the server. Tiingo offers its free keys for personal use, so check its terms if others use your server.

Actual then fetches closing prices when you open a budget and every hour while it stays open. To fetch them right away, click **Update prices**.

:::note
Yahoo Finance doesn't offer its prices officially, so Toronto prices may stop updating at any time. If they do, enter prices yourself, and enter Toronto splits and dividends yourself too.
:::

### Entering Prices by Hand

You can always enter prices yourself, with or without a server. Click the holding, then click **Add price**. A price you enter is not replaced by a fetched one for the same day.

## Stock Splits

A split changes how many shares you hold but not what you paid for them in total. A split applies to every account holding the stock.

Actual shows a message when a split is reported for something you hold. The holding's value may be wrong until you apply or ignore the split, so check it against your broker, then click **Apply split** or **Ignore**.

If a split isn't reported, or prices aren't set up, enter it yourself:

1. Click the holding, then click **Add split**.
2. Choose the first day the shares traded at the new price.
3. Enter the new and old shares. A 4-for-1 split is 4 new shares for 1 old share, and a 1-for-10 reverse split is 1 new share for 10 old shares.
4. Click **Save**.

:::caution
Enter trades using the number of shares and the price you had at the time. Actual applies the split to your earlier shares itself.
:::

## How the Balance Works

The account's balance is its cash plus the value of its holdings. To make that work, Actual adds two kinds of transactions next to the ones that move cash:

- A **Shares in** or **Shares out** transaction on the day of each trade that moves shares, holding what those shares were worth at the trade's price, like `Shares in: 10 AAPL @ 100`. A buy takes cash out and brings shares of the same value in, so the balance only changes by the fee.
- A **Market value** transaction for each stock every month, holding what price changes did to that stock's value over the month. Its notes say which stock it is for and what you held at the end of the month, like `Market value 10 AAPL @ 120`, or `Market value AAPL, sold` in the month you sold the last of it. Options show as their contracts, like `Market value 1 MU 2027-01-15 840 call @ 30`, at the price per share.

Actual updates these transactions whenever a trade or price changes.

This means that:

- The sidebar, account groups and the net worth report all include your holdings.
- Reports of income and spending leave out trades and market value transactions.
- Past balances are accurate on the day of each trade and at the end of each month. Price changes within a past month only show at its end.

Shares, market value and trade transactions are written by Actual, so they can't be edited in the transaction list. Change the trade or price they come from instead.

A trade's transaction can be selected in the transaction list (on a phone, by pressing and holding it). Deleting it deletes the trade too, and both sides of a move. The confirmation says how many trades go. Market value transactions can't be deleted on their own, since they follow your holdings: they go once their trades are deleted. To clear an account, select all its transactions and delete them. A delete is refused if a sell you keep would be left with no shares to sell.

An investment account can only be closed once you have sold everything it holds or moved it to another account, so that only cash moves out. Force closing it instead deletes the account and all its transactions.
