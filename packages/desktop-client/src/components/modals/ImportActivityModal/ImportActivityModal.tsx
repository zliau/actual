import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button, ButtonWithLoading } from '@actual-app/components/button';
import { FormError } from '@actual-app/components/form-error';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import type { AccountEntity } from '@actual-app/core/types/models';
import { useQuery } from '@tanstack/react-query';
import { format as formatDate, parseISO } from 'date-fns';

import {
  Modal,
  ModalButtons,
  ModalCloseButton,
  ModalHeader,
  ModalTitle,
} from '#components/common/Modal';
import { useDateFormat } from '#hooks/useDateFormat';
import { useSyncedPrefs } from '#hooks/useSyncedPrefs';
import { getColumns, useApplyInvestmentActivityMutation } from '#investments';
import type { HoldingsFileRow } from '#investments';

import {
  getActionMeanings,
  getActionValues,
  getActivities,
  guessActivityMappings,
  guessDateFormat,
  parseActivityImportSettings,
} from './activity-csv';
import type { ActivityImportSettings } from './activity-csv';
import { getActivityChanges, isActivitySelected } from './activity-edits';
import type { ActivityEdits } from './activity-edits';
import { ActivityActionMeanings } from './ActivityActionMeanings';
import { ActivityFileOptions } from './ActivityFileOptions';
import { ActivityTable } from './ActivityTable';
import { getActivitySubject, getKindLabel } from './describeActivityRow';

type ImportActivityModalProps = {
  account: AccountEntity['id'];
  currency: string;
  filename: string;
};

// Imports a broker's activity file into an investment account: trades, cash
// and moves of shares, skipping what's already in Actual
export function ImportActivityModal({
  account,
  currency,
  filename,
}: ImportActivityModalProps) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const showDate = (date: string) => formatDate(parseISO(date), dateFormat);
  const [prefs, savePrefs] = useSyncedPrefs();
  const prefKey = `investment-activity-import-${account}` as const;
  const [settings, setSettings] = useState<ActivityImportSettings>(() =>
    parseActivityImportSettings(prefs[prefKey]),
  );
  const [edits, setEdits] = useState<ActivityEdits>({});
  const [error, setError] = useState<string | null>(null);
  const applyActivity = useApplyInvestmentActivityMutation();

  const parseOptions = {
    hasHeaderRow: settings.hasHeaderRow,
    delimiter: settings.delimiter,
    encoding: settings.encoding,
    skipStartLines: settings.skipStartLines,
    skipEndLines: settings.skipEndLines,
  };
  const { data: parsed, isFetching: isParsing } = useQuery({
    queryKey: ['activity-import-file', filename, parseOptions],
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
  const mappings = settings.mappings ?? guessActivityMappings(columns);
  const fileDateFormat =
    settings.dateFormat ?? guessDateFormat(fileRows, mappings.date);
  const actionValues = getActionValues(fileRows, mappings.action);
  const meanings = getActionMeanings(actionValues, settings.actions);
  const unchosen = actionValues.filter(({ key }) => meanings[key] == null);

  const hasNeededColumns = mappings.date != null && mappings.action != null;
  const lines = hasNeededColumns
    ? getActivities(fileRows, mappings, meanings, fileDateFormat)
    : [];
  const inputError = !hasNeededColumns
    ? t(
        'Choose the columns with the date and the action. If the file has lines above its column names, skip them first.',
      )
    : null;

  const previewInput = {
    account,
    activities: lines.map(({ activity }) => activity),
  };
  const { data: preview, isFetching: isComparing } = useQuery({
    queryKey: ['investment-activity-preview', previewInput],
    queryFn: () => send('investment-activity-preview', previewInput),
    enabled: parsed != null && parseError == null && inputError == null,
    staleTime: 0,
    gcTime: 0,
  });
  const rows = preview?.rows ?? [];
  const result = getActivityChanges(rows, edits);
  // Ticked rows still missing a price or cost count too, so applying them
  // says what to fill in
  const changeCount = rows.filter(row =>
    isActivitySelected(row, edits[row.importedId]),
  ).length;

  const onApply = (close: () => void) => {
    if ('missing' in result) {
      const { row, field } = result.missing;
      const line = `${getKindLabel(row.kind, t)} ${getActivitySubject(row)}`;
      setError(
        field === 'price'
          ? t('Enter a price for {{line}} on {{date}}.', {
              line,
              date: showDate(row.date),
            })
          : t('Enter what each share of {{line}} on {{date}} cost.', {
              line,
              date: showDate(row.date),
            }),
      );
      return;
    }
    applyActivity.mutate(
      { account, changes: result.changes },
      {
        onSuccess: () => {
          savePrefs({
            [prefKey]: JSON.stringify({
              ...settings,
              mappings,
              dateFormat: fileDateFormat,
              actions: Object.fromEntries(
                Object.entries(meanings).filter(
                  (entry): entry is [string, NonNullable<(typeof entry)[1]>] =>
                    entry[1] != null,
                ),
              ),
            }),
          });
          close();
        },
      },
    );
  };

  const shownError = parseError ?? inputError ?? error;

  return (
    <Modal
      name="import-activity"
      containerProps={{
        style: isNarrowWidth
          ? { width: '100%' }
          : { width: 1000, maxWidth: '95vw' },
      }}
    >
      {({ state }) => (
        <>
          <ModalHeader
            title={<ModalTitle title={t('Import activity')} shrinkOnOverflow />}
            rightContent={<ModalCloseButton onPress={() => state.close()} />}
          />
          <View style={{ gap: 15 }}>
            <Text style={{ color: theme.pageTextLight }}>
              <Trans>
                Import trades, dividends and cash from your broker&apos;s
                activity file. Lines already in Actual are skipped or matched,
                and lines that might be are left unticked for you to check. Tick
                what to import, then apply.
              </Trans>
            </Text>

            <ActivityFileOptions
              settings={settings}
              columns={columns}
              mappings={mappings}
              dateFormat={fileDateFormat}
              firstRow={fileRows[0]}
              onChange={value => {
                setSettings(value);
                setError(null);
              }}
            />

            <ActivityActionMeanings
              values={actionValues}
              meanings={meanings}
              onChange={(key, meaning) => {
                setSettings({
                  ...settings,
                  actions: { ...settings.actions, [key]: meaning },
                });
                setError(null);
              }}
            />

            <ActivityTable
              rows={rows}
              edits={edits}
              fileRows={lines.map(({ row }) => row + 1)}
              currency={currency}
              showDate={showDate}
              onEdit={(key, edit) => {
                setEdits({ ...edits, [key]: edit });
                setError(null);
              }}
            />

            {unchosen.length > 0 && (
              <Text style={{ color: theme.warningText }}>
                <Trans count={unchosen.length}>
                  Choose what {{ count: unchosen.length }} action(s) mean to
                  import their lines.
                </Trans>
              </Text>
            )}
            {shownError && <FormError>{shownError}</FormError>}
          </View>

          <ModalButtons>
            <Button onPress={() => state.close()}>
              <Trans>Cancel</Trans>
            </Button>
            <ButtonWithLoading
              variant="primary"
              style={{ marginLeft: 10 }}
              isLoading={isParsing || isComparing || applyActivity.isPending}
              isDisabled={changeCount === 0 || shownError != null}
              onPress={() => onApply(() => state.close())}
            >
              <Trans>Import ({{ count: changeCount }})</Trans>
            </ButtonWithLoading>
          </ModalButtons>
        </>
      )}
    </Modal>
  );
}
