/**
 * Signature motif: dot-matrix lattice.
 * Used both in the 4x4 logo mark and as the data visualisation for
 * the 14,100 USDT deposit vs sealed commitment pool.
 */

export function SableLogoMark({ className = '' }: { className?: string }) {
  // 4x4 grid of dots; selected diagonal/cluster points in electric blue #2B4BFF
  const activeIndices = new Set([1, 2, 4, 5, 10, 11, 13, 14]);
  const dots = Array.from({ length: 16 }, (_, idx) => {
    const row = Math.floor(idx / 4);
    const col = idx % 4;
    const isActive = activeIndices.has(idx);
    return (
      <circle
        key={idx}
        cx={2.5 + col * 5}
        cy={2.5 + row * 5}
        r={1.65}
        fill={isActive ? '#2B4BFF' : '#9AA6CE'}
      />
    );
  });

  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {dots}
    </svg>
  );
}

interface DotLatticeProps {
  /** Total number of dots (e.g., 141 where each dot represents 100 USDT) */
  total: number;
  /** Number of columns in the lattice */
  columns?: number;
  /**
   * Optional slice ranges highlighted on the ordinary chain side.
   * When omitted (Sable shielded view), dots render uniformly with no visible split.
   */
  slices?: Array<{ count: number; color: string; label: string }>;
  /** Highlight a single slice index (for interactive inspection on hover/click) */
  activeSliceIndex?: number | null;
  ariaLabel: string;
}

export function DotLattice({
  total,
  columns = 24,
  slices,
  activeSliceIndex = null,
  ariaLabel,
}: DotLatticeProps) {
  const safeTotal = Math.max(1, Math.min(240, total));

  // Build flat dot color array
  const dotColors: string[] = [];
  if (slices && slices.length > 0) {
    slices.forEach((slice, sIdx) => {
      const dimmed = activeSliceIndex !== null && activeSliceIndex !== sIdx;
      const fill = dimmed ? '#C8D0E6' : slice.color;
      for (let i = 0; i < slice.count && dotColors.length < safeTotal; i++) {
        dotColors.push(fill);
      }
    });
  }
  while (dotColors.length < safeTotal) {
    dotColors.push(slices ? '#C8D0E6' : '#B7C1E0');
  }

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="grid gap-[5px]"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {dotColors.map((fill, idx) => (
        <span
          key={idx}
          className="aspect-square w-full rounded-full transition-colors duration-150"
          style={{ backgroundColor: fill }}
        />
      ))}
    </div>
  );
}
