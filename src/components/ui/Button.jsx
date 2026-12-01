import React from 'react';

/** Shared action style for buttons and navigation links. */
export function Button({
  variant = 'primary', className = '', type = 'button', loading = false,
  disabled = false, iconOnly = false, href, children, ...props
}) {
  const unavailable = disabled || loading;
  const shared = {
    ...props,
    className: ['ui-btn', `ui-btn-${variant}`, iconOnly && 'ui-btn-icon', className].filter(Boolean).join(' '),
    'data-roomora-button': '',
    'aria-busy': loading || undefined
  };
  if (href != null) {
    return <a {...shared} href={unavailable ? undefined : href}
      aria-disabled={unavailable || undefined} tabIndex={unavailable ? -1 : props.tabIndex}
      onClick={unavailable ? undefined : props.onClick}>{loading ? 'Please wait…' : children}</a>;
  }
  return <button {...shared} type={type} disabled={unavailable}>{loading ? 'Please wait…' : children}</button>;
}

export default Button;
