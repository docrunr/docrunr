import { ActionIcon, Divider, Group, Modal, Stack, Text } from '@mantine/core';
import { IconBrandGithub, IconBrandX } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { APP_VERSION } from '../../../app/version';
import { BrandMark } from '../../../components/brand/BrandMark';

const SOCIAL_ICON_PROPS = { size: 20, stroke: 1.6 } as const;

type AboutModalProps = {
  opened: boolean;
  onClose: () => void;
};

export function AboutModal({ opened, onClose }: AboutModalProps) {
  const { t } = useTranslation();

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t('nav.about')}
      size="md"
      transitionProps={{ duration: 0 }}
    >
      <Stack align="center" justify="center" gap="md" py="sm" px="md">
        <BrandMark name="DocRunr" iconSize={28} />
        <Text c="dimmed" ta="center" size="sm" maw={320} lh={1.6}>
          {t('about.description')}
        </Text>
        <Text
          c="dimmed"
          size="xs"
          style={{ fontFamily: 'var(--mantine-font-family-monospace)' }}
        >
          {t('about.version', { version: APP_VERSION })}
        </Text>
        <Divider w="100%" />
        <Group gap="xs" justify="center">
          <ActionIcon
            component="a"
            href="https://github.com/docrunr/docrunr"
            target="_blank"
            rel="noopener noreferrer"
            variant="subtle"
            color="gray"
            size="lg"
            radius="sm"
            aria-label={t('about.githubLink')}
          >
            <IconBrandGithub {...SOCIAL_ICON_PROPS} />
          </ActionIcon>
          <ActionIcon
            component="a"
            href="https://x.com/docrunr"
            target="_blank"
            rel="noopener noreferrer"
            variant="subtle"
            color="gray"
            size="lg"
            radius="sm"
            aria-label={t('about.xLink')}
          >
            <IconBrandX {...SOCIAL_ICON_PROPS} />
          </ActionIcon>
        </Group>
      </Stack>
    </Modal>
  );
}
