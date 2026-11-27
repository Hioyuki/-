import { useEffect, useRef, useState } from "react";
import type { MindMapNode } from "../types";

interface Props {
  node: MindMapNode;
  isRoot: boolean;
  isSelected: boolean;
  scale: number;
  isDropTarget: boolean;
  isValidDropTarget: (dragId: string, targetId: string) => boolean;
  onDropTargetChange: (id: string | null) => void;
  onReparent: (id: string, newParentId: string) => void;
  onContextMenu: (id: string, x: number, y: number) => void;
  onResize: (id: string, w: number, h: number) => void;
  onSelect: (id: string) => void;
  onTextChange: (id: string, text: string) => void;
  onMove: (id: string, dx: number, dy: number) => void;
}

// 背景色に対して読みやすい文字色（白 or 黒）を選ぶ
function textColorFor(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const luminance = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luminance > 0.6 ? "#111827" : "#ffffff";
}

export function Node({ node, isRoot, isSelected, scale, isDropTarget, isValidDropTarget, onDropTargetChange, onReparent, onContextMenu, onResize, onSelect, onTextChange, onMove }: Props) {
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // 実際の描画サイズを通知（offsetWidth は親の transform scale の影響を受けない）
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const report = () => onResize(node.id, el.offsetWidth, el.offsetHeight);
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [node.id, onResize]);
  const handleMouseDown = (e: React.MouseEvent) => {
    if (editing) return;
    e.stopPropagation();
    if (e.button !== 0) return;
    onSelect(node.id);
    let lastX = e.clientX;
    let lastY = e.clientY;

    const findTarget = (x: number, y: number): string | null => {
      for (const el of document.elementsFromPoint(x, y)) {
        const id = (el as HTMLElement).dataset?.nodeId;
        if (id && id !== node.id && isValidDropTarget(node.id, id)) return id;
      }
      return null;
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const dx = (moveEvent.clientX - lastX) / scale;
      const dy = (moveEvent.clientY - lastY) / scale;
      lastX = moveEvent.clientX;
      lastY = moveEvent.clientY;
      if (dx !== 0 || dy !== 0) onMove(node.id, dx, dy);
      if (!isRoot) onDropTargetChange(findTarget(moveEvent.clientX, moveEvent.clientY));
    };
    const handleMouseUp = (upEvent: MouseEvent) => {
      if (!isRoot) {
        const target = findTarget(upEvent.clientX, upEvent.clientY);
        onDropTargetChange(null);
        if (target) onReparent(node.id, target);
      }
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  return (
    <div
      ref={ref}
      data-node-id={node.id}
      className={`mm-node${isRoot ? " mm-node-root" : ""}${isSelected ? " mm-node-selected" : ""}${isDropTarget ? " mm-node-drop" : ""}`}
      style={{
        left: node.x,
        top: node.y,
        borderColor: node.color,
        background: node.color,
        color: textColorFor(node.color),
      }}
      onMouseDown={handleMouseDown}
      onContextMenu={(e) => {
        if (editing) return;
        e.preventDefault();
        e.stopPropagation();
        onSelect(node.id);
        onContextMenu(node.id, e.clientX, e.clientY);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
    >
      {editing ? (
        <input
          autoFocus
          className="mm-node-input"
          value={node.text}
          onChange={(e) => onTextChange(node.id, e.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "Escape") {
              e.currentTarget.blur();
            }
          }}
        />
      ) : (
        <span>{node.text}</span>
      )}
    </div>
  );
}
