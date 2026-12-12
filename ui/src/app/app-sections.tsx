import {
  ActionIcon,
  Alert,
  Box,
  Button,
  Group,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconList,
  IconLoader2,
  IconLogout,
  IconMenu2,
  IconUpload,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ColorSchemeSwitcher } from '../components/ColorSchemeSwitcher';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useWorkerMode } from '../contexts/useWorkerMode';
import { ProcessingOverview } from '../features/overview/components/ProcessingOverview';
import { QueueJobsTable } from '../features/queue/components/QueueJobsTable';
import { QueueThroughputChart } from '../features/queue/components/QueueThroughputChart';
import { RabbitmqStatus } from '../features/queue/components/RabbitmqStatus';
import { UploadModal } from '../features/uploads/components/UploadModal';
import type { AnyJobsResponse } from '../services/workerApi.types';
import { SidebarToggleIcon } from './sidebar-toggle-icon';
import { useWorkerAuth } from './useWorkerAuth';

type AppMainToolbarProps = {
  sidebarOpened: boolean;
  onToggleSidebar: () => void;
  mobileOpened: boolean;
  onToggleMobile: () => void;
};

export function AppMainToolbar({
  sidebarOpened,
  onToggleSidebar,
  mobileOpened,
  onToggleMobile,
}: AppMainToolbarProps) {
  const { t } = useTranslation();
  const { canFetchProtected, authEnabled, authenticated, logout } = useWorkerAuth();
  const { mode, setMode, isToggleable, envMode } = useWorkerMode();
  const [uploadOpened, setUploadOpened] = useState(false);
  const sidebarLabel = sidebarOpened ? t('sidebar.hide') : t('sidebar.show');
  const uploadBlocked = !canFetchProtected;

  return (
    <Group justify="space-between" align="center" wrap="nowrap" className="appToolbar">
      <Group gap="xs" wrap="nowrap" align="center" style={{ minWidth: 0 }}>
        <ActionIcon
          hiddenFrom="sm"
          variant="subtle"
          color="gray"
          size="lg"
          radius="sm"
          aria-controls="docrunr-nav"
          aria-expanded={mobileOpened}
          aria-label={t('nav.toggleNavigation')}
          onClick={onToggleMobile}
        >
          <IconMenu2 size={18} stroke={1.8} />
        </ActionIcon>
        <Tooltip label={sidebarLabel} position="right" transitionProps={{ duration: 0 }}>
          <ActionIcon
            visibleFrom="sm"
            variant="subtle"
            color="gray"
            size="lg"
            radius="sm"
            aria-controls="docrunr-nav"
            aria-expanded={sidebarOpened}
            aria-label={sidebarLabel}
            onClick={onToggleSidebar}
          >
            <SidebarToggleIcon opened={sidebarOpened} />
          </ActionIcon>
        </Tooltip>
        {isToggleable ? (
          <SegmentedControl
            size="xs"
            data={[
              { value: 'txt', label: t('mode.txt') },
              { value: 'llm', label: t('mode.llm') },
            ]}
            value={mode}
            onChange={(v) => setMode(v as 'txt' | 'llm')}
          />
        ) : (
          <Tooltip
            label={t('mode.fixed', { mode: envMode?.toUpperCase() })}
            transitionProps={{ duration: 0 }}
          >
            <SegmentedControl
              size="xs"
              data={[
                { value: 'txt', label: t('mode.txt') },
                { value: 'llm', label: t('mode.llm') },
              ]}
              value={mode}
              disabled
            />
          </Tooltip>
        )}
      </Group>

      <Group gap={6} wrap="nowrap" align="center">
        <Tooltip
          label={uploadBlocked ? t('auth.uploadRequiresLogin') : t('upload.title')}
          position="bottom"
          disabled={!uploadBlocked}
          transitionProps={{ duration: 0 }}
        >
          <Button
            visibleFrom="xs"
            variant="filled"
            size="xs"
            radius="sm"
            leftSection={<IconUpload size={15} stroke={1.9} />}
            disabled={uploadBlocked}
            onClick={() => {
              if (!uploadBlocked) {
                setUploadOpened(true);
              }
            }}
          >
            {t('upload.firstStepUpload')}
          </Button>
        </Tooltip>
        <Tooltip
          label={uploadBlocked ? t('auth.uploadRequiresLogin') : t('upload.title')}
          position="bottom"
          transitionProps={{ duration: 0 }}
        >
          <ActionIcon
            hiddenFrom="xs"
            variant="filled"
            size="lg"
            radius="sm"
            aria-label={t('upload.title')}
            disabled={uploadBlocked}
            onClick={() => {
              if (!uploadBlocked) {
                setUploadOpened(true);
              }
            }}
          >
            <IconUpload size={18} stroke={1.8} />
          </ActionIcon>
        </Tooltip>
        <UploadModal opened={uploadOpened} onClose={() => setUploadOpened(false)} />

        {authEnabled && authenticated ? (
          <Tooltip label={t('auth.signOut')} position="bottom" transitionProps={{ duration: 0 }}>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              radius="sm"
              aria-label={t('auth.signOut')}
              onClick={() => void logout()}
            >
              <IconLogout size={18} stroke={1.8} />
            </ActionIcon>
          </Tooltip>
        ) : null}

        <LanguageSwitcher />
        <ColorSchemeSwitcher />
      </Group>
    </Group>
  );
}

