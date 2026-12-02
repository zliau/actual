import { send } from '@actual-app/core/platform/client/connection';
import type { Holding } from '@actual-app/core/types/models';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TestProviders } from '#mocks';

import { HoldingsExpiredOption } from './HoldingsExpiredOption';

vi.mock('@actual-app/core/platform/client/connection', () => ({
  send: vi.fn(),
}));

vi.mock('#hooks/useDateFormat', () => ({
  useDateFormat: () => 'yyyy-MM-dd',
}));

vi.mock('@actual-app/core/shared/months', async importOriginal => ({
  ...(await importOriginal<object>()),
  currentDay: () => '2026-12-09',
}));

function holding(symbol: string, quantity = 200): Holding {
  return {
    security: `US-${symbol}`,
    symbol,
    quantity,
  } as Holding;
}

function renderNotice(held: Holding) {
  return render(
    <TestProviders>
      <HoldingsExpiredOption account="account" holding={held} />
    </TestProviders>,
  );
}

describe('HoldingsExpiredOption', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(send).mockResolvedValue('id' as never);
  });

  it('records a contract held past its expiry as sold for nothing', async () => {
    const user = userEvent.setup();
    renderNotice(holding('SPY261120P00600000'));

    expect(
      screen.getByText(
        /SPY 2026-11-20 600 put expired on 2026-11-20, and the account still holds 2 contracts/,
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record as expired' }));

    await waitFor(() =>
      expect(send).toHaveBeenCalledWith('trade-create', {
        account: 'account',
        security: 'id',
        date: '2026-11-20',
        type: 'sell',
        quantity: 200,
        price: 0,
        fee: 0,
        withheld: 0,
        amount: 0,
      }),
    );
  });

  it('shows nothing before expiry, once sold, or for stocks', () => {
    for (const held of [
      holding('SPY261218P00600000'),
      holding('SPY261209P00600000'),
      holding('SPY261120P00600000', 0),
      holding('AAPL'),
    ]) {
      const { container, unmount } = renderNotice(held);
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });
});
