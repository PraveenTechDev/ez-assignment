"use client";

import { useRef, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export type TreeNode = {
  id: string;
  name: string;
  children?: TreeNode[];
  hasChildren?: boolean;
  isExpanded?: boolean;
  isLoading?: boolean;
};

const initialTree: TreeNode[] = [
  {
    id: "node-1",
    name: "Product",
    isExpanded: true,
    hasChildren: true
  },
  {
    id: "node-2",
    name: "Marketing",
    isExpanded: false,
    children: [
      { id: "node-2-1", name: "Campaigns" },
      { id: "node-2-2", name: "Brand" }
    ]
  },
  {
    id: "node-3",
    name: "Operations",
    isExpanded: true,
    children: [
      { id: "node-3-1", name: "Logistics" },
      { id: "node-3-2", name: "Support" }
    ]
  }
];

type NodeLocation = {
  parentId: string | null;
  index: number;
  node: TreeNode;
};

function findNodeLocation(nodes: TreeNode[], id: string, parentId: string | null): NodeLocation | null {
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node.id === id) {
      return { parentId, index: i, node };
    }
    if (node.children) {
      const found = findNodeLocation(node.children, id, node.id);
      if (found) return found;
    }
  }
  return null;
}

function removeNode(nodes: TreeNode[], id: string): { next: TreeNode[]; removed: TreeNode | null } {
  let removed: TreeNode | null = null;
  const next = nodes
    .map((node) => {
      if (node.id === id) {
        removed = node;
        return null;
      }
      if (node.children) {
        const result = removeNode(node.children, id);
        if (result.removed) {
          removed = result.removed;
          return { ...node, children: result.next };
        }
      }
      return node;
    })
    .filter(Boolean) as TreeNode[];
  return { next, removed };
}

function insertNode(
  nodes: TreeNode[],
  parentId: string | null,
  index: number,
  node: TreeNode
): TreeNode[] {
  if (parentId === null) {
    const next = [...nodes];
    next.splice(index, 0, node);
    return next;
  }
  return nodes.map((item) => {
    if (item.id === parentId) {
      const children = item.children ? [...item.children] : [];
      children.splice(index, 0, node);
      return { ...item, children, isExpanded: true, hasChildren: true };
    }
    if (item.children) {
      return { ...item, children: insertNode(item.children, parentId, index, node) };
    }
    return item;
  });
}

function updateNode(nodes: TreeNode[], id: string, updater: (node: TreeNode) => TreeNode): TreeNode[] {
  return nodes.map((node) => {
    if (node.id === id) {
      return updater(node);
    }
    if (node.children) {
      return { ...node, children: updateNode(node.children, id, updater) };
    }
    return node;
  });
}

function getChildrenCount(nodes: TreeNode[], parentId: string | null): number {
  if (parentId === null) return nodes.length;
  const parent = findNodeLocation(nodes, parentId, null)?.node;
  return parent?.children?.length ?? 0;
}

function isDescendant(node: TreeNode, id: string): boolean {
  if (!node.children) return false;
  for (const child of node.children) {
    if (child.id === id) return true;
    if (isDescendant(child, id)) return true;
  }
  return false;
}

function useDroppableContainerId(parentId: string | null) {
  return parentId ? `container-${parentId}` : "container-root";
}