type QueueViewProps = {
  jobs: AnyJobsResponse;
  queueLoading: boolean;
  queueError: string | null;
  queueRabbitmq: string | null;
  queueSearch: string;
  onQueueSearchChange: (value: string) => void;
  queueStatusFilter: '' | 'ok' | 'error' | 'processing';
  onQueueStatusFilterChange: (value: '' | 'ok' | 'error' | 'processing') => void;
};

function QueueView({
  jobs,
  queueLoading,
  queueError,
  queueRabbitmq,
  queueSearch,
  onQueueSearchChange,
  queueStatusFilter,
  onQueueStatusFilterChange,
}: QueueViewProps) {
  const { t } = useTranslation();
  const { mode } = useWorkerMode();
  return (
    <Stack gap="md" style={{ flex: 1, minHeight: 0 }}>
      <Box
        style={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <QueueJobsTable
          jobs={jobs.items}
          mode={mode}
          isLoading={queueLoading && jobs.items.length === 0}
          error={
            queueError ? (
              <Alert color="red" variant="light" title={t('queue.refreshFailed')}>
                {queueError}
              </Alert>
            ) : undefined
          }
          toolbarStart={
            <Group gap="sm" wrap="wrap" align="center" style={{ width: '100%', minWidth: 0 }}>
              <TextInput
                aria-label={t('queue.searchPlaceholder')}
                placeholder={t('queue.searchPlaceholder')}
                value={queueSearch}
                onChange={(event) => onQueueSearchChange(event.currentTarget.value)}
                size="xs"
                style={{ flex: '1 1 200px', minWidth: 0, maxWidth: 280 }}
              />
              <Group gap="xs" wrap="nowrap" align="center">
                <SegmentedControl
                  aria-label="Filter by status"
                  size="xs"
                  data={[
                    {
                      value: '',
                      label: (
                        <Tooltip
                          label={t('queue.filterAll')}
                          position="bottom"
                          transitionProps={{ duration: 0 }}
                        >
                          <IconList size={16} stroke={1.8} style={{ display: 'block' }} />
                        </Tooltip>
                      ),
                    },
                    {
                      value: 'processing',
                      label: (
                        <Tooltip
                          label={t('queue.filterProcessing')}
                          position="bottom"
                          transitionProps={{ duration: 0 }}
                        >
                          <IconLoader2 size={16} stroke={1.8} style={{ display: 'block' }} />
                        </Tooltip>
                      ),
                    },
                    {
                      value: 'error',
                      label: (
                        <Tooltip
                          label={t('queue.filterErrors')}
                          position="bottom"
                          transitionProps={{ duration: 0 }}
                        >
                          <IconAlertTriangle size={16} stroke={1.8} style={{ display: 'block' }} />
                        </Tooltip>
                      ),
                    },
                  ]}
                  value={queueStatusFilter}
                  onChange={(value) =>
                    onQueueStatusFilterChange(value as '' | 'ok' | 'error' | 'processing')
                  }
                />
                <Text
                  size="xs"
                  c="dimmed"
                  style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
                >
                  {queueLoading && jobs.items.length === 0
                    ? '…'
                    : t('queue.jobCount', { count: jobs.total })}
                </Text>
              </Group>
            </Group>
          }
          afterTable={
            <Box style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
              <RabbitmqStatus rabbitmq={queueRabbitmq} />
            </Box>
          }
        />
      </Box>
      <QueueThroughputChart jobs={jobs.items} mode={mode} />
    </Stack>
  );
}

export type AppSectionId = 'overview' | 'queue';

type AppSectionContentProps = {
  activeSection: AppSectionId;
  jobs: AnyJobsResponse;
  queueLoading: boolean;
  queueError: string | null;
  queueRabbitmq: string | null;
  queueSearch: string;
  onQueueSearchChange: (value: string) => void;
  queueStatusFilter: '' | 'ok' | 'error' | 'processing';
  onQueueStatusFilterChange: (value: '' | 'ok' | 'error' | 'processing') => void;
};

export function AppSectionContent({
  activeSection,
  jobs,
  queueLoading,
  queueError,
  queueRabbitmq,
  queueSearch,
  onQueueSearchChange,
  queueStatusFilter,
  onQueueStatusFilterChange,
}: AppSectionContentProps) {
  if (activeSection === 'queue') {
    return (
      <QueueView
        jobs={jobs}
        queueLoading={queueLoading}
        queueError={queueError}
        queueRabbitmq={queueRabbitmq}
        queueSearch={queueSearch}
        onQueueSearchChange={onQueueSearchChange}
        queueStatusFilter={queueStatusFilter}
        onQueueStatusFilterChange={onQueueStatusFilterChange}
      />
    );
  }
  return <ProcessingOverview />;
}
