import {
  ActionIcon,
  type MantineColorScheme,
  Menu,
  Tooltip,
  useMantineColorScheme,
} from '@mantine/core';
import { IconCheck, IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

const SCHEMES: MantineColorScheme[] = ['auto', 'light', 'dark'];

const schemeLabelKey: Record<MantineColorScheme, string> = {
  auto: 'theme.auto',
  light: 'theme.light',
  dark: 'theme.dark',
};

function schemeIcon(scheme: MantineColorScheme, size: number) {
  const stroke = 1.7;
  if (scheme === 'auto') {
    return <IconDeviceDesktop aria-hidden size={size} stroke={stroke} />;
  }
  if (scheme === 'dark') {
    return <IconMoon aria-hidden size={size} stroke={stroke} />;
  }
  return <IconSun aria-hidden size={size} stroke={stroke} />;
}

export function ColorSchemeSwitcher() {
  const { t } = useTranslation();
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  return (
    <Menu position="bottom-end" transitionProps={{ duration: 0 }} withinPortal width={200}>
      <Menu.Target>
        <Tooltip label={t('theme.ariaLabel')} position="bottom" transitionProps={{ duration: 0 }}>
          <ActionIcon
            aria-label={t('theme.ariaLabel')}
            aria-haspopup="menu"
            color="gray"
            radius="sm"
            size="lg"
            variant="subtle"
          >
            {schemeIcon(colorScheme, 18)}
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        {SCHEMES.map((value) => (
          <Menu.Item
            key={value}
            leftSection={schemeIcon(value, 16)}
            rightSection={
              colorScheme === value ? <IconCheck aria-hidden size={15} stroke={1.8} /> : null
            }
            onClick={() => setColorScheme(value)}
          >
            {t(schemeLabelKey[value])}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
