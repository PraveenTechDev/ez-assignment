"use client";

import { useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export type KanbanCard = {
  id: string;
  title: string;
};

export type KanbanColumn = {
  id: string;
  title: string;
  cardIds: string[];
};

const initialCards: Record<string, KanbanCard> = {
  "card-1": { id: "card-1", title: "Draft wireframes" },
  "card-2": { id: "card-2", title: "Review API contracts" },
  "card-3": { id: "card-3", title: "Schedule demo" },
  "card-4": { id: "card-4", title: "QA checklist" }
};

const initialColumns: KanbanColumn[] = [
  { id: "todo", title: "Todo", cardIds: ["card-1", "card-2"] },
  { id: "in-progress", title: "In Progress", cardIds: ["card-3"] },
  { id: "done", title: "Done", cardIds: ["card-4"] }
];

function Card({
  card,
  onEdit,
  onDelete,
  isEditing,
  editingValue,
  setEditingValue,
  onEditCommit
}: {
  card: KanbanCard;
  onEdit: (id: string, current: string) => void;
  onDelete: (id: string) => void;
  isEditing: boolean;
  editingValue: string;
  setEditingValue: (value: string) => void;
  onEditCommit: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  } as const;

  return (
    <div ref={setNodeRef} style={style} className={`card${isDragging ? " dragging" : ""}`}>
      <div {...attributes} {...listeners}>
        {isEditing ? (
          <input
            className="input"
            value={editingValue}
            onChange={(event) => setEditingValue(event.target.value)}
            onBlur={() => onEditCommit(card.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter") onEditCommit(card.id);
              if (event.key === "Escape") onEditCommit(card.id);
            }}
            autoFocus
          />
        ) : (
          <div onDoubleClick={() => onEdit(card.id, card.title)}>{card.title}</div>
        )}
      </div>
      <div className="card-actions">
        <button className="icon-btn" onClick={() => onEdit(card.id, card.title)}>
          Edit
        </button>
        <button className="icon-btn" onClick={() => onDelete(card.id)}>
          Delete
        </button>
      </div>
    </div>
  );
}

function Column({
  column,
  cards,
  onAdd,
  onDelete,
  onEdit,
  editingId,
  editingValue,
  setEditingValue,
  onEditCommit,
  addingColumnId,
  addingValue,
  setAddingValue,
  onAddCommit
}: {
  column: KanbanColumn;
  cards: KanbanCard[];
  onAdd: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string, current: string) => void;
  editingId: string | null;
  editingValue: string;
  setEditingValue: (value: string) => void;
  onEditCommit: (id: string) => void;
  addingColumnId: string | null;
  addingValue: string;
  setAddingValue: (value: string) => void;
  onAddCommit: (id: string) => void;
}) {
  const { setNodeRef } = useDroppable({ id: column.id });

  return (
    <div ref={setNodeRef} className="column">
      <div className="column-header">
        <strong>{column.title}</strong>
        <button className="button" onClick={() => onAdd(column.id)}>
          Add card
        </button>
      </div>
      {addingColumnId === column.id && (
        <input
          className="input"
          value={addingValue}
          onChange={(event) => setAddingValue(event.target.value)}
          onBlur={() => onAddCommit(column.id)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onAddCommit(column.id);
            if (event.key === "Escape") onAddCommit(column.id);
          }}
          placeholder="Card title"
          autoFocus
        />
      )}
      <SortableContext items={column.cardIds} strategy={verticalListSortingStrategy}>
        {cards.map((card) => (
          <Card
            key={card.id}
            card={card}
            onEdit={onEdit}
            onDelete={onDelete}
            isEditing={editingId === card.id}
            editingValue={editingValue}
            setEditingValue={setEditingValue}
            onEditCommit={onEditCommit}
          />
        ))}
      </SortableContext>
    </div>
  );
}

