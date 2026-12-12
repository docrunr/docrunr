import { Alert, Box, Button, Group, PasswordInput, Stack, Text, Title } from '@mantine/core';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '../components/brand/BrandMark';
import { ColorSchemeSwitcher } from '../components/ColorSchemeSwitcher';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import styles from './LoginScreen.module.css';
import { useWorkerAuth } from './useWorkerAuth';

export function LoginScreen() {
  const { t } = useTranslation();
  const { login } = useWorkerAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    void (async () => {
      try {
        await login(password);
      } catch (e) {
        const code = e instanceof Error ? e.message : '';
        if (code === 'invalid_password') {
          setError(t('auth.invalidPassword'));
        } else {
          setError(t('auth.loginFailed'));
        }
      } finally {
        setBusy(false);
      }
    })();
  };

  return (
    <Box className={styles.wrapper}>
      <Group className={styles.controls} gap="xs">
        <LanguageSwitcher />
        <ColorSchemeSwitcher />
      </Group>

      <Box className={styles.card} component="main">
        <Box className={styles.header}>
          <BrandMark name="DocRunr" iconSize={24} />
          <div>
            <Title fz="1.375rem" fw={700} lh={1.25} order={1}>
              {t('auth.title')}
            </Title>
            <Text size="sm" c="dimmed" mt={6}>
              {t('auth.subtitle')}
            </Text>
          </div>
        </Box>

        <form onSubmit={onSubmit}>
          <Stack gap="md">
            {error ? (
              <Alert color="red" variant="light">
                {error}
              </Alert>
            ) : null}
            <PasswordInput
              label={t('auth.passwordLabel')}
              placeholder={t('auth.passwordPlaceholder')}
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              autoComplete="current-password"
              disabled={busy}
              autoFocus
            />
            <Button type="submit" loading={busy} fullWidth>
              {t('auth.signIn')}
            </Button>
          </Stack>
        </form>
      </Box>
    </Box>
  );
}
