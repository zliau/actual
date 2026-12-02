import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button, ButtonWithLoading } from '@actual-app/components/button';
import { FormError } from '@actual-app/components/form-error';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import {
  currentDay,
  isValidYearMonthDay,
} from '@actual-app/core/shared/months';
import {
  amountToInteger,
  integerToCurrency,
} from '@actual-app/core/shared/util';
import type { AccountEntity } from '@actual-app/core/types/models';
import { useQuery } from '@tanstack/react-query';

import {
  Modal,
  ModalButtons,
  ModalCloseButton,
  ModalHeader,
  ModalTitle,
} from '#components/common/Modal';
import { parseExchangeRate } from '#exchange-rates';
import { useSyncedPrefs } from '#hooks/useSyncedPrefs';
import {
  getColumns,
  guessMappings,
  parseHoldingsImportSettings,
  readHoldingsFile,
  useApplyHoldingsReconcileMutation,
} from '#investments';
import type { HoldingsFileRow, HoldingsImportSettings } from '#investments';

import { HoldingsFileOptions } from './HoldingsFileOptions';
import { HoldingsImportCash } from './HoldingsImportCash';
import { getChanges, getRowKey, isRowSelected } from './reconcile-edits';
import type { RowEdits } from './reconcile-edits';
import { ReconcileTable } from './ReconcileTable';

type ImportHoldingsModalProps = {
  account: AccountEntity['id'];
  currency: string;
  filename: string;
};

