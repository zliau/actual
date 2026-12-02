import { getScheduledAmount } from '@actual-app/core/shared/schedules';
import type { ScheduleEntity } from '@actual-app/core/types/models';

import { useAccounts } from '#hooks/useAccounts';
import { getForeignCurrency, useMainCurrency } from '#hooks/useMainCurrency';
import { useRatesToMainCurrency } from '#hooks/useRatesToMainCurrency';

// The amount of a scheduled transaction in the main currency, at the rate of
// its date. Preview IDs are in the format `preview/<schedule_id>/<date>`.
export function useScheduleAmountInMainCurrency() {
  const mainCurrency = useMainCurrency();
  const { data: accounts = [] } = useAccounts();
  const getRate = useRatesToMainCurrency();

  return (schedule: ScheduleEntity, previewId: string) => {
    const currency = getForeignCurrency(
      accounts.find(({ id }) => id === schedule._account),
      mainCurrency,
    );
    const date = previewId.slice(8).split('/')[1];
    return Math.round(
      getScheduledAmount(schedule._amount) * getRate(currency, date),
    );
  };
}