function TreeRow({
  node,
  depth,
  onToggle,
  onAdd,
  onRemove,
  onEdit,
  isEditing,
  editingValue,
  setEditingValue,
  onEditCommit,
  isAddingChild,
  addingValue,
  setAddingValue,
  onAddCommit
}: {
  node: TreeNode;
  depth: number;
  onToggle: (id: string) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onEdit: (id: string, current: string) => void;
  isEditing: boolean;
  editingValue: string;
  setEditingValue: (value: string) => void;
  onEditCommit: (id: string) => void;
  isAddingChild: boolean;
  addingValue: string;
  setAddingValue: (value: string) => void;
  onAddCommit: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: node.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  } as const;

  const toggleIcon = node.isExpanded ? "-" : "+";
  const canToggle = true;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`tree-row${isDragging ? " dragging" : ""}`}
      {...attributes}
      {...listeners}
    >
      <div className="tree-indent" style={{ paddingLeft: depth * 20 }}>
        <button
          className="icon-btn"
          onClick={() => onToggle(node.id)}
          aria-label="Toggle"
          disabled={!canToggle}
        >
          {canToggle ? toggleIcon : "."}
        </button>
        {isEditing ? (
          <input
            className="input"
            value={editingValue}
            onChange={(event) => setEditingValue(event.target.value)}
            onBlur={() => onEditCommit(node.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter") onEditCommit(node.id);
              if (event.key === "Escape") onEditCommit(node.id);
            }}
            autoFocus
          />
        ) : (
          <div>
            <div
              className="tree-node-title"
              onDoubleClick={() => onEdit(node.id, node.name)}
            >
              {node.name}
            </div>
            {node.isLoading && <div className="tree-node-meta">Loading children...</div>}
          </div>
        )}
      </div>
      <div className="tree-node-meta">
        {node.children ? `${node.children.length} items` : node.hasChildren ? "lazy" : ""}
      </div>
      <div className="card-actions">
        <button className="icon-btn" onClick={() => onEdit(node.id, node.name)}>
          Edit
        </button>
        <button className="icon-btn" onClick={() => onAdd(node.id)}>
          Add
        </button>
        <button className="icon-btn" onClick={() => onRemove(node.id)}>
          Delete
        </button>
      </div>
      {isAddingChild && (
        <div style={{ gridColumn: "1 / -1", paddingLeft: depth * 20 + 40 }}>
          <input
            className="input"
            value={addingValue}
            onChange={(event) => setAddingValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") onAddCommit(node.id);
              if (event.key === "Escape") onAddCommit(node.id);
            }}
            onBlur={() => onAddCommit(node.id)}
            placeholder="New child name"
            autoFocus
          />
        </div>
      )}
    </div>
  );
}

function TreeList({
  nodes,
  parentId,
  depth,
  onToggle,
  onAdd,
  onRemove,
  onEdit,
  editingId,
  editingValue,
  setEditingValue,
  onEditCommit,
  addingParentId,
  addingValue,
  setAddingValue,
  onAddCommit
}: {
  nodes: TreeNode[];
  parentId: string | null;
  depth: number;
  onToggle: (id: string) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onEdit: (id: string, current: string) => void;
  editingId: string | null;
  editingValue: string;
  setEditingValue: (value: string) => void;
  onEditCommit: (id: string) => void;
  addingParentId: string | null;
  addingValue: string;
  setAddingValue: (value: string) => void;
  onAddCommit: (id: string) => void;
}) {
  const containerId = useDroppableContainerId(parentId);
  const { setNodeRef } = useDroppable({ id: containerId });

  return (
    <SortableContext items={nodes.map((node) => node.id)} strategy={verticalListSortingStrategy}>
      <div
        ref={setNodeRef}
        id={containerId}
        className={nodes.length === 0 ? "tree tree-empty" : "tree"}
      >
        {nodes.map((node) => (
          <div key={node.id}>
            <TreeRow
              node={node}
              depth={depth}
              onToggle={onToggle}
              onAdd={onAdd}
              onRemove={onRemove}
              onEdit={onEdit}
              isEditing={editingId === node.id}
              editingValue={editingValue}
              setEditingValue={setEditingValue}
              onEditCommit={onEditCommit}
              isAddingChild={addingParentId === node.id}
              addingValue={addingValue}
              setAddingValue={setAddingValue}
              onAddCommit={onAddCommit}
            />
            {node.isExpanded && (
              <TreeList
                nodes={node.children ?? []}
                parentId={node.id}
                depth={depth + 1}
                onToggle={onToggle}
                onAdd={onAdd}
                onRemove={onRemove}
                onEdit={onEdit}
                editingId={editingId}
                editingValue={editingValue}
                setEditingValue={setEditingValue}
                onEditCommit={onEditCommit}
                addingParentId={addingParentId}
                addingValue={addingValue}
                setAddingValue={setAddingValue}
                onAddCommit={onAddCommit}
              />
            )}
          </div>
        ))}
      </div>
    </SortableContext>
  );
}

