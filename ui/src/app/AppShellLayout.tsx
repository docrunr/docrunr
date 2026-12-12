import { AppShell, Box, NavLink, Stack, Tooltip, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconFileDescription, IconInfoCircle, IconLayoutDashboard } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '../components/brand/BrandMark';
import { DocRunrLogo } from '../components/brand/DocRunrLogo';
import { AboutModal } from '../features/about/components/AboutModal';
import { AppMainToolbar, type AppSectionId } from './app-sections';
import './App.css';

type MainNavItem = {
  id: AppSectionId;
  label: string;
  icon: typeof IconLayoutDashboard | typeof IconFileDescription;
};

type SidebarNavItemProps = {
  icon: typeof IconLayoutDashboard | typeof IconFileDescription | typeof IconInfoCircle;
  label: string;
  active?: boolean;
  collapsed: boolean;
  onClick: () => void;
};

function SidebarNavItem({
  icon: Icon,
  label,
  active = false,
  collapsed,
  onClick,
}: SidebarNavItemProps) {
  return (
    <Tooltip label={label} position="right" disabled={!collapsed} transitionProps={{ duration: 0 }}>
      <NavLink
        component="button"
        type="button"
        label={collapsed ? undefined : label}
        leftSection={<Icon size={18} stroke={1.7} />}
        active={active}
        onClick={onClick}
        aria-label={collapsed ? label : undefined}
        aria-current={active ? 'page' : undefined}
        p={collapsed ? 'sm' : undefined}
        style={{ borderRadius: 'var(--mantine-radius-sm)' }}
        styles={
          collapsed
            ? {
                root: { justifyContent: 'center' },
                section: { marginInlineEnd: 0, marginInlineStart: 0 },
                body: { display: 'none' },
              }
            : undefined
        }
      />
    </Tooltip>
  );
}

type AppShellLayoutProps = {
  activeSection: AppSectionId;
  onNavigate: (section: AppSectionId) => void;
  sidebarOpened: boolean;
  onToggleSidebar: () => void;
  children: ReactNode;
};

export function AppShellLayout({
  activeSection,
  onNavigate,
  sidebarOpened,
  onToggleSidebar,
  children,
}: AppShellLayoutProps) {
  const { t } = useTranslation();
  const [aboutOpened, setAboutOpened] = useState(false);
  const [mobileOpened, { toggle: toggleMobile, close: closeMobile }] = useDisclosure(false);

  const mainNavItems = useMemo<MainNavItem[]>(
    () => [
      { id: 'overview', label: t('nav.overview'), icon: IconLayoutDashboard },
      { id: 'queue', label: t('nav.queue'), icon: IconFileDescription },
    ],
    [t]
  );

  const collapsed = !sidebarOpened && !mobileOpened;
  const sidebarWidth = sidebarOpened ? 236 : 72;

  const handleNavigate = (section: AppSectionId) => {
    onNavigate(section);
    closeMobile();
  };

  return (
    <AppShell
      navbar={{
        width: sidebarWidth,
        breakpoint: 'sm',
        collapsed: { mobile: !mobileOpened },
      }}
      padding="md"
    >
      <AppShell.Navbar
        id="docrunr-nav"
        px={collapsed ? 'xs' : 'md'}
        py="md"
        className="appNavbar"
        style={{ transition: 'width 200ms ease' }}
      >
        <AppShell.Section className="sidebarBrandSection">
          <Tooltip
            label="DocRunr"
            position="right"
            disabled={!collapsed}
            transitionProps={{ duration: 0 }}
          >
            <UnstyledButton
              type="button"
              className="sidebarBrandButton"
              aria-label={t('nav.overview')}
              onClick={() => handleNavigate('overview')}
              style={{
                justifyContent: collapsed ? 'center' : 'flex-start',
              }}
            >
              {collapsed ? (
                <Box style={{ color: 'var(--mantine-color-text)', display: 'flex' }}>
                  <DocRunrLogo style={{ width: 22, height: 22, display: 'block' }} />
                </Box>
              ) : (
                <BrandMark name="DocRunr" iconSize={22} />
              )}
            </UnstyledButton>
          </Tooltip>
        </AppShell.Section>

        <AppShell.Section grow>
          <Stack gap={4} className="sidebarNavStack">
            {mainNavItems.map((item) => (
              <SidebarNavItem
                key={item.id}
                icon={item.icon}
                label={item.label}
                active={item.id === activeSection}
                collapsed={collapsed}
                onClick={() => handleNavigate(item.id)}
              />
            ))}
          </Stack>
        </AppShell.Section>

        <AppShell.Section className="sidebarFooterSection">
          <Stack gap={4} className="sidebarFooterStack">
            <SidebarNavItem
              icon={IconInfoCircle}
              label={t('nav.about')}
              active={aboutOpened}
              collapsed={collapsed}
              onClick={() => {
                setAboutOpened(true);
                closeMobile();
              }}
            />
            <AboutModal opened={aboutOpened} onClose={() => setAboutOpened(false)} />
          </Stack>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        <Stack gap="lg" mih="calc(100vh - calc(var(--mantine-spacing-md) * 2))">
          <AppMainToolbar
            sidebarOpened={sidebarOpened}
            onToggleSidebar={onToggleSidebar}
            mobileOpened={mobileOpened}
            onToggleMobile={toggleMobile}
          />
          {children}
        </Stack>
      </AppShell.Main>
    </AppShell>
  );
}
