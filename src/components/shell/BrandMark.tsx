/** App mark: an I-beam section on the answer yellow. Decorative beside the name. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <rect width="512" height="512" rx="96" fill="var(--accent)" />
      <path
        d="M128 112h256v56H280v176h104v56H128v-56h104V168H128z"
        fill="var(--on-accent)"
      />
    </svg>
  );
}
