interface EmptyStateProps {
  icon?: string;
  title: string;
  body: string;
  action?: { label: string; onClick: () => void };
}

export function EmptyState({ icon = "📒", title, body, action }: EmptyStateProps) {
  return (
    <div className="empty-state" role="status">
      <span className="empty-icon" aria-hidden="true">{icon}</span>
      <p className="empty-title serif">{title}</p>
      <p className="empty-body">{body}</p>
      {action && (
        <button className="empty-action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
      <style>{`
        .empty-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: .75rem;
          padding: 3rem 1.5rem;
          text-align: center;
          color: color-mix(in srgb, var(--ink) 50%, transparent);
        }
        .empty-icon { font-size: 2.5rem; line-height: 1; }
        .empty-title {
          font-size: 1.1rem;
          color: var(--ink);
          margin: 0;
          font-weight: 400;
        }
        .empty-body {
          font-size: .85rem;
          margin: 0;
          max-width: 280px;
          line-height: 1.55;
        }
        .empty-action {
          margin-top: .5rem;
          padding: .5rem 1.25rem;
          background: var(--ink);
          color: var(--paper);
          border: none;
          border-radius: 2rem;
          font-size: .875rem;
          cursor: pointer;
          font-family: inherit;
        }
        .empty-action:hover { opacity: .85; }
      `}</style>
    </div>
  );
}
