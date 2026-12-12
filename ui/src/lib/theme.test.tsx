import { DEFAULT_THEME, MantineProvider, mergeMantineTheme } from '@mantine/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BrandMark } from '../components/brand/BrandMark';
import { ATLAS_COLORS, cssVariablesResolver, theme, variantColorResolver } from './theme';

const resolvedTheme = mergeMantineTheme(DEFAULT_THEME, theme);

describe('Atlas Vermilion theme', () => {
  it('configures vermilion primary scale, Atlas typography, and 3px default radius', () => {
    expect(resolvedTheme.primaryColor).toBe('vermilion');
    expect(resolvedTheme.primaryShade).toEqual({ light: 6, dark: 5 });
    expect(resolvedTheme.colors.vermilion).toHaveLength(10);
    expect(resolvedTheme.colors.vermilion[6]).toBe(ATLAS_COLORS.light.primary);
    expect(resolvedTheme.colors.vermilion[5]).toBe(ATLAS_COLORS.dark.primary);
    expect(resolvedTheme.colors.vermilion[8]).toBe(ATLAS_COLORS.light.link);
    expect(resolvedTheme.colors.vermilion[4]).toBe(ATLAS_COLORS.dark.link);
    expect(resolvedTheme.defaultRadius).toBe('sm');
    expect(resolvedTheme.radius.sm).toBe('3px');
    expect(resolvedTheme.fontFamily).toContain('Inter');
    expect(resolvedTheme.fontFamilyMonospace).toContain('monospace');
  });

  it('maps all Atlas light and dark CSS variables', () => {
    const vars = cssVariablesResolver(resolvedTheme);

    expect(vars.variables['--dr-on-accent']).toBe('#1E1109');
    expect(vars.variables['--dr-wordmark-font-family']).toBe("'Exo 2', sans-serif");
    expect(vars.light['--mantine-color-body']).toBe('#F7F4ED');
    expect(vars.light['--mantine-color-text']).toBe('#1D1B18');
    expect(vars.light['--mantine-color-dimmed']).toBe('#6D675E');
    expect(vars.light['--mantine-color-anchor']).toBe('#AE310E');
    expect(vars.light['--mantine-color-vermilion-filled']).toBe('#FF582B');
    expect(vars.light['--mantine-color-vermilion-filled-hover']).toBe('#FF7045');
    expect(vars.light['--dr-bg-alt']).toBe('#F1EDE4');
    expect(vars.light['--dr-bg-elevated']).toBe('#FFFCF4');
    expect(vars.light['--dr-bg-soft']).toBe('#EFEAE0');
    expect(vars.light['--dr-border']).toBe('#C9C4B8');
    expect(vars.light['--dr-divider']).toBe('#DBD5C9');
    expect(vars.light['--dr-selected-bg']).toBe('#FF582B1C');

    expect(vars.dark['--mantine-color-body']).toBe('#181715');
    expect(vars.dark['--mantine-color-text']).toBe('#FAF7ED');
    expect(vars.dark['--mantine-color-dimmed']).toBe('#AAA396');
    expect(vars.dark['--mantine-color-anchor']).toBe('#FF8867');
    expect(vars.dark['--mantine-color-vermilion-filled']).toBe('#FF7045');
    expect(vars.dark['--mantine-color-vermilion-filled-hover']).toBe('#FF8867');
    expect(vars.dark['--dr-bg-alt']).toBe('#141311');
    expect(vars.dark['--dr-bg-elevated']).toBe('#24211E');
    expect(vars.dark['--dr-bg-soft']).toBe('#292621');
    expect(vars.dark['--dr-border']).toBe('#413C36');
    expect(vars.dark['--dr-divider']).toBe('#39352F');
    expect(vars.dark['--dr-selected-bg']).toBe('#FF70451C');
  });

  it('uses dark-brown ink on filled vermilion actions only', () => {
    const primaryFilled = variantColorResolver({
      color: undefined,
      theme: resolvedTheme,
      variant: 'filled',
    });
    expect(primaryFilled.color).toBe('var(--dr-on-accent)');

    const explicitVermilion = variantColorResolver({
      color: 'vermilion',
      theme: resolvedTheme,
      variant: 'filled',
    });
    expect(explicitVermilion.color).toBe('var(--dr-on-accent)');

    const semanticRed = variantColorResolver({
      color: 'red',
      theme: resolvedTheme,
      variant: 'filled',
    });
    expect(semanticRed.color).toBe('var(--mantine-color-white)');
  });

  it('renders BrandMark with DocRunr name, Exo 2 token, tight tracking, and line-height 1', () => {
    const html = renderToStaticMarkup(
      <MantineProvider cssVariablesResolver={cssVariablesResolver} theme={theme}>
        <BrandMark name="DocRunr" />
      </MantineProvider>
    );

    expect(html).toContain('DocRunr');
    expect(html).toContain('--dr-wordmark-font-family');
    expect(html).toContain('letter-spacing:-0.032em');
    expect(html).toContain('line-height:1');
  });
});