// Compares a broker's holdings file with an investment account, and records
// the trades and cash that bring the account in line
export function ImportHoldingsModal({
  account,
  currency,
  filename,
}: ImportHoldingsModalProps) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const [prefs, savePrefs] = useSyncedPrefs();
  const prefKey = `holdings-import-${account}` as const;
  const [settings, setSettings] = useState<HoldingsImportSettings>(() =>
    parseHoldingsImportSettings(prefs[prefKey]),
  );
  // Until changed, the date and cash come from the file
  const [typedDate, setTypedDate] = useState<string | null>(null);
  const [typedCash, setTypedCash] = useState<{
    text: string;
    amount: number | null;
  } | null>(null);
  const [isCashSelected, setIsCashSelected] = useState(true);
  const [edits, setEdits] = useState<RowEdits>({});
  const [error, setError] = useState<string | null>(null);
  const applyReconcile = useApplyHoldingsReconcileMutation();

  const parseOptions = {
    hasHeaderRow: settings.hasHeaderRow,
    delimiter: settings.delimiter,
    encoding: settings.encoding,
    skipStartLines: settings.skipStartLines,
    skipEndLines: settings.skipEndLines,
  };
  const { data: parsed, isFetching: isParsing } = useQuery({
    queryKey: ['holdings-import-file', filename, parseOptions],
    queryFn: () =>
      send('transactions-parse-file', {
        filepath: filename,
        options: parseOptions,
      }),
    staleTime: Infinity,
    gcTime: 0,
  });
  const fileRows = (parsed?.transactions ?? []) as HoldingsFileRow[];
  const parseError = parsed?.errors[0]?.message ?? null;
  const columns = getColumns(fileRows);
  const mappings = settings.mappings ?? guessMappings(columns);

  const isCostRateEmpty = settings.costRate.trim() === '';
  const costRate = isCostRateEmpty
    ? null
    : parseExchangeRate(settings.costRate);
  const hasNeededColumns = mappings.symbol != null && mappings.quantity != null;
  const file = hasNeededColumns
    ? readHoldingsFile(fileRows, mappings, { currency, costRate })
    : null;
  const positions = file?.positions ?? [];
  const date = typedDate ?? file?.asOfDate ?? currentDay();
  const fileCash = file?.cash != null ? amountToInteger(file.cash) : null;
  const importedCash = typedCash ? typedCash.amount : fileCash;
  const cashText = typedCash
    ? typedCash.text
    : fileCash != null
      ? integerToCurrency(fileCash)
      : '';
  const inputError = !hasNeededColumns
    ? t(
        'Choose the columns with the symbol and the shares. If the file has lines above its column names, skip them first.',
      )
    : !isCostRateEmpty && costRate == null
      ? t('Enter the exchange rate for costs as a number, like 0.72.')
      : !isValidYearMonthDay(date)
        ? t('Enter a valid date.')
        : null;

  const previewInput = {
    account,
    date,
    positions: positions.map(({ row: _row, ...position }) => position),
    cash: importedCash,
  };
  const { data: preview, isFetching: isComparing } = useQuery({
    queryKey: ['holdings-reconcile-preview', previewInput],
    queryFn: () => send('holdings-reconcile-preview', previewInput),
    enabled: parsed != null && parseError == null && inputError == null,
    staleTime: 0,
    gcTime: 0,
  });
  const rows = preview?.rows ?? [];
  const cashDifference =
    preview && importedCash != null ? importedCash - preview.cash.held : 0;
  const cashAdjustment = isCashSelected ? cashDifference : 0;

  const result = getChanges(rows, edits);
  // Ticked rows still missing a price or cost count too, so applying them
  // says what to fill in
  const changeCount =
    rows.filter(row => isRowSelected(row, edits[getRowKey(row)])).length +
    (cashAdjustment !== 0 ? 1 : 0);

  const onApply = (close: () => void) => {
    if ('missing' in result) {
      const { symbol, field } = result.missing;
      setError(
        field === 'price'
          ? t('Enter a price for {{symbol}}.', { symbol })
          : t('Enter what each {{symbol}} share cost.', { symbol }),
      );
      return;
    }
    applyReconcile.mutate(
      { account, date, changes: result.changes, cashAdjustment },
      {
        onSuccess: () => {
          savePrefs({ [prefKey]: JSON.stringify({ ...settings, mappings }) });
          close();
        },
      },
    );
  };

  const shownError = parseError ?? inputError ?? error;

  return (
    <Modal
      name="import-holdings"
      containerProps={{
        style: isNarrowWidth
          ? { width: '100%' }
          : { width: 960, maxWidth: '95vw' },
      }}
    >
      {({ state }) => (
        <>
          <ModalHeader
            title={<ModalTitle title={t('Import holdings')} shrinkOnOverflow />}
            rightContent={<ModalCloseButton onPress={() => state.close()} />}
          />
          <View style={{ gap: 15 }}>
            <Text style={{ color: theme.pageTextLight }}>
              <Trans>
                Compare a holdings file from your broker with this account.
                Shares the account is missing are added at the file&apos;s
                average cost, and extra shares are removed at the account&apos;s
                own cost. Shares that match keep the cost Actual has. Tick what
                to change, then apply.
              </Trans>
            </Text>

            <HoldingsFileOptions
              settings={settings}
              columns={columns}
              mappings={mappings}
              costCurrencies={file?.costCurrencies ?? []}
              firstRow={fileRows[0]}
              currency={currency}
              onChange={value => {
                setSettings(value);
                setError(null);
              }}
            />

            <ReconcileTable
              rows={rows}
              edits={edits}
              fileRows={positions.map(({ row }) => row + 1)}
              currency={currency}
              onEdit={(key, edit) => {
                setEdits({ ...edits, [key]: edit });
                setError(null);
              }}
            />

            <HoldingsImportCash
              date={date}
              cashText={cashText}
              heldCash={preview?.cash.held ?? null}
              difference={cashDifference}
              isSelected={isCashSelected}
              currency={currency}
              onChangeDate={value => {
                // The date picker also reports the date it was given
                if (value !== date) {
                  setTypedDate(value);
                  setEdits({});
                }
              }}
              onChangeCash={(text, amount) => setTypedCash({ text, amount })}
              onSelect={setIsCashSelected}
            />

            {shownError && <FormError>{shownError}</FormError>}
          </View>

          <ModalButtons>
            <Button onPress={() => state.close()}>
              <Trans>Cancel</Trans>
            </Button>
            <ButtonWithLoading
              variant="primary"
              style={{ marginLeft: 10 }}
              isLoading={isParsing || isComparing || applyReconcile.isPending}
              isDisabled={changeCount === 0 || shownError != null}
              onPress={() => onApply(() => state.close())}
            >
              <Trans>Apply changes ({{ count: changeCount }})</Trans>
            </ButtonWithLoading>
          </ModalButtons>
        </>
      )}
    </Modal>
  );
}
