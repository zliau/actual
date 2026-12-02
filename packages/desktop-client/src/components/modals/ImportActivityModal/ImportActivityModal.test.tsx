import { send } from '@actual-app/core/platform/client/connection';
import type { ActivityRow } from '@actual-app/core/types/models';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TestProviders } from '#mocks';

import { ImportActivityModal } from './ImportActivityModal';

vi.mock('@actual-app/core/platform/client/connection', () => ({
  send: vi.fn(),
}));

const mockSavePrefs = vi.fn();
vi.mock('#hooks/useSyncedPrefs', () => ({
  useSyncedPrefs: () => [{}, mockSavePrefs],
}));

const mockResponsive = { isNarrowWidth: false };
vi.mock('@actual-app/components/hooks/useResponsive', () => ({
  useResponsive: () => mockResponsive,
}));

vi.mock('#hooks/useDateFormat', () => ({
  useDateFormat: () => 'yyyy-MM-dd',
}));

const fileRows = [
  {
    Date: '2016-10-04',
    Action: 'BOUGHT',
    Symbol: 'AAPL',
    Quantity: '10',
    Price: '100',
    Amount: '-1,005.00',
  },
  {
    Date: '2016-10-05',
    Action: 'Journal',
    Symbol: 'MSFT',
    Quantity: '3',
    Price: '',
    Amount: '',
  },
];

function row(overrides: Partial<ActivityRow>): ActivityRow {
  return {
    index: 0,
    importedId: 'id-0',
    date: '2016-10-04',
    kind: 'buy',
    instrument: { type: 'security', symbol: 'AAPL', exchange: 'US' },
    quantity: 10,
    amount: -100500,
    status: 'new',
    match: null,
    change: {
      action: 'trade',
      importedId: 'id-0',
      date: '2016-10-04',
      symbol: 'AAPL',
      name: null,
      type: 'buy',
      quantity: 10,
      price: 100,
      fee: 500,
      amount: 0,
    },
    isSuggested: true,
    ...overrides,
  };
}

const sharesIn = row({
  index: 1,
  importedId: 'id-1',
  date: '2016-10-05',
  kind: 'shares-in',
  instrument: { type: 'security', symbol: 'MSFT', exchange: 'US' },
  quantity: 3,
  amount: 0,
  change: {
    action: 'trade',
    importedId: 'id-1',
    date: '2016-10-05',
    symbol: 'MSFT',
    name: null,
    type: 'adjust-in',
    quantity: 3,
    price: null,
    fee: 0,
    amount: null,
  },
});

function mockServer(rows: ActivityRow[]) {
  vi.mocked(send).mockImplementation((async (name: string) => {
    switch (name) {
      case 'transactions-parse-file':
        return { errors: [], transactions: fileRows };
      case 'investment-activity-preview':
        return { rows };
      case 'investment-activity-apply':
        return { trades: ['trade'], transactions: [] };
      default:
        return undefined;
    }
  }) as typeof send);
}

function renderModal() {
  render(
    <TestProviders>
      <ImportActivityModal
        account="account"
        currency="USD"
        filename="activity.csv"
      />
    </TestProviders>,
  );
}

describe('ImportActivityModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResponsive.isNarrowWidth = false;
  });

  it('reads the lines whose action it can tell, and asks about the rest', async () => {
    mockServer([row({})]);
    renderModal();

    await waitFor(() =>
      expect(send).toHaveBeenCalledWith('investment-activity-preview', {
        account: 'account',
        activities: [
          expect.objectContaining({
            date: '2016-10-04',
            kind: 'buy',
            symbol: 'AAPL',
            quantity: 10,
            price: 100,
            amount: -100500,
          }),
        ],
      }),
    );
    expect(
      await screen.findByText(/Choose what 1 action\(s\) mean/),
    ).toBeTruthy();

    // "Journal" can't be told, so choosing it brings its line in
    await userEvent.click(screen.getByLabelText('What "Journal" means'));
    await userEvent.click(
      await screen.findByText('Transfer in (shares or cash)'),
    );
    await waitFor(() =>
      expect(send).toHaveBeenLastCalledWith(
        'investment-activity-preview',
        expect.objectContaining({
          activities: [
            expect.objectContaining({ kind: 'buy' }),
            expect.objectContaining({ kind: 'shares-in', symbol: 'MSFT' }),
          ],
        }),
      ),
    );
  });

  it('asks for the price and cost of shares added, then imports', async () => {
    mockServer([row({}), sharesIn]);
    renderModal();

    const apply = await screen.findByRole('button', { name: 'Import (2)' });
    await userEvent.click(apply);
    expect(
      await screen.findByText(
        'Enter a price for Shares in MSFT on 2016-10-05.',
      ),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Price of Shares in MSFT'), {
      target: { value: '50' },
    });
    await userEvent.click(apply);
    expect(
      await screen.findByText(
        'Enter what each share of Shares in MSFT on 2016-10-05 cost.',
      ),
    ).toBeTruthy();

    fireEvent.change(
      screen.getByLabelText('Cost of each share of Shares in MSFT'),
      { target: { value: '45' } },
    );
    await userEvent.click(apply);
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith('investment-activity-apply', {
        account: 'account',
        changes: [
          row({}).change,
          expect.objectContaining({
            symbol: 'MSFT',
            type: 'adjust-in',
            price: 50,
            amount: 13500,
          }),
        ],
      }),
    );
    expect(mockSavePrefs).toHaveBeenCalledWith({
      'investment-activity-import-account':
        expect.stringContaining('"bought":"buy"'),
    });
  });

  it('leaves unticked lines out, and can tick them', async () => {
    mockServer([
      row({}),
      row({
        index: 1,
        importedId: 'id-1',
        status: 'possible',
        isSuggested: false,
        match: {
          transaction: 'tx',
          date: '2016-10-03',
          notes: 'Buy 10 AAPL @ 100',
          amount: -100500,
        },
      }),
    ]);
    renderModal();

    expect(
      await screen.findByText(
        'Probably in Actual as Buy 10 AAPL @ 100 on 2016-10-03. Tick to add anyway.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Import (1)' })).toBeTruthy();
    const [, second] = screen.getAllByRole('checkbox', {
      name: /Import Buy AAPL/,
    });
    await userEvent.click(second);
    expect(
      await screen.findByRole('button', { name: 'Import (2)' }),
    ).toBeTruthy();
  });

  it('stacks each line on a narrow screen', async () => {
    mockResponsive.isNarrowWidth = true;
    mockServer([row({}), sharesIn]);
    renderModal();

    expect(await screen.findByText('Buy AAPL')).toBeTruthy();
    expect(screen.getByText('Shares in MSFT')).toBeTruthy();
    // No table header on a narrow screen
    expect(screen.queryByText('In Actual')).toBeNull();
    expect(screen.getByLabelText('Price of Shares in MSFT')).toBeTruthy();
  });
});