export default function TreeView() {
  const [tree, setTree] = useState<TreeNode[]>(initialTree);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const [addingParentId, setAddingParentId] = useState<string | null>(null);
  const [addingValue, setAddingValue] = useState("");

  const idCounter = useRef(1000);
  const loadingRef = useRef<Record<string, boolean>>({});

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const simulateChildren = (parentId: string) => {
    if (loadingRef.current[parentId]) return;
    loadingRef.current[parentId] = true;
    setTree((prev) => updateNode(prev, parentId, (node) => ({ ...node, isLoading: true })));

    setTimeout(() => {
      const newChildren: TreeNode[] = Array.from({ length: 3 }).map((_, index) => ({
        id: `lazy-${parentId}-${idCounter.current++}`,
        name: `Lazy child ${index + 1}`
      }));

      setTree((prev) =>
        updateNode(prev, parentId, (node) => ({
          ...node,
          children: newChildren,
          isLoading: false,
          hasChildren: true,
          isExpanded: true
        }))
      );
    }, 800);
  };

  const handleToggle = (id: string) => {
    setTree((prev) =>
      updateNode(prev, id, (node) => {
        const nextExpanded = !node.isExpanded;
        if (nextExpanded && node.hasChildren && !node.children) {
          simulateChildren(id);
        }
        return { ...node, isExpanded: nextExpanded };
      })
    );
  };

  const handleAdd = (id: string) => {
    setAddingParentId(id);
    setAddingValue("");
  };

  const handleAddCommit = (parentId: string) => {
    if (addingParentId !== parentId) return;
    const name = addingValue.trim();
    if (name) {
      const newNode: TreeNode = { id: `node-${idCounter.current++}`, name };
      setTree((prev) => insertNode(prev, parentId, 0, newNode));
    }
    setAddingParentId(null);
    setAddingValue("");
  };

  const handleRemove = (id: string) => {
    const target = findNodeLocation(tree, id, null);
    if (!target) return;
    const confirmed = window.confirm(`Delete \"${target.node.name}\" and its subtree?`);
    if (!confirmed) return;
    setTree((prev) => removeNode(prev, id).next);
  };

  const handleEdit = (id: string, current: string) => {
    setEditingId(id);
    setEditingValue(current);
  };

  const handleEditCommit = (id: string) => {
    if (editingId !== id) return;
    const name = editingValue.trim();
    if (name) {
      setTree((prev) => updateNode(prev, id, (node) => ({ ...node, name })));
    }
    setEditingId(null);
    setEditingValue("");
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    setTree((prev) => {
      const source = findNodeLocation(prev, activeId, null);
      if (!source) return prev;
      if (isDescendant(source.node, overId)) return prev;

      const { next, removed } = removeNode(prev, activeId);
      if (!removed) return prev;

      const targetLocation = findNodeLocation(next, overId, null);
      const targetParentId = targetLocation ? targetLocation.parentId : null;

      if (targetLocation) {
        if (isDescendant(removed, overId)) return prev;
        if (targetParentId && isDescendant(removed, targetParentId)) return prev;
        const insertIndex = targetLocation.index;
        const updated = insertNode(next, targetParentId, insertIndex, removed);
        return updated;
      }

      if (overId.startsWith("container-")) {
        const parentId = overId.replace("container-", "");
        const resolvedParentId = parentId === "root" ? null : parentId;
        if (resolvedParentId && isDescendant(removed, resolvedParentId)) return prev;
        const insertIndex = getChildrenCount(next, resolvedParentId);
        const updated = insertNode(next, resolvedParentId, insertIndex, removed);
        return updated;
      }

      return next;
    });
  };

  return (
    <div className="section">
      <h2>
        Tree View <span className="badge">Lazy + DnD</span>
      </h2>
      <p className="small">
        Drag nodes to reorder or move across parents. Expand nodes to lazy-load children.
      </p>
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <TreeList
          nodes={tree}
          parentId={null}
          depth={0}
          onToggle={handleToggle}
          onAdd={handleAdd}
          onRemove={handleRemove}
          onEdit={handleEdit}
          editingId={editingId}
          editingValue={editingValue}
          setEditingValue={setEditingValue}
          onEditCommit={handleEditCommit}
          addingParentId={addingParentId}
          addingValue={addingValue}
          setAddingValue={setAddingValue}
          onAddCommit={handleAddCommit}
        />
      </DndContext>
    </div>
  );
}
