import type { MindMapNode } from "../types";

const STORAGE_KEY = "mindmap-nodes";

export function loadNodes(): MindMapNode[] | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MindMapNode[];
  } catch {
    return null;
  }
}

export function saveNodes(nodes: MindMapNode[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nodes));
}
