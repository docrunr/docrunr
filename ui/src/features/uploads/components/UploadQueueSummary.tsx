import { Alert, Group, Progress, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';

type UploadQueueSummaryProps = {
  queueLength: number;
  isProcessing: boolean;
  batchTotal: number;
  currentIndex: number;
  successCount: number;
  failCount: number;
  requestError: string | null;
};

export function UploadQueueSummary({
  queueLength,
  isProcessing,
  batchTotal,
  currentIndex,
  successCount,
  failCount,
  requestError,
}: UploadQueueSummaryProps) {
  const { t } = useTranslation();

  const showLastBatch = !isProcessing && queueLength === 0 && (successCount > 0 || failCount > 0);
  const progressPct =
    isProcessing && batchTotal > 0
      ? Math.min(100, Math.round((currentIndex / batchTotal) * 100))
      : 0;

  return (
    <Stack gap="xs">
      {isProcessing && batchTotal > 0 ? (
        <Progress value={progressPct} size="sm" radius="xs" color="vermilion" />
      ) : null}

      <Group gap="md" wrap="wrap" align="flex-start" justify="space-between">
        <Group gap="xs" wrap="wrap">
          {isProcessing ? (
            <>
              <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {t('upload.processingProgress', { current: currentIndex, total: batchTotal })}
              </Text>
              <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {t('upload.countRemaining', { count: queueLength })}
              </Text>
              {failCount > 0 ? (
                <Text size="sm" c="red" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {t('upload.countFailed', { count: failCount })}
                </Text>
              ) : null}
            </>
          ) : null}

          {!isProcessing && queueLength > 0 ? (
            <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {t('upload.countSelected', { count: queueLength })}
            </Text>
          ) : null}

          {showLastBatch ? (
            <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {t('upload.lastBatchSummary', { success: successCount, failed: failCount })}
            </Text>
          ) : null}
        </Group>

        {requestError ? (
          <Alert color="red" variant="light" py={4} px="sm" style={{ flex: '1 1 200px' }}>
            <Text size="xs">{requestError}</Text>
          </Alert>
        ) : null}
      </Group>
    </Stack>
  );
}
