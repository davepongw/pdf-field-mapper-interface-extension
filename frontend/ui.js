/**
 * Tiny inline-styles UI kit. The interface-extensions SDK does not expose the
 * Blocks UI components (Box/Button/…), so we render plain HTML and theme it via
 * `useColorScheme` for light/dark support.
 */

import {useColorScheme} from '@airtable/blocks/interface/ui';

export function useTheme() {
  const {colorScheme} = useColorScheme();
  const dark = colorScheme === 'dark';
  return {
    dark,
    bg: dark ? 'rgb(29,31,37)' : 'rgb(255,255,255)',
    panel: dark ? 'rgb(49,53,62)' : 'rgb(246,248,252)',
    text: dark ? 'rgb(229,233,240)' : 'rgb(29,31,37)',
    subtle: dark ? 'rgb(151,154,160)' : 'rgb(97,102,112)',
    border: dark ? 'rgb(65,69,77)' : 'rgb(218,222,230)',
    primary: dark ? 'rgb(90,150,255)' : 'rgb(22,110,225)',
    primaryText: '#ffffff',
    danger: dark ? 'rgb(255,120,150)' : 'rgb(220,4,59)',
    accentBg: dark ? 'rgba(90,150,255,0.15)' : 'rgba(22,110,225,0.10)',
  };
}

export function Button({variant = 'secondary', disabled, onClick, title, children, style}) {
  const t = useTheme();
  const base = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    font: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    lineHeight: 1,
    padding: '6px 10px',
    borderRadius: 6,
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.5 : 1,
    border: `1px solid ${t.border}`,
    background: t.panel,
    color: t.text,
    whiteSpace: 'nowrap',
  };
  const variants = {
    primary: {background: t.primary, color: t.primaryText, border: `1px solid ${t.primary}`},
    secondary: {},
    danger: {color: t.primaryText, background: t.danger, border: `1px solid ${t.danger}`},
    ghost: {background: 'transparent', border: '1px solid transparent'},
  };
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      style={{...base, ...(variants[variant] || {}), ...style}}
    >
      {children}
    </button>
  );
}

export function Select({value, onChange, options, style, ariaLabel}) {
  const t = useTheme();
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        font: 'inherit',
        fontSize: 13,
        padding: '5px 8px',
        borderRadius: 6,
        border: `1px solid ${t.border}`,
        background: t.bg,
        color: t.text,
        maxWidth: 260,
        ...style,
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
