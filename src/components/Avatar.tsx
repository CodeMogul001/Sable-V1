/**
 * Editorial 32px circular avatar.
 * Supplies quiet incidental colour without pulling focus from #2B4BFF.
 */

const AVATAR_TONES: Record<string, { bg: string; fg: string }> = {
  'Maya Chen': { bg: '#D8DFC8', fg: '#2F3D1E' },
  'Tomas Lind': { bg: '#D8D4CC', fg: '#33302A' },
  'Ines Duarte': { bg: '#E3D5CC', fg: '#493126' },
  'Nadia Okafor': { bg: '#D1DDE0', fg: '#23383F' },
  'Kenji Sato': { bg: '#DDD6DF', fg: '#3B2F40' },
};

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function getTone(name: string): { bg: string; fg: string } {
  if (AVATAR_TONES[name]) return AVATAR_TONES[name];
  const palette = [
    { bg: '#D8DFC8', fg: '#2F3D1E' },
    { bg: '#D8D4CC', fg: '#33302A' },
    { bg: '#E3D5CC', fg: '#493126' },
    { bg: '#D1DDE0', fg: '#23383F' },
    { bg: '#DDD6DF', fg: '#3B2F40' },
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % palette.length;
  }
  return palette[hash];
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const tone = getTone(name);
  const initials = getInitials(name);

  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-medium select-none"
      style={{
        width: size,
        height: size,
        backgroundColor: tone.bg,
        color: tone.fg,
        fontSize: Math.max(11, Math.round(size * 0.36)),
      }}
    >
      {initials}
    </span>
  );
}
