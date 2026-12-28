import type { JSX, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { title?: string };

function Svg({ title, children, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} {...props}>
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export function IconDashboard(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.4" />
      <rect x="13.5" y="3.5" width="7" height="4.5" rx="1.4" />
      <rect x="13.5" y="10.5" width="7" height="10" rx="1.4" />
      <rect x="3.5" y="13" width="7" height="7.5" rx="1.4" />
    </Svg>
  );
}

export function IconPeople(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19c.6-3 2.7-4.5 5.5-4.5S14 16 14.5 19" />
      <circle cx="17" cy="9" r="2.3" />
      <path d="M16 14.6c2.2.3 3.8 1.6 4.4 4.4" />
    </Svg>
  );
}

export function IconClock(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4.2l2.6 1.6" />
    </Svg>
  );
}

export function IconClipboard(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="6" y="5" width="12" height="15" rx="2" />
      <path d="M9 5.2V4.4A1.4 1.4 0 0 1 10.4 3h3.2A1.4 1.4 0 0 1 15 4.4v.8" />
      <path d="M9 11h6M9 14.5h4" />
    </Svg>
  );
}

export function IconBuilding(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 20V7.5L12 4l8 3.5V20" />
      <path d="M9 20v-6h6v6" />
      <path d="M9 10h.01M15 10h.01M9 13.5h.01M15 13.5h.01" />
    </Svg>
  );
}

export function IconShield(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.5 5 6.2v5.3c0 4.2 2.8 7.3 7 8.9 4.2-1.6 7-4.7 7-8.9V6.2L12 3.5Z" />
      <path d="m9 12 2 2 4-4" />
    </Svg>
  );
}

export function IconBook(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v16H7.5A2.5 2.5 0 0 0 5 21.5V5.5Z" />
      <path d="M5 18.5A2.5 2.5 0 0 1 7.5 16H19" />
    </Svg>
  );
}

export function IconUsers(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8" r="3" />
      <path d="M5 19c.8-3.2 3.2-5 7-5s6.2 1.8 7 5" />
    </Svg>
  );
}

export function IconSearch(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </Svg>
  );
}

export function IconAcademic(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m3 10 9-5 9 5-9 5-9-5Z" />
      <path d="M7 12.2v4.3c0 .8 2.2 2 5 2s5-1.2 5-2v-4.3" />
    </Svg>
  );
}

export function IconAlert(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 4 3.8 19h16.4L12 4Z" />
      <path d="M12 10v4M12 16.5h.01" />
    </Svg>
  );
}

export function IconFolder(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 7.5A2 2 0 0 1 5.5 5.5H10l2 2h6.5a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5Z" />
    </Svg>
  );
}

export function IconChart(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 19h16" />
      <path d="M7 16V10" />
      <path d="M12 16V6" />
      <path d="M17 16v-4" />
    </Svg>
  );
}

export function IconLock(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </Svg>
  );
}

export function IconCamera(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8.5h3l1.4-2h7.2L17 8.5h3A1.5 1.5 0 0 1 21.5 10v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5Z" />
      <circle cx="12" cy="13.5" r="3.2" />
    </Svg>
  );
}

export const NAV_ICONS: Record<string, (props: IconProps) => JSX.Element> = {
  "/app": IconDashboard,
  "/app/employees": IconPeople,
  "/app/check-in": IconClock,
  "/app/field-reports": IconClipboard,
  "/app/projects": IconBuilding,
  "/app/safety": IconShield,
  "/app/iipp": IconBook,
  "/app/tailgates": IconUsers,
  "/app/inspections": IconSearch,
  "/app/training": IconAcademic,
  "/app/incidents": IconAlert,
  "/app/documents": IconFolder,
  "/app/reports": IconChart,
  "/app/packets": IconChart,
  "/app/settings": IconLock,
  "/app/audit": IconLock,
  "/app/contractors": IconBuilding,
};
