export default function Loading() {
  return (
    <div className="route-preview" role="status" aria-busy="true">
      <span>Loading school updates…</span>
      <div aria-hidden="true"><i /><i /><i /></div>
    </div>
  );
}
