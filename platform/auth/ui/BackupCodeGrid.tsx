/** Backup codes in two columns, to copy or write down; each works once (D-26). */
export function BackupCodeGrid({ codes }: { codes: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-3">
      {codes.map((code) => (
        <span key={code} className="font-mono text-sm">
          {code}
        </span>
      ))}
    </div>
  );
}