export default function KanbanBoard() {
  const [cards, setCards] = useState<Record<string, KanbanCard>>(initialCards);
  const [columns, setColumns] = useState<KanbanColumn[]>(initialColumns);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const [addingColumnId, setAddingColumnId] = useState<string | null>(null);
  const [addingValue, setAddingValue] = useState("");

  const idCounter = useRef(1000);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const cardMap = useMemo(() => cards, [cards]);

  const findColumnIdByCard = (cardId: string) =>
    columns.find((column) => column.cardIds.includes(cardId))?.id ?? null;

  const handleAdd = (columnId: string) => {
    setAddingColumnId(columnId);
    setAddingValue("");
  };

  const handleAddCommit = (columnId: string) => {
    if (addingColumnId !== columnId) return;
    const title = addingValue.trim();
    if (title) {
      const id = `card-${idCounter.current++}`;
      setCards((prev) => ({ ...prev, [id]: { id, title } }));
      setColumns((prev) =>
        prev.map((column) =>
          column.id === columnId
            ? { ...column, cardIds: [id, ...column.cardIds] }
            : column
        )
      );
    }
    setAddingColumnId(null);
    setAddingValue("");
  };

  const handleDelete = (cardId: string) => {
    setCards((prev) => {
      const next = { ...prev };
      delete next[cardId];
      return next;
    });
    setColumns((prev) =>
      prev.map((column) => ({
        ...column,
        cardIds: column.cardIds.filter((id) => id !== cardId)
      }))
    );
  };

  const handleEdit = (cardId: string, current: string) => {
    setEditingId(cardId);
    setEditingValue(current);
  };

  const handleEditCommit = (cardId: string) => {
    if (editingId !== cardId) return;
    const title = editingValue.trim();
    if (title) {
      setCards((prev) => ({ ...prev, [cardId]: { ...prev[cardId], title } }));
    }
    setEditingId(null);
    setEditingValue("");
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    const activeColumnId = findColumnIdByCard(activeId);
    const overColumnId = findColumnIdByCard(overId) ?? overId;

    if (!activeColumnId || !overColumnId || activeColumnId === overColumnId) return;

    setColumns((prev) => {
      const next = prev.map((column) => {
        if (column.id === activeColumnId) {
          return { ...column, cardIds: column.cardIds.filter((id) => id !== activeId) };
        }
        if (column.id === overColumnId) {
          return { ...column, cardIds: [activeId, ...column.cardIds] };
        }
        return column;
      });
      return next;
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    const activeColumnId = findColumnIdByCard(activeId);
    const overColumnId = findColumnIdByCard(overId) ?? overId;

    if (!activeColumnId || !overColumnId) return;

    if (activeColumnId === overColumnId) {
      const column = columns.find((col) => col.id === activeColumnId);
      if (!column) return;
      const oldIndex = column.cardIds.indexOf(activeId);
      const newIndex = column.cardIds.indexOf(overId);
      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        setColumns((prev) =>
          prev.map((col) =>
            col.id === activeColumnId
              ? { ...col, cardIds: arrayMove(col.cardIds, oldIndex, newIndex) }
              : col
          )
        );
      }
      return;
    }

    setColumns((prev) =>
      prev.map((col) => {
        if (col.id === activeColumnId) {
          return { ...col, cardIds: col.cardIds.filter((id) => id !== activeId) };
        }
        if (col.id === overColumnId) {
          return { ...col, cardIds: [activeId, ...col.cardIds] };
        }
        return col;
      })
    );
  };

  return (
    <div className="section">
      <h2>
        Kanban Board <span className="badge">Drag + Edit</span>
      </h2>
      <p className="small">Drag cards between columns. Double-click to edit.</p>
      <DndContext sensors={sensors} onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
        <div className="kanban">
          {columns.map((column) => (
            <Column
              key={column.id}
              column={column}
              cards={column.cardIds.map((id) => cardMap[id])}
              onAdd={handleAdd}
              onDelete={handleDelete}
              onEdit={handleEdit}
              editingId={editingId}
              editingValue={editingValue}
              setEditingValue={setEditingValue}
              onEditCommit={handleEditCommit}
              addingColumnId={addingColumnId}
              addingValue={addingValue}
              setAddingValue={setAddingValue}
              onAddCommit={handleAddCommit}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}
