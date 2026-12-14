import { ActionIcon, Group, Menu, Text, Tooltip } from '@mantine/core';
import { IconCheck, IconChevronDown } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { LANG_STORAGE_KEY, SUPPORTED_LANGS, type UiLanguage } from '../i18n';
import { LangFlag } from './flags/LangFlag';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const resolved = (i18n.resolvedLanguage ?? i18n.language).split('-')[0]?.toLowerCase() ?? 'en';
  const currentLang: UiLanguage = resolved === 'nl' ? 'nl' : 'en';

  const applyLanguage = (lang: UiLanguage) => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
    void i18n.changeLanguage(lang);
  };

  return (
    <Menu position="bottom-end" transitionProps={{ duration: 0 }} withinPortal width={180}>
      <Menu.Target>
        <Tooltip
          label={t('language.ariaLabel')}
          position="bottom"
          transitionProps={{ duration: 0 }}
        >
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            radius="sm"
            aria-label={t('language.ariaLabel')}
            aria-haspopup="menu"
            styles={{
              root: {
                width: 'auto',
                paddingInline: 10,
              },
            }}
          >
            <Group gap={6} wrap="nowrap" align="center">
              <LangFlag code={currentLang} height={14} />
              <IconChevronDown size={12} stroke={1.6} color="var(--mantine-color-dimmed)" />
            </Group>
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        {SUPPORTED_LANGS.map((code) => (
          <Menu.Item
            key={code}
            onClick={() => applyLanguage(code)}
            rightSection={
              currentLang === code ? <IconCheck aria-hidden size={15} stroke={1.8} /> : null
            }
          >
            <Group gap="sm" wrap="nowrap" align="center">
              <LangFlag code={code} height={14} />
              <Text size="sm" lh={1.3} style={{ flex: 1 }}>
                {t(`language.${code}`)}
              </Text>
            </Group>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
