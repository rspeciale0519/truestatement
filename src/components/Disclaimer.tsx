export function Disclaimer({ compact }: { compact?: boolean }) {
  return (
    <p className={compact ? "text-sm text-ink-2" : "text-sm text-ink-2"}>
      TrueStatement keeps a private record. It is not legal advice and does not replace a lawyer.
    </p>
  );
}
