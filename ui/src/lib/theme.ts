import {
  Anchor,
  AppShell,
  Code,
  Combobox,
  type CSSVariablesResolver,
  createTheme,
  defaultLoaders,
  type DefaultMantineColor,
  Divider,
  Drawer,
  defaultVariantColorsResolver,
  Loader,
  type MantineColorsTuple,
  Menu,
  Modal,
  Paper,
  Popover,
  parseThemeColor,
  SegmentedControl,
  Title,
  Tooltip,
  type VariantColorsResolver,
} from '@mantine/core';
import { RingLoader } from '../components/RingLoader';

declare module '@mantine/core' {
  export interface MantineThemeColorsOverride {
    colors: Record<'vermilion' | DefaultMantineColor, MantineColorsTuple>;
  }
}

export const COLOR_SCHEME_STORAGE_KEY = 'docrunr.colorScheme';

export const ATLAS_COLORS = {
  onAccent: '#1E1109',
  light: {
    page: '#F7F4ED',
    alt: '#F1EDE4',
    elevated: '#FFFCF4',
    soft: '#EFEAE0',
    border: '#C9C4B8',
    divider: '#DBD5C9',
    text: '#1D1B18',
    textSecondary: '#534F47',
    textMuted: '#6D675E',
    primary: '#FF582B',
    primaryHover: '#FF7045',
    link: '#AE310E',
    linkHover: '#8E240B',
    selected: '#FF582B1C',
    selectedHover: '#FF582B2B',
    outlineHover: '#FF582B14',
  },
  dark: {
    page: '#181715',
    alt: '#141311',
    elevated: '#24211E',
    soft: '#292621',
    border: '#413C36',
    divider: '#39352F',
    text: '#FAF7ED',
    textSecondary: '#CEC8BC',
    textMuted: '#AAA396',
    primary: '#FF7045',
    primaryHover: '#FF8867',
    link: '#FF8867',
    linkHover: '#FFA58A',
    selected: '#FF70451C',
    selectedHover: '#FF70452E',
    outlineHover: '#FF70451C',
  },
} as const;

const vermilion: MantineColorsTuple = [
  '#FFF1EC',
  '#FFE1D7',
  '#FFC2AF',
  '#FFA58A',
  '#FF8867',
  '#FF7045',
  '#FF582B',
  '#DC4217',
  '#AE310E',
  '#8E240B',
];

const warmGray: MantineColorsTuple = [
  '#F1EDE4',
  '#EFEAE0',
  '#E5DFD2',
  '#DBD5C9',
  '#C9C4B8',
  '#9E978B',
  '#6D675E',
  '#534F47',
  '#36332E',
  '#1D1B18',
];

const warmDark: MantineColorsTuple = [
  '#FAF7ED',
  '#CEC8BC',
  '#AAA396',
  '#787166',
  '#413C36',
  '#39352F',
  '#292621',
  '#181715',
  '#141311',
  '#0E0D0C',
];

const UI_FONT_FAMILY =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO_FONT_FAMILY =
  "ui-monospace, 'SFMono-Regular', Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";

