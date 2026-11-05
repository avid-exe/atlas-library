export function LogoMark({ className = 'size-7' }: { className?: string }) {
  return <span aria-hidden="true" className={`logo-mark inline-block shrink-0 text-foreground ${className}`} />;
}
