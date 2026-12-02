import { Trans, useTranslation } from 'react-i18next';

import { Select } from '@actual-app/components/select';
import { View } from '@actual-app/components/view';

import { SectionLabel } from '#components/forms';
import { LabeledCheckbox } from '#components/forms/LabeledCheckbox';
import type { CsvFileSettings } from '#investments';

import { HoldingsLineCountInput as LineCountInput } from './HoldingsLineCountInput';
import { HoldingsOptionRow as OptionRow } from './HoldingsOptionRow';

type CsvFileOptionsProps = {
  // Keeps the ids of the controls apart from other imports'
  idPrefix: string;
  settings: CsvFileSettings;
  onChange: (changes: Partial<CsvFileSettings>) => void;
};

// How to read a broker's CSV file, as for importing transactions
export function CsvFileOptions({
  idPrefix,
  settings,
  onChange,
}: CsvFileOptionsProps) {
  const { t } = useTranslation();

  return (
    <View style={{ gap: 5 }}>
      <SectionLabel title={t('FILE')} />
      <OptionRow label={t('Delimiter:')} htmlFor={`${idPrefix}-delimiter`}>
        <Select
          id={`${idPrefix}-delimiter`}
          options={[
            [',', ','],
            [';', ';'],
            ['|', '|'],
            ['\t', 'tab'],
            ['~', '~'],
          ]}
          value={settings.delimiter}
          onChange={delimiter => onChange({ delimiter })}
          style={{ width: 60 }}
        />
      </OptionRow>
      <OptionRow label={t('Encoding:')} htmlFor={`${idPrefix}-encoding`}>
        <Select
          id={`${idPrefix}-encoding`}
          options={[
            ['auto', t('Auto (detect)')],
            ['utf-8', t('UTF-8')],
            ['utf-16le', t('UTF-16 LE')],
            ['utf-16be', t('UTF-16 BE')],
            ['windows-1252', t('Windows-1252')],
            ['windows-1250', t('Windows-1250')],
            ['iso-8859-2', t('ISO-8859-2')],
          ]}
          value={settings.encoding}
          onChange={encoding => onChange({ encoding })}
          style={{ width: 130 }}
        />
      </OptionRow>
      <OptionRow
        label={t('Skip start lines:')}
        htmlFor={`${idPrefix}-skip-start`}
      >
        <LineCountInput
          id={`${idPrefix}-skip-start`}
          label={t('Skip start lines')}
          value={settings.skipStartLines}
          onChange={skipStartLines => onChange({ skipStartLines })}
        />
      </OptionRow>
      <OptionRow label={t('Skip end lines:')} htmlFor={`${idPrefix}-skip-end`}>
        <LineCountInput
          id={`${idPrefix}-skip-end`}
          label={t('Skip end lines')}
          value={settings.skipEndLines}
          onChange={skipEndLines => onChange({ skipEndLines })}
        />
      </OptionRow>
      <LabeledCheckbox
        id={`${idPrefix}-has-header`}
        checked={settings.hasHeaderRow}
        onChange={event => onChange({ hasHeaderRow: event.target.checked })}
      >
        <Trans>File has header row</Trans>
      </LabeledCheckbox>
    </View>
  );
}
