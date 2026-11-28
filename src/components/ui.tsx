import type { ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Page({
  title,
  children,
  actions,
}: {
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 p-4 pb-28">
      <header className="flex items-start justify-between gap-3">
        <h1 className="text-xl font-semibold">{title}</h1>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function Card({
  children,
  className = "",
  ...props
}: { children: React.ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...props} className={`rounded-xl border border-border bg-surface p-4 ${className}`}>
      {children}
    </div>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <label className="mb-1 block text-sm text-muted">{children}</label>;
}

const fieldClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldClass} ${props.className ?? ""}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldClass} ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${fieldClass} ${props.className ?? ""}`} />;
}

export function Button({
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" }) {
  const styles = {
    primary: "bg-accent text-accent-fg",
    secondary: "border border-border bg-surface text-foreground",
    danger: "bg-danger text-accent-fg",
  }[variant];
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-medium disabled:opacity-50 ${styles} ${props.className ?? ""}`}
    />
  );
}

export function Badge({
  children,
  tone = "muted",
}: {
  children: React.ReactNode;
  tone?: "muted" | "warn" | "danger" | "accent";
}) {
  const styles = {
    muted: "bg-background text-muted",
    warn: "bg-background text-warn",
    danger: "bg-background text-danger",
    accent: "bg-background text-accent",
  }[tone];
  return (
    <span className={`inline-flex rounded-full border border-border px-2 py-0.5 text-xs ${styles}`}>
      {children}
    </span>
  );
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}
