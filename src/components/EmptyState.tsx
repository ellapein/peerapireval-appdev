export default function EmptyState({ icon, children }) {
  return (
    <div className="card flat empty" style={{ gridColumn: '1 / -1' }}>
      {icon && (
        <div className="empty-icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <div>{children}</div>
    </div>
  );
}
