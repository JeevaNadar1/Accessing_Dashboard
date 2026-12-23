import React, { useState } from 'react';
import type { StatusKey, Task } from '../../types/dashboard';
import { CAT, getBoardColumns, getDueInfo } from '../../utils/dashboardLogic';

interface BoardViewProps {
  tasks: Task[];
  today: string;
  onMoveStatus: (id: string, status: StatusKey) => void;
  onEdit: (id: string) => void;
}

export function BoardView({ tasks, today, onMoveStatus, onEdit }: BoardViewProps) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<StatusKey | null>(null);
  const columns = getBoardColumns(tasks, today);

  return (
    <>
      <div className="scroll">
        <div className="board">
          {columns.map(({ status, tasks: colTasks }) => (
            <div
              key={status.k}
              className={`col${overCol === status.k ? ' over' : ''}`}
              data-col={status.k}
              style={{ '--cc': status.c } as React.CSSProperties}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                setOverCol(status.k);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setOverCol((prev) => (prev === status.k ? null : prev));
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = dragId || e.dataTransfer.getData('text/plain');
                setDragId(null);
                setOverCol(null);
                if (id) onMoveStatus(id, status.k);
              }}
            >
              <h3>
                {status.n}
                <span>{colTasks.length}</span>
              </h3>
              {colTasks.length ? (
                colTasks.map((t) => {
                  const c = CAT[t.cat] || CAT.general;
                  const d = getDueInfo(t, today);
                  return (
                    <div
                      key={t.id}
                      className="card"
                      draggable
                      role="button"
                      tabIndex={0}
                      data-id={t.id}
                      onDragStart={(e) => {
                        setDragId(t.id);
                        e.dataTransfer.effectAllowed = 'move';
                        try {
                          e.dataTransfer.setData('text/plain', t.id);
                        } catch {
                          // ignore clipboard drag restrictions
                        }
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverCol(null);
                      }}
                      onClick={() => onEdit(t.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onEdit(t.id);
                        }
                      }}
                    >
                      <div className="tt">{t.t}</div>
                      <div className="meta">
                        <span className={`pr p${t.pri}`}>P{t.pri}</span>
                        <span className="cat" style={{ '--c': c.c } as React.CSSProperties}>
                          {c.n}
                        </span>
                        <span className={d.cls}>{d.txt}</span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="mute" style={{ fontSize: 13, padding: '4px 8px' }}>
                  Drop tasks here
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
      <p className="note" style={{ marginTop: 12 }}>
        Drag cards between columns, or tap one to edit. Done shows the last 7 days.
      </p>
    </>
  );
}
