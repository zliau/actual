import { send } from '@actual-app/core/platform/client/connection';
import type { TradeEntity } from '@actual-app/core/types/models';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TestProviders } from '#mocks';

import { EditTradeModal } from './EditTradeModal';

vi.mock('@actual-app/core/platform/client/connection', () => ({
  send: vi.fn(),
}));

vi.mock('#hooks/useDateFormat', () => ({
  useDateFormat: () => 'yyyy-MM-dd',
}));

function mockServer() {
  vi.mocked(send).mockImplementation((async (name: string) => {
    switch (name) {
      case 'trades-get':
      case 'security-splits-get':
        return [];
      case 'security-close-get':
        return { error: 'no-server' };
      case 'security-create':
        return 'US-SPY261120P00600000';
      case 'trade-create':
        return 'trade';
      default:
        return undefined;
    }
  }) as typeof send);
}

describe('EditTradeModal with options', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockServer();
  });

  it('takes a contract as people write it, in contracts, and saves its shares', async () => {
    const user = userEvent.setup();
    render(
      <TestProviders>
        <EditTradeModal account="account" currency="USD" />
      </TestProviders>,
    );

    await user.type(
      screen.getByRole('textbox', { name: 'Symbol' }),
      'spy 2026-11-20 600 put',
    );
    expect(
      screen.getByText(/Each contract is for 100 shares/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Shares' })).toBeNull();
    await user.type(screen.getByRole('textbox', { name: 'Contracts' }), '2');
    await user.type(screen.getByRole('textbox', { name: 'Price' }), '3.5');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(send).toHaveBeenCalledWith(
        'trade-create',
        expect.objectContaining({
          security: 'US-SPY261120P00600000',
          type: 'buy',
          quantity: 200,
          price: 3.5,
        }),
      ),
    );
    expect(send).toHaveBeenCalledWith(
      'security-create',
      expect.objectContaining({ symbol: 'SPY261120P00600000', exchange: 'US' }),
    );
  });

  it('shows a stored option trade in contracts', () => {
    const trade: TradeEntity = {
      id: 'trade',
      account: 'account',
      security: 'US-SPY261120P00600000',
      transaction_id: 'tx',
      transfer_id: null,
      transfer_account: null,
      date: '2026-11-01',
      type: 'buy',
      quantity: 200,
      price: 3.5,
      fee: 0,
      withheld: 0,
      amount: 0,
    };
    render(
      <TestProviders>
        <EditTradeModal
          account="account"
          currency="USD"
          trade={trade}
          symbol="SPY261120P00600000"
        />
      </TestProviders>,
    );
    expect(screen.getByRole('textbox', { name: 'Contracts' })).toHaveValue('2');
  });
});
