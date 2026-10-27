// "completed" is shown as "delivered" everywhere, which is what it means to users.
const LABELS = { completed: "delivered" };

export default function StatusBadge({ status }) {
  return <span className={`badge badge-${status} text-capitalize`}>{LABELS[status] || status}</span>;
}
