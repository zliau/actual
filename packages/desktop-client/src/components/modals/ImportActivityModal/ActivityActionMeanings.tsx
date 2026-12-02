import { Trans, useTranslation } from 'react-i18next';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Select } from '@actual-app/components/select';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { SectionLabel } from '#components/forms';
import { visuallyHiddenStyle } from '#investments';

import type { ActivityActionMeaning } from './activity-csv';
import { getMeaningLabels } from './describeActivityRow';

type ActivityActionMeaningsProps = {
  values: Array<{ key: string; text: string; count: number }>;
  meanings: Record<string, ActivityActionMeaning | null>;
  onChange: (key: string, meaning: ActivityActionMeaning) => void;
};

// What each value of the action column means, as brokers word them
// differently. Values that can't be told wait to be chosen.
export function ActivityActionMeanings({
  values,
  meanings,
  onChange,
}: ActivityActionMeaningsProps) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const labels = getMeaningLabels(t);
  const options: Array<[ActivityActionMeaning | '', string]> = [
    ['', t('Choose…')],
    ...(Object.entries(labels) as Array<[ActivityActionMeaning, string]>),
  ];

  if (values.length === 0) {
    return null;
  }
  return (
    <View style={{ gap: 5 }}>
      <SectionLabel title={t('ACTIONS')} />
      <View
        style={{
          display: 'grid',
          gridTemplateColumns: isNarrowWidth
            ? 'auto 1fr'
            : 'repeat(2, auto 1fr)',
          gap: '5px 10px',
          alignItems: 'center',
        }}
      >
        {values.map(({ key, text, count }, index) => (
          <View key={key} style={{ display: 'contents' }}>
            <Text>
              {t('"{{text}}" ({{count}})', {
                text: text || t('(empty)'),
                count,
              })}
            </Text>
            <View>
              <label
                htmlFor={`activity-import-action-${index}`}
                style={visuallyHiddenStyle}
              >
                {t('What "{{text}}" means', { text })}
              </label>
              <Select<ActivityActionMeaning | ''>
                id={`activity-import-action-${index}`}
                options={options}
                value={meanings[key] ?? ''}
                onChange={meaning => {
                  if (meaning) {
                    onChange(key, meaning);
                  }
                }}
                style={{
                  minWidth: 0,
                  ...(meanings[key] == null && {
                    borderColor: theme.errorBorder,
                  }),
                }}
              />
            </View>
          </View>
        ))}
      </View>
      <Text style={{ color: theme.pageTextLight, fontSize: 13 }}>
        <Trans>
          Lines whose action is left out or not chosen yet aren&apos;t imported.
          These are remembered for this account.
        </Trans>
      </Text>
    </View>
  );
}
