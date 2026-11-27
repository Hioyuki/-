import { useEffect, useRef, useState } from "react";

interface Props {
  hasSelection: boolean;
  colors: string[];
  selectedColor?: string;
  onAddChild: () => void;
  onDelete: () => void;
  onColorChange: (color: string) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset: () => void;
}

export function Toolbar({
  hasSelection,
  colors,
  selectedColor,
  onAddChild,
  onDelete,
  onColorChange,
  onExport,
  onImport,
  onReset,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const colorRef = useRef<HTMLDivElement>(null);
  const [colorOpen, setColorOpen] = useState(false);

  // 色の一覧は、外側のクリックまたは Esc で閉じる
  useEffect(() => {
    if (!colorOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!colorRef.current?.contains(e.target as Node)) setColorOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setColorOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [colorOpen]);

  // 選択が外れたら閉じる
  useEffect(() => {
    if (!hasSelection) setColorOpen(false);
  }, [hasSelection]);

  return (
    <div className="mm-toolbar">
      <span className="mm-title">マインドマップ</span>
      <button onClick={onAddChild} disabled={!hasSelection}>
        子ノード追加
      </button>
      <button onClick={onDelete} disabled={!hasSelection}>
        削除
      </button>
      <div className="mm-color-menu" ref={colorRef}>
        <button onClick={() => setColorOpen((v) => !v)} disabled={!hasSelection}>
          色付け ▾
        </button>
        {colorOpen && (
          <div className="mm-color-popup">
            <div className="mm-colors">
              {colors.map((c) => (
                <button
                  key={c}
                  className={`mm-swatch${selectedColor === c ? " mm-swatch-active" : ""}`}
                  style={{ background: c }}
                  onClick={() => {
                    onColorChange(c);
                    setColorOpen(false);
                  }}
                  aria-label={`色 ${c}`}
                />
              ))}
            </div>
            <label className="mm-color-custom">
              好きな色
              <input
                type="color"
                className="mm-color-input"
                value={selectedColor ?? "#4f46e5"}
                onChange={(e) => onColorChange(e.target.value)}
              />
            </label>
          </div>
        )}
      </div>
      <button onClick={onExport}>書き出し</button>
      <button onClick={() => fileInputRef.current?.click()}>読み込み</button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImport(file);
          e.target.value = "";
        }}
      />
      <button
        onClick={() => {
          if (confirm("すべてのノードを削除して初期状態に戻しますか?")) onReset();
        }}
      >
        リセット
      </button>
      <span className="mm-hint">右クリック:コピー・貼り付け / Tab:子ノード追加 / Enter:兄弟ノード追加 / ダブルクリック:編集</span>
    </div>
  );
}
