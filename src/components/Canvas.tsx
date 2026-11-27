import { useCallback, useEffect, useRef, useState } from "react";
import type { MindMapNode } from "../types";
import { Node } from "./Node";

interface Props {
  nodes: MindMapNode[];
  selectedId: string | null;
  rootId: string;
  onSelect: (id: string | null) => void;
  onTextChange: (id: string, text: string) => void;
  onMove: (id: string, dx: number, dy: number) => void;
  onReparent: (id: string, newParentId: string) => void;
  onAddChild: (parentId: string) => void;
  onAddSibling: (id: string) => void;
  onDelete: (id: string) => void;
  canPaste: boolean;
  onCopy: (id: string) => void;
  onPaste: (parentId: string) => void;
}

const MIN_SCALE = 0.2;
const MAX_SCALE = 3;
const DEFAULT_SIZE = { w: 140, h: 40 };

export function Canvas({
  nodes,
  selectedId,
  rootId,
  onSelect,
  onTextChange,
  onMove,
  onReparent,
  onAddChild,
  onAddSibling,
  onDelete,
  canPaste,
  onCopy,
  onPaste,
}: Props) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<Record<string, { w: number; h: number }>>({});
  const handleResize = useCallback((id: string, w: number, h: number) => {
    setSizes((prev) => (prev[id]?.w === w && prev[id]?.h === h ? prev : { ...prev, [id]: { w, h } }));
  }, []);
  const [menu, setMenu] = useState<{ x: number; y: number; nodeId: string | null } | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", close);
    };
  }, [menu]);

  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 });

  // ホイールでカーソル位置を中心にズーム（preventDefault のため非passiveで登録）
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      setView((v) => {
        const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
        const ratio = scale / v.scale;
        return { scale, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio };
      });
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  // ボタン用：画面中央を基準に拡大縮小
  const zoomBy = (factor: number) => {
    const el = canvasRef.current;
    if (!el) return;
    const cx = el.clientWidth / 2;
    const cy = el.clientHeight / 2;
    setView((v) => {
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * factor));
      const ratio = scale / v.scale;
      return { scale, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio };
    });
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    onSelect(null);
    let lastX = e.clientX;
    let lastY = e.clientY;
    const handleMove = (m: MouseEvent) => {
      const dx = m.clientX - lastX;
      const dy = m.clientY - lastY;
      lastX = m.clientX;
      lastY = m.clientY;
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    };
    const handleUp = () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT") return;
      if (!selectedId) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
        e.preventDefault();
        onCopy(selectedId);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        onPaste(selectedId);
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        onAddChild(selectedId);
      } else if (e.key === "Enter") {
        e.preventDefault();
        onAddSibling(selectedId);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        onDelete(selectedId);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedId, onAddChild, onAddSibling, onDelete, onCopy, onPaste]);

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // targetId が dragId 自身またはその子孫でなければ、ドロップ先として有効
  const isValidDropTarget = (dragId: string, targetId: string) => {
    let cur = nodeMap.get(targetId);
    while (cur) {
      if (cur.id === dragId) return false;
      cur = cur.parentId ? nodeMap.get(cur.parentId) : undefined;
    }
    return true;
  };

  return (
    <div ref={canvasRef} className="mm-canvas"
      onMouseDown={handleCanvasMouseDown}
      onContextMenu={(e) => {
        e.preventDefault();
        onSelect(null);
        setMenu({ x: e.clientX, y: e.clientY, nodeId: null });
      }}
    >
      <div
        className="mm-world"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
      >
      <svg className="mm-lines">
        {nodes.map((node) => {
          if (!node.parentId) return null;
          const parent = nodeMap.get(node.parentId);
          if (!parent) return null;
          const ps = sizes[parent.id] ?? DEFAULT_SIZE;
          const cs = sizes[node.id] ?? DEFAULT_SIZE;
          const x1 = parent.x + ps.w;
          const y1 = parent.y + ps.h / 2;
          const x2 = node.x;
          const y2 = node.y + cs.h / 2;
          const dx = Math.max(40, Math.abs(x2 - x1) / 2);
          return (
            <path
              key={node.id}
              d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
              stroke={node.color}
              strokeWidth={2}
              fill="none"
            />
          );
        })}
      </svg>
      {nodes.map((node) => (
        <Node
          key={node.id}
          node={node}
          isRoot={node.id === rootId}
          isSelected={node.id === selectedId}
          scale={view.scale}
          isDropTarget={node.id === dropTargetId}
          isValidDropTarget={isValidDropTarget}
          onDropTargetChange={setDropTargetId}
          onReparent={onReparent}
          onContextMenu={(id, x, y) => setMenu({ x, y, nodeId: id })}
          onResize={handleResize}
          onSelect={onSelect}
          onTextChange={onTextChange}
          onMove={onMove}
        />
      ))}
      </div>
      {menu && (
        <div
          className="mm-menu"
          style={{
            left: Math.min(menu.x, window.innerWidth - 240),
            top: Math.min(menu.y, window.innerHeight - 120),
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <button
            disabled={menu.nodeId === null}
            onClick={() => {
              if (menu.nodeId) onCopy(menu.nodeId);
              setMenu(null);
            }}
          >
            コピー
          </button>
          <button
            disabled={!canPaste}
            onClick={() => {
              onPaste(menu.nodeId ?? rootId);
              setMenu(null);
            }}
          >
            {menu.nodeId ? "貼り付け（子として）" : "貼り付け（メインテーマの子として）"}
          </button>
        </div>
      )}
      <div className="mm-zoom">
        <button onMouseDown={(e) => e.stopPropagation()} onClick={() => zoomBy(1 / 1.2)} aria-label="縮小">
          −
        </button>
        {Math.round(view.scale * 100)}%
        <button onMouseDown={(e) => e.stopPropagation()} onClick={() => zoomBy(1.2)} aria-label="拡大">
          ＋
        </button>
        <button onMouseDown={(e) => e.stopPropagation()} onClick={() => setView({ x: 0, y: 0, scale: 1 })}>
          リセット
        </button>
      </div>
    </div>
  );
}
