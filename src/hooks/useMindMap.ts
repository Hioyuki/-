import { useCallback, useEffect, useRef, useState } from "react";
import type { MindMapNode } from "../types";
import { createId } from "../utils/id";
import { loadNodes, saveNodes } from "../utils/storage";

const ROOT_ID = "root";
const PALETTE = ["#4f46e5", "#0891b2", "#16a34a", "#ca8a04", "#dc2626", "#9333ea", "#db2777"];

// 手動で選べる色（1行目：濃い色、2行目：明るい色、3行目：無彩色）
export const COLOR_CHOICES = [
  "#4f46e5", "#0891b2", "#16a34a", "#ca8a04", "#dc2626", "#9333ea", "#db2777", "#ea580c", "#0d9488", "#2563eb",
  "#818cf8", "#22d3ee", "#4ade80", "#facc15", "#f87171", "#c084fc", "#f472b6", "#fb923c", "#2dd4bf", "#60a5fa",
  "#1f2937", "#4b5563", "#9ca3af", "#e5e7eb", "#ffffff", "#78350f", "#65a30d", "#be123c", "#0c4a6e", "#a16207",
];

function createInitialNodes(): MindMapNode[] {
  return [{ id: ROOT_ID, text: "メインテーマ", x: 480, y: 300, parentId: null, color: "#1f2937" }];
}

export function useMindMap() {
  const [nodes, setNodes] = useState<MindMapNode[]>(() => loadNodes() ?? createInitialNodes());
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    saveNodes(nodes);
  }, [nodes]);

  const getChildren = useCallback(
    (parentId: string) => nodes.filter((n) => n.parentId === parentId),
    [nodes]
  );

  const addChild = useCallback(
    (parentId: string) => {
      const parent = nodes.find((n) => n.id === parentId);
      if (!parent) return;

      const siblingCount = nodes.filter((n) => n.parentId === parentId).length;
      const color =
        parent.parentId === null
          ? PALETTE[siblingCount % PALETTE.length]
          : parent.color;

      const newNode: MindMapNode = {
        id: createId(),
        text: "新しいノード",
        x: parent.x + 220,
        y: parent.y + siblingCount * 70 - 35,
        parentId,
        color,
      };
      setNodes((prev) => [...prev, newNode]);
      setSelectedId(newNode.id);
    },
    [nodes]
  );

  const addSibling = useCallback(
    (nodeId: string) => {
      const node = nodes.find((n) => n.id === nodeId);
      if (!node || node.parentId === null) return;
      addChild(node.parentId);
    },
    [nodes, addChild]
  );

  const updateText = useCallback((id: string, text: string) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, text } : n)));
  }, []);

  const moveNode = useCallback((id: string, dx: number, dy: number) => {
    setNodes((prev) => {
      const ids = new Set<string>([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const n of prev) {
          if (n.parentId && ids.has(n.parentId) && !ids.has(n.id)) {
            ids.add(n.id);
            changed = true;
          }
        }
      }
      return prev.map((n) => (ids.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n));
    });
  }, []);

  // 選択ノードとその子孫の色をまとめて変更（ルートは自分だけ）
  const setColor = useCallback((id: string, color: string) => {
    setNodes((prev) => {
      const ids = new Set<string>([id]);
      if (id !== ROOT_ID) {
        let changed = true;
        while (changed) {
          changed = false;
          for (const n of prev) {
            if (n.parentId && ids.has(n.parentId) && !ids.has(n.id)) {
              ids.add(n.id);
              changed = true;
            }
          }
        }
      }
      return prev.map((n) => (ids.has(n.id) ? { ...n, color } : n));
    });
  }, []);

  const reparentNode = useCallback((id: string, newParentId: string) => {
    setNodes((prev) => {
      const node = prev.find((n) => n.id === id);
      if (!node || id === ROOT_ID || node.parentId === newParentId) return prev;
      const ids = new Set<string>([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const n of prev) {
          if (n.parentId && ids.has(n.parentId) && !ids.has(n.id)) {
            ids.add(n.id);
            changed = true;
          }
        }
      }
      const newParent = prev.find((n) => n.id === newParentId);
      if (!newParent || ids.has(newParentId)) return prev; // 自分の子孫には移せない
      const siblingCount = prev.filter((n) => n.parentId === newParentId).length;
      const color =
        newParent.parentId === null ? PALETTE[siblingCount % PALETTE.length] : newParent.color;
      return prev.map((n) => {
        if (n.id === id) return { ...n, parentId: newParentId, color };
        if (ids.has(n.id)) return { ...n, color };
        return n;
      });
    });
  }, []);

  const deleteNode = useCallback(
    (id: string) => {
      if (id === ROOT_ID) return;
      setNodes((prev) => {
        const idsToDelete = new Set<string>([id]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const n of prev) {
            if (n.parentId && idsToDelete.has(n.parentId) && !idsToDelete.has(n.id)) {
              idsToDelete.add(n.id);
              changed = true;
            }
          }
        }
        return prev.filter((n) => !idsToDelete.has(n.id));
      });
      setSelectedId(null);
    },
    []
  );

  // コピーしたノード（先頭が根、残りは子孫）
  const clipboardRef = useRef<MindMapNode[] | null>(null);
  const [hasClipboard, setHasClipboard] = useState(false);

  const copyNode = useCallback(
    (id: string) => {
      const ids = new Set<string>([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const n of nodes) {
          if (n.parentId && ids.has(n.parentId) && !ids.has(n.id)) {
            ids.add(n.id);
            changed = true;
          }
        }
      }
      const subtree = nodes.filter((n) => ids.has(n.id));
      // 根を先頭にそろえる
      subtree.sort((a, b) => (a.id === id ? -1 : b.id === id ? 1 : 0));
      clipboardRef.current = subtree;
      setHasClipboard(true);
    },
    [nodes]
  );

  const pasteNode = useCallback(
    (parentId: string) => {
      const clip = clipboardRef.current;
      const parent = nodes.find((n) => n.id === parentId);
      if (!clip || clip.length === 0 || !parent) return;

      const siblingCount = nodes.filter((n) => n.parentId === parentId).length;
      const top = clip[0];
      const dx = parent.x + 220 - top.x;
      const dy = parent.y + siblingCount * 70 - 35 - top.y;
      const idMap = new Map(clip.map((n) => [n.id, createId()]));

      const copies: MindMapNode[] = clip.map((n) => ({
        ...n,
        id: idMap.get(n.id)!,
        x: n.x + dx,
        y: n.y + dy,
        parentId: n.id === top.id ? parentId : idMap.get(n.parentId!) ?? parentId,
      }));
      setNodes((prev) => [...prev, ...copies]);
      setSelectedId(copies[0].id);
    },
    [nodes]
  );

  const resetAll = useCallback(() => {
    setNodes(createInitialNodes());
    setSelectedId(null);
  }, []);

  const replaceAll = useCallback((newNodes: MindMapNode[]) => {
    setNodes(newNodes);
    setSelectedId(null);
  }, []);

  return {
    nodes,
    selectedId,
    setSelectedId,
    getChildren,
    addChild,
    addSibling,
    updateText,
    moveNode,
    reparentNode,
    setColor,
    copyNode,
    pasteNode,
    hasClipboard,
    deleteNode,
    resetAll,
    replaceAll,
    rootId: ROOT_ID,
  };
}
