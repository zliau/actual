import { Dialog, DialogTrigger } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Menu } from '@actual-app/components/menu';
import { Popover } from '@actual-app/components/popover';
import type { CSSProperties } from '@actual-app/components/styles';
import type { AccountEntity } from '@actual-app/core/types/models';

import { useOpenInvestmentImport } from '#investments';

type InvestmentImportMenuProps = {
  account: AccountEntity['id'];
  currency: string;
  style?: CSSProperties;
};

// Imports a broker's file into an investment account: its holdings, to bring
// the account in line, or its activity, to add the trades and cash
export function InvestmentImportMenu({
  account,
  currency,
  style,
}: InvestmentImportMenuProps) {
  const { t } = useTranslation();
  const openImport = useOpenInvestmentImport();

  return (
    <DialogTrigger>
      <Button style={style}>
        <Trans>Import</Trans>
      </Button>
      <Popover>
        <Dialog>
          <Menu
            slot="close"
            onMenuSelect={kind => openImport({ account, currency, kind })}
            items={[
              { name: 'holdings', text: t('Holdings file…') },
              { name: 'activity', text: t('Activity file…') },
            ]}
          />
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