export const variantColorResolver: VariantColorsResolver = (input) => {
  const color = input.color || input.theme.primaryColor;
  const defaultResolved = defaultVariantColorsResolver({ ...input, color });
  const parsed = parseThemeColor({ color, theme: input.theme });

  if (input.variant === 'filled' && parsed.isThemeColor && parsed.color === 'vermilion') {
    return {
      ...defaultResolved,
      color: 'var(--dr-on-accent)',
    };
  }

  return defaultResolved;
};

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    '--dr-on-accent': ATLAS_COLORS.onAccent,
    '--dr-wordmark-font-family': "'Exo 2', sans-serif",
  },
  light: {
    '--mantine-color-body': ATLAS_COLORS.light.page,
    '--mantine-color-text': ATLAS_COLORS.light.text,
    '--mantine-color-dimmed': ATLAS_COLORS.light.textMuted,
    '--mantine-color-anchor': ATLAS_COLORS.light.link,
    '--mantine-color-default': ATLAS_COLORS.light.elevated,
    '--mantine-color-default-hover': ATLAS_COLORS.light.soft,
    '--mantine-color-default-color': ATLAS_COLORS.light.text,
    '--mantine-color-default-border': ATLAS_COLORS.light.border,
    '--mantine-primary-color-contrast': ATLAS_COLORS.onAccent,
    '--mantine-color-vermilion-filled': ATLAS_COLORS.light.primary,
    '--mantine-color-vermilion-filled-hover': ATLAS_COLORS.light.primaryHover,
    '--mantine-color-vermilion-light': ATLAS_COLORS.light.selected,
    '--mantine-color-vermilion-light-hover': ATLAS_COLORS.light.selectedHover,
    '--mantine-color-vermilion-light-color': ATLAS_COLORS.light.link,
    '--mantine-color-vermilion-text': ATLAS_COLORS.light.link,
    '--mantine-color-vermilion-outline': ATLAS_COLORS.light.link,
    '--mantine-color-vermilion-outline-hover': ATLAS_COLORS.light.outlineHover,
    '--dr-bg-alt': ATLAS_COLORS.light.alt,
    '--dr-bg-elevated': ATLAS_COLORS.light.elevated,
    '--dr-bg-soft': ATLAS_COLORS.light.soft,
    '--dr-border': ATLAS_COLORS.light.border,
    '--dr-divider': ATLAS_COLORS.light.divider,
    '--dr-text-secondary': ATLAS_COLORS.light.textSecondary,
    '--dr-focus-ring': ATLAS_COLORS.light.link,
    '--dr-anchor-hover': ATLAS_COLORS.light.linkHover,
    '--dr-selected-bg': ATLAS_COLORS.light.selected,
  },
  dark: {
    '--mantine-color-body': ATLAS_COLORS.dark.page,
    '--mantine-color-text': ATLAS_COLORS.dark.text,
    '--mantine-color-dimmed': ATLAS_COLORS.dark.textMuted,
    '--mantine-color-anchor': ATLAS_COLORS.dark.link,
    '--mantine-color-default': ATLAS_COLORS.dark.elevated,
    '--mantine-color-default-hover': ATLAS_COLORS.dark.soft,
    '--mantine-color-default-color': ATLAS_COLORS.dark.text,
    '--mantine-color-default-border': ATLAS_COLORS.dark.border,
    '--mantine-primary-color-contrast': ATLAS_COLORS.onAccent,
    '--mantine-color-vermilion-filled': ATLAS_COLORS.dark.primary,
    '--mantine-color-vermilion-filled-hover': ATLAS_COLORS.dark.primaryHover,
    '--mantine-color-vermilion-light': ATLAS_COLORS.dark.selected,
    '--mantine-color-vermilion-light-hover': ATLAS_COLORS.dark.selectedHover,
    '--mantine-color-vermilion-light-color': ATLAS_COLORS.dark.link,
    '--mantine-color-vermilion-text': ATLAS_COLORS.dark.link,
    '--mantine-color-vermilion-outline': ATLAS_COLORS.dark.link,
    '--mantine-color-vermilion-outline-hover': ATLAS_COLORS.dark.outlineHover,
    '--dr-bg-alt': ATLAS_COLORS.dark.alt,
    '--dr-bg-elevated': ATLAS_COLORS.dark.elevated,
    '--dr-bg-soft': ATLAS_COLORS.dark.soft,
    '--dr-border': ATLAS_COLORS.dark.border,
    '--dr-divider': ATLAS_COLORS.dark.divider,
    '--dr-text-secondary': ATLAS_COLORS.dark.textSecondary,
    '--dr-focus-ring': ATLAS_COLORS.dark.link,
    '--dr-anchor-hover': ATLAS_COLORS.dark.linkHover,
    '--dr-selected-bg': ATLAS_COLORS.dark.selected,
  },
});

