const KEY_LABELS: Record<string, string> = {
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
  Space: 'SPACE',
  ShiftLeft: 'L-SHIFT',
  ShiftRight: 'R-SHIFT',
  AltLeft: 'L-ALT',
  AltRight: 'R-ALT',
  ControlLeft: 'L-CTRL',
  ControlRight: 'R-CTRL',
  Enter: 'ENTER',
  Tab: 'TAB',
  Backspace: 'BACK',
  Escape: 'ESC'
};

export function formatKeyLabel(code: string): string {
  if (!code) return '---';
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  return code.toUpperCase();
}
