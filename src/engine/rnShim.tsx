import React, { useState, type CSSProperties, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

export type RNStyle = Record<string, string | number | undefined>;

const NUMERIC_PX_PROPS = new Set([
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'padding',
  'paddingTop',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingHorizontal',
  'paddingVertical',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'borderRadius',
  'borderWidth',
  'fontSize',
  'lineHeight',
  'letterSpacing',
  'gap',
  'top',
  'bottom',
  'left',
  'right',
]);

export function flattenStyle(input: unknown): CSSProperties {
  if (!input) return {};
  if (Array.isArray(input)) {
    return input.reduce<CSSProperties>(
      (acc, item) => ({ ...acc, ...flattenStyle(item) }),
      {}
    );
  }
  if (typeof input !== 'object') return {};

  const raw = input as RNStyle;
  const css: Record<string, string | number> = {};

  for (const [key, val] of Object.entries(raw)) {
    if (val === undefined || val === null) continue;
    const normalizedVal =
      typeof val === 'number' && NUMERIC_PX_PROPS.has(key) ? `${val}px` : val;

    if (key === 'paddingHorizontal') {
      css.paddingLeft = normalizedVal;
      css.paddingRight = normalizedVal;
    } else if (key === 'paddingVertical') {
      css.paddingTop = normalizedVal;
      css.paddingBottom = normalizedVal;
    } else if (key === 'marginHorizontal') {
      css.marginLeft = normalizedVal;
      css.marginRight = normalizedVal;
    } else if (key === 'marginVertical') {
      css.marginTop = normalizedVal;
      css.marginBottom = normalizedVal;
    } else if (key === 'resizeMode') {
      css.objectFit = String(val) === 'contain' ? 'contain' : 'cover';
    } else {
      css[key] = normalizedVal as string | number;
    }
  }

  return css as CSSProperties;
}

export const StyleSheet = {
  create<T extends Record<string, RNStyle>>(styles: T): T {
    return styles;
  },
  flatten: flattenStyle,
};

export function View({
  style,
  children,
}: {
  style?: unknown;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        ...flattenStyle(style),
      }}
    >
      {children}
    </div>
  );
}

export function ScrollView({
  style,
  contentContainerStyle,
  children,
}: {
  style?: unknown;
  contentContainerStyle?: unknown;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        boxSizing: 'border-box',
        ...flattenStyle(style),
        ...flattenStyle(contentContainerStyle),
      }}
    >
      {children}
    </div>
  );
}

export function Text({
  style,
  children,
}: {
  style?: unknown;
  children?: ReactNode;
}) {
  return (
    <span
      style={{
        display: 'block',
        boxSizing: 'border-box',
        ...flattenStyle(style),
      }}
    >
      {children}
    </span>
  );
}

export function TouchableOpacity({
  style,
  onPress,
  disabled,
  activeOpacity = 0.75,
  children,
}: {
  style?: unknown;
  onPress?: () => void;
  disabled?: boolean;
  activeOpacity?: number;
  children?: ReactNode;
}) {
  const [pressed, setPressed] = useState(false);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (!disabled && onPress) {
          try {
            onPress();
          } catch (err) {
            const msg =
              err instanceof Error
                ? `${err.name}: ${err.message}${err.stack ? '\n' + err.stack.split('\n').slice(1, 5).join('\n') : ''}`
                : String(err);
            window.dispatchEvent(
              new CustomEvent('sandbox-runtime-error', { detail: msg })
            );
          }
        }
      }}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        border: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: pressed ? activeOpacity : 1,
        transition: 'opacity 120ms ease, transform 120ms ease',
        fontFamily: 'inherit',
        ...flattenStyle(style),
      }}
    >
      {children}
    </button>
  );
}

export function TextInput({
  style,
  value,
  onChangeText,
  placeholder,
  placeholderTextColor,
  keyboardType,
  maxLength,
}: {
  style?: unknown;
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  placeholderTextColor?: string;
  keyboardType?: 'default' | 'numeric' | 'email-address';
  maxLength?: number;
}) {
  const flat = flattenStyle(style);
  return (
    <input
      type="text"
      inputMode={keyboardType === 'numeric' ? 'numeric' : 'text'}
      value={value ?? ''}
      maxLength={maxLength}
      onChange={(e) => onChangeText?.(e.target.value)}
      placeholder={placeholder}
      style={{
        outline: 'none',
        boxSizing: 'border-box',
        fontFamily: 'inherit',
        ['--placeholder-color' as string]: placeholderTextColor || '#64748B',
        ...flat,
      }}
    />
  );
}

export function Image({
  source,
  style,
}: {
  source?: { uri?: string };
  style?: unknown;
}) {
  const uri = source?.uri ?? '';
  const [failed, setFailed] = useState(false);

  if (!uri || failed) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          border: '1.5px dashed #EF4444',
          backgroundColor: 'rgba(239, 68, 68, 0.08)',
          color: '#F87171',
          borderRadius: '12px',
          padding: '12px',
          textAlign: 'center',
          fontSize: '11px',
          fontFamily: 'JetBrains Mono, monospace',
          ...flattenStyle(style),
        }}
      >
        <AlertTriangle size={22} color="#EF4444" />
        <span>404 BROKEN ASSET</span>
        <span style={{ fontSize: '10px', opacity: 0.8, wordBreak: 'break-all' }}>
          {uri || '(missing uri)'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={uri}
      alt="Exhibit Asset"
      onError={() => setFailed(true)}
      style={{
        display: 'block',
        ...flattenStyle(style),
      }}
    />
  );
}