export const theme = createTheme({
  primaryColor: 'vermilion',
  primaryShade: { light: 6, dark: 5 },
  white: ATLAS_COLORS.light.elevated,
  black: ATLAS_COLORS.light.text,
  colors: {
    vermilion,
    gray: warmGray,
    dark: warmDark,
  },
  fontFamily: UI_FONT_FAMILY,
  fontFamilyMonospace: MONO_FONT_FAMILY,
  headings: {
    fontFamily: UI_FONT_FAMILY,
    fontWeight: '700',
    textWrap: 'balance',
    sizes: {
      h1: { fontSize: '1.875rem', lineHeight: '1.15' },
      h2: { fontSize: '1.5rem', lineHeight: '1.2' },
      h3: { fontSize: '1.25rem', lineHeight: '1.25' },
      h4: { fontSize: '1.0625rem', lineHeight: '1.3' },
      h5: { fontSize: '0.9375rem', lineHeight: '1.35' },
      h6: { fontSize: '0.875rem', lineHeight: '1.4' },
    },
  },
  defaultRadius: 'sm',
  radius: {
    xs: '2px',
    sm: '3px',
    md: '4px',
    lg: '6px',
    xl: '10px',
  },
  focusRing: 'auto',
  variantColorResolver,
  components: {
    Loader: Loader.extend({
      defaultProps: {
        loaders: { ...defaultLoaders, ring: RingLoader },
        type: 'ring',
        color: 'vermilion',
      },
    }),
    Title: Title.extend({
      styles: {
        root: {
          letterSpacing: '-0.03em',
        },
      },
    }),
    Anchor: Anchor.extend({
      defaultProps: {
        underline: 'hover',
      },
    }),
    Paper: Paper.extend({
      styles: {
        root: {
          backgroundColor: 'var(--dr-bg-elevated)',
          borderColor: 'var(--dr-border)',
        },
      },
    }),
    AppShell: AppShell.extend({
      styles: {
        navbar: {
          backgroundColor: 'var(--dr-bg-alt)',
          borderColor: 'var(--dr-divider)',
        },
        header: {
          backgroundColor: 'var(--dr-bg-alt)',
          borderColor: 'var(--dr-divider)',
        },
      },
    }),
    Modal: Modal.extend({
      styles: {
        content: {
          backgroundColor: 'var(--dr-bg-elevated)',
          border: '1px solid var(--dr-border)',
        },
        header: {
          backgroundColor: 'var(--dr-bg-elevated)',
        },
        title: {
          fontWeight: 600,
          letterSpacing: '-0.02em',
        },
      },
    }),
    Drawer: Drawer.extend({
      styles: {
        content: {
          backgroundColor: 'var(--dr-bg-elevated)',
        },
        header: {
          backgroundColor: 'var(--dr-bg-elevated)',
        },
      },
    }),
    Popover: Popover.extend({
      styles: {
        dropdown: {
          backgroundColor: 'var(--dr-bg-elevated)',
          borderColor: 'var(--dr-border)',
        },
      },
    }),
    Menu: Menu.extend({
      styles: {
        dropdown: {
          backgroundColor: 'var(--dr-bg-elevated)',
          borderColor: 'var(--dr-border)',
        },
        divider: {
          borderColor: 'var(--dr-divider)',
        },
      },
    }),
    Combobox: Combobox.extend({
      styles: {
        dropdown: {
          backgroundColor: 'var(--dr-bg-elevated)',
          borderColor: 'var(--dr-border)',
        },
      },
    }),
    SegmentedControl: SegmentedControl.extend({
      styles: {
        root: {
          backgroundColor: 'var(--dr-bg-soft)',
          border: '1px solid var(--dr-divider)',
        },
        indicator: {
          backgroundColor: 'var(--dr-bg-elevated)',
          boxShadow: 'none',
          border: '1px solid var(--dr-border)',
        },
      },
    }),
    Tooltip: Tooltip.extend({
      defaultProps: {
        transitionProps: { duration: 0 },
      },
    }),
    Divider: Divider.extend({
      styles: {
        root: {
          borderColor: 'var(--dr-divider)',
        },
      },
    }),
    Code: Code.extend({
      styles: {
        root: {
          backgroundColor: 'var(--dr-bg-soft)',
          color: 'var(--mantine-color-text)',
        },
      },
    }),
  },
});
