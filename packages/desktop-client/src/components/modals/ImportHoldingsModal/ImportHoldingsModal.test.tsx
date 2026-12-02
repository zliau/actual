import { send } from '@actual-app/core/platform/client/connection';
import type { ReconcileRow } from '@actual-app/core/types/models';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TestProviders } from '#mocks';

import { ImportHoldingsModal } from './ImportHoldingsModal';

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
    Symbol: 'AAPL:US',
    Quantity: '10',
    'Average cost': '90',
    'Settlement Currency': 'USD',
  },
  {
    Symbol: 'XEQT:CA',
    Quantity: '80',
    'Average cost': '44.78',
    'Settlement Currency': 'CAD',
  },
];

function addRow(overrides: Partial<ReconcileRow> = {}): ReconcileRow {
  return {
    positions: [0],
    symbol: 'AAPL',
    name: null,
    status: 'new',
    held: 0,
    heldAverageCost: 0,
    imported: 10,
    importedAverageCost: 90,
    price: 120,
    change: {
      symbol: 'AAPL',
      name: null,
      type: 'adjust-in',
      quantity: 10,
      price: 120,
      amount: 90000,
    },
    isSuggested: true,
    ...overrides,
  };
}

function mockServer(
  rows: ReconcileRow[],
  transactions: Array<Record<string, string>> = fileRows,
) {
  vi.mocked(send).mockImplementation((async (name: string) => {
    switch (name) {
      case 'transactions-parse-file':
        return { errors: [], transactions };
      case 'holdings-reconcile-preview':
        return { date: '2016-11-01', rows, cash: { held: 0, imported: null } };
      case 'holdings-reconcile-apply':
        return { trades: ['trade'] };
      default:
        return undefined;
    }
  }) as typeof send);
}

function renderModal() {
  render(
    <TestProviders>
      <ImportHoldingsModal
        account="account"
        currency="USD"
        filename="holdings.csv"
      />
    </TestProviders>,
  );
}

describe('ImportHoldingsModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResponsive.isNarrowWidth = false;
  });

  it('compares the positions in the file using the guessed columns', async () => {
    mockServer([addRow()]);
    renderModal();

    await waitFor(() =>
      expect(send).toHaveBeenCalledWith(
        'holdings-reconcile-preview',
        expect.objectContaining({
          account: 'account',
          positions: [
            {
              symbol: 'AAPL:US',
              quantity: 10,
              averageCost: 90,
              price: null,
              currency: 'USD',
              name: null,
            },
            {
              symbol: 'XEQT:CA',
              quantity: 80,
              averageCost: 44.78,
              price: null,
              currency: 'CAD',
              name: null,
            },
          ],
          cash: null,
        }),
      ),
    );
    expect(await screen.findByText('Add 10 (adjustment)')).toBeTruthy();
  });

  it("takes the cash and date from the file until they're changed", async () => {
    mockServer(
      [addRow()],
      [
        {
          Symbol: 'USD',
          Quantity: '20',
          'Average cost': '',
          'Settlement Currency': 'USD',
        },
        ...fileRows,
        {
          Symbol: 'As of 2026-03-04 14:43',
          Quantity: '',
          'Average cost': '',
          'Settlement Currency': '',
        },
      ],
    );
    renderModal();

    await waitFor(() =>
      expect(send).toHaveBeenCalledWith(
        'holdings-reconcile-preview',
        expect.objectContaining({ date: '2026-03-04', cash: 2000 }),
      ),
    );
    const cash = screen.getByLabelText<HTMLInputElement>('Cash in the file');
    expect(cash.value).toBe('20.00');

    fireEvent.change(cash, { target: { value: '25' } });
    await waitFor(() =>
      expect(send).toHaveBeenLastCalledWith(
        'holdings-reconcile-preview',
        expect.objectContaining({ cash: 2500 }),
      ),
    );
  });

  it('applies the ticked changes and saves the settings', async () => {
    mockServer([addRow()]);
    renderModal();

    const apply = await screen.findByRole('button', {
      name: 'Apply changes (1)',
    });
    await waitFor(() => expect(apply.hasAttribute('disabled')).toBe(false));
    await userEvent.click(apply);

    await waitFor(() =>
      expect(send).toHaveBeenCalledWith('holdings-reconcile-apply', {
        account: 'account',
        date: expect.any(String),
        changes: [
          {
            symbol: 'AAPL',
            name: null,
            type: 'adjust-in',
            quantity: 10,
            price: 120,
            amount: 90000,
          },
        ],
        cashAdjustment: 0,
      }),
    );
    expect(mockSavePrefs).toHaveBeenCalledWith({
      'holdings-import-account': expect.stringContaining('"Average cost"'),
    });
  });

  it('asks for a price that is missing, and re-reads the file on new options', async () => {
    mockServer([
      addRow({
        change: {
          symbol: 'AAPL',
          name: null,
          type: 'adjust-in',
          quantity: 10,
          price: null,
          amount: 90000,
        },
      }),
    ]);
    renderModal();

    const apply = await screen.findByRole('button', {
      name: 'Apply changes (1)',
    });
    await waitFor(() => expect(apply.hasAttribute('disabled')).toBe(false));
    await userEvent.click(apply);
    expect(await screen.findByText('Enter a price for AAPL.')).toBeTruthy();
    expect(send).not.toHaveBeenCalledWith(
      'holdings-reconcile-apply',
      expect.anything(),
    );

    fireEvent.change(screen.getByLabelText('Skip start lines'), {
      target: { value: '12' },
    });
    await waitFor(() =>
      expect(send).toHaveBeenLastCalledWith(
        'transactions-parse-file',
        expect.objectContaining({
          filepath: 'holdings.csv',
          options: expect.objectContaining({ skipStartLines: 12 }),
        }),
      ),
    );
  });

  it('stacks each security on a narrow screen, with the same changes', async () => {
    mockResponsive.isNarrowWidth = true;
    mockServer([
      addRow(),
      addRow({
        positions: [1],
        symbol: 'MSFT',
        status: 'fewer',
        held: 5,
        imported: 2,
        change: {
          symbol: 'MSFT',
          name: null,
          type: 'adjust-out',
          quantity: 3,
          price: 300,
        },
      }),
    ]);
    renderModal();

    expect(await screen.findByText('0 in Actual, 10 in file')).toBeTruthy();
    expect(screen.getByText('5 in Actual, 2 in file')).toBeTruthy();
    // No table header on a narrow screen
    expect(screen.queryByText('In Actual')).toBeNull();

    // The extra MSFT shares are sold instead of removed
    await userEvent.click(screen.getByLabelText('How MSFT shares leave'));
    await userEvent.click(await screen.findByText('Sell 3'));
    fireEvent.change(screen.getByLabelText('Price of MSFT'), {
      target: { value: '310' },
    });
    const apply = await screen.findByRole('button', {
      name: 'Apply changes (2)',
    });
    await userEvent.click(apply);

    await waitFor(() =>
      expect(send).toHaveBeenCalledWith(
        'holdings-reconcile-apply',
        expect.objectContaining({
          changes: [
            expect.objectContaining({ symbol: 'AAPL', type: 'adjust-in' }),
            {
              symbol: 'MSFT',
              name: null,
              type: 'sell',
              quantity: 3,
              price: 310,
            },
          ],
        }),
      ),
    );
  });
});
