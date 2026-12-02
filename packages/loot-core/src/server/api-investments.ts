import type { InvestmentApiHandlers } from '#types/api-investment-handlers';
import type { Handlers } from '#types/handlers';

import { APIError } from './errors';

const SPLIT_SELLS_MORE_MESSAGE =
  'This split would leave later sells with more shares than are held';

type ApiHelpers = {
  withMutation: <Params extends Array<unknown>, Result>(
    handler: (...args: Params) => Promise<Result>,
  ) => (...args: Params) => Promise<Result>;
  checkFileOpen: () => void;
};

// The API handlers for investment accounts. `getHandlers` gives the handlers
// installed when one runs, as they are replaced once the server's are added.
export function getInvestmentApiHandlers(
  getHandlers: () => Handlers,
  { withMutation, checkFileOpen }: ApiHelpers,
): InvestmentApiHandlers {
  return {
    'api/securities-get': async function () {
      checkFileOpen();
      return getHandlers()['securities-get']();
    },

    'api/security-create': withMutation(async function (security) {
      checkFileOpen();
      return getHandlers()['security-create'](security);
    }),

    'api/security-prices-get': async function ({ security }) {
      checkFileOpen();
      return getHandlers()['security-prices-get']({ security });
    },

    'api/security-price-set': withMutation(async function (price) {
      checkFileOpen();
      return getHandlers()['security-price-set'](price);
    }),

    'api/security-price-delete': withMutation(async function ({ id }) {
      checkFileOpen();
      return getHandlers()['security-price-delete']({ id });
    }),

    'api/security-prices-update': withMutation(async function () {
      checkFileOpen();
      return getHandlers()['security-prices-update']();
    }),

    'api/security-splits-get': async function ({ security }) {
      checkFileOpen();
      return getHandlers()['security-splits-get']({ security });
    },

    'api/security-split-set': withMutation(async function (split) {
      checkFileOpen();
      const result = await getHandlers()['security-split-set'](split);
      if ('error' in result) {
        throw APIError(SPLIT_SELLS_MORE_MESSAGE);
      }
      return result.id;
    }),

    'api/security-split-dismiss': withMutation(async function ({ id }) {
      checkFileOpen();
      return getHandlers()['security-split-dismiss']({ id });
    }),

    'api/security-split-delete': withMutation(async function ({ id }) {
      checkFileOpen();
      const result = await getHandlers()['security-split-delete']({ id });
      if ('error' in result) {
        throw APIError(SPLIT_SELLS_MORE_MESSAGE);
      }
    }),

    'api/trades-get': async function (filter = {}) {
      checkFileOpen();
      return getHandlers()['trades-get'](filter);
    },

    'api/trade-create': withMutation(async function (trade) {
      checkFileOpen();
      return getHandlers()['trade-create'](trade);
    }),

    'api/trade-update': withMutation(async function ({ id, fields }) {
      checkFileOpen();
      return getHandlers()['trade-update']({ id, ...fields });
    }),

    'api/trade-delete': withMutation(async function ({ id }) {
      checkFileOpen();
      return getHandlers()['trade-delete']({ id });
    }),

    'api/holdings-get': async function ({ account }) {
      checkFileOpen();
      return getHandlers()['holdings-get']({ account });
    },

    'api/holdings-reconcile-preview': async function (arg) {
      checkFileOpen();
      return getHandlers()['holdings-reconcile-preview'](arg);
    },

    'api/holdings-reconcile-apply': withMutation(async function (arg) {
      checkFileOpen();
      return getHandlers()['holdings-reconcile-apply'](arg);
    }),

    'api/investment-activity-preview': async function (arg) {
      checkFileOpen();
      return getHandlers()['investment-activity-preview'](arg);
    },

    'api/investment-activity-apply': withMutation(async function (arg) {
      checkFileOpen();
      return getHandlers()['investment-activity-apply'](arg);
    }),
  };
}
