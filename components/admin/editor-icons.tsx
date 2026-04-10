type IconProps = {
  className?: string;
};

export function PagesIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 4h10.5A1.75 1.75 0 0 1 19 5.75v12.5A1.75 1.75 0 0 1 17.25 20H6.75A1.75 1.75 0 0 1 5 18.25V5.75A1.75 1.75 0 0 1 6.75 4Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 8.5h8M8 12h8M8 15.5h5" />
    </svg>
  );
}

export function LayersIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="m12 4 7 4-7 4-7-4 7-4Zm7 8-7 4-7-4m14 4-7 4-7-4" />
    </svg>
  );
}

export function AssetsIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.75A1.75 1.75 0 0 1 5.75 4h12.5A1.75 1.75 0 0 1 20 5.75v12.5A1.75 1.75 0 0 1 18.25 20H5.75A1.75 1.75 0 0 1 4 18.25V5.75Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m7.5 15.5 2.5-2.75 2.5 2 3.5-4.25 2.5 4.5M8 9a1.25 1.25 0 1 0 0-2.5A1.25 1.25 0 0 0 8 9Z" />
    </svg>
  );
}

export function CursorIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="m5 3 12 8-5 1.5L14 21l-3.5-2-2-6-3.5 1L5 3Z" />
    </svg>
  );
}

export function HandIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 11V5.75a1.75 1.75 0 1 1 3.5 0V9M13 9V4.75a1.75 1.75 0 1 1 3.5 0V11m-10.5.5V8.75a1.75 1.75 0 1 1 3.5 0V15m-1.8 5H14a4 4 0 0 0 3.77-2.66l1.15-3.19A3 3 0 0 0 16.1 10H15" />
    </svg>
  );
}

export function PlusIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function ExternalIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 5h6v6M10 14 19 5M19 13v5.25A1.75 1.75 0 0 1 17.25 20H5.75A1.75 1.75 0 0 1 4 18.25V6.75A1.75 1.75 0 0 1 5.75 5H11" />
    </svg>
  );
}

export function TrashIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 6.75h15M9.75 3.75h4.5m-7.5 3 1 11.25A1.75 1.75 0 0 0 9.49 20h5.02a1.75 1.75 0 0 0 1.74-1.5l1-11.25" />
    </svg>
  );
}

export function LogoutIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 8.25 19.5 12l-3.75 3.75M10.5 12h9M10 4H6.75A1.75 1.75 0 0 0 5 5.75v12.5A1.75 1.75 0 0 0 6.75 20H10" />
    </svg>
  );
}

export function DesktopIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.75A1.75 1.75 0 0 1 5.75 5h12.5A1.75 1.75 0 0 1 20 6.75v8.5A1.75 1.75 0 0 1 18.25 17H5.75A1.75 1.75 0 0 1 4 15.25v-8.5ZM9.5 20h5" />
    </svg>
  );
}

export function TabletIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <rect x="7" y="3.5" width="10" height="17" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.5 17.5h1" />
    </svg>
  );
}

export function MobileIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <rect x="8" y="3.5" width="8" height="17" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.5 17.5h1" />
    </svg>
  );
}

export function GripIcon({ className }: IconProps) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <circle cx="8" cy="7" r="1.5" />
      <circle cx="8" cy="12" r="1.5" />
      <circle cx="8" cy="17" r="1.5" />
      <circle cx="16" cy="7" r="1.5" />
      <circle cx="16" cy="12" r="1.5" />
      <circle cx="16" cy="17" r="1.5" />
    </svg>
  );
}
