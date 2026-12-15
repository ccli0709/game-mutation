import { useState } from 'react';
import { useGameStore } from '../store/gameStore.ts';

interface CodeTagProps {
  file: string;
  label?: string;
  inline?: boolean;
}

/**
 * 開發輔助小標籤：由電腦版後台開關顯示，點擊即可複製對應檔案路徑。
 */
export function CodeTag({ file, label, inline = false }: CodeTagProps) {
  const showCodeHints = useGameStore((s) => s.showCodeHints);
  const [copied, setCopied] = useState(false);

  if (!showCodeHints) return null;

  const text = label ? `${file} · ${label}` : file;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 900);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="點擊複製此位置標籤"
      style={{
        display: inline ? 'inline-flex' : 'flex',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        margin: inline ? '0 4px' : '2px 0 4px',
        padding: '1px 6px',
        borderRadius: 6,
        border: '1px dashed #7ef0ff',
        background: copied ? 'rgba(82, 230, 152, 0.92)' : 'rgba(18, 12, 33, 0.88)',
        color: copied ? '#120c21' : '#7ef0ff',
        fontSize: 10,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontWeight: 700,
        lineHeight: 1.4,
        cursor: 'pointer',
        zIndex: 40,
        pointerEvents: 'auto',
      }}
    >
      <span>{copied ? '✓ 已複製' : `</> ${text}`}</span>
    </button>
  );
}
