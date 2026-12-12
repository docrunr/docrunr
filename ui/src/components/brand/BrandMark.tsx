import { Box, Group, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { DocRunrLogo } from './DocRunrLogo';

interface BrandMarkProps {
  name?: string;
  iconSize?: number;
  trailing?: ReactNode;
}

export function BrandMark({ name = 'DocRunr', iconSize = 22, trailing }: BrandMarkProps) {
  return (
    <Group align="center" gap="xs" wrap="nowrap">
      <Box
        style={{
          color: 'var(--mantine-color-text)',
          display: 'flex',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        <DocRunrLogo style={{ width: iconSize, height: iconSize, display: 'block' }} />
      </Box>
      <Text
        component="span"
        fw={700}
        fz="lg"
        lh={1}
        style={{
          fontFamily: 'var(--dr-wordmark-font-family)',
          letterSpacing: '-0.032em',
          color: 'var(--mantine-color-text)',
        }}
      >
        {name}
      </Text>
      {trailing}
    </Group>
  );
}
