export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <p className={compact ? "text-xs text-muted" : "text-sm text-muted"}>
      Record-keeping only. Not legal advice. A forgotten passphrase cannot be recovered.
    </p>
  );
}
