import type { UserRole } from '@/lib/types';

export interface NavItem {
  href: string;
  label: string;
  roles: UserRole[];
  disabled?: boolean;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

const ALL: UserRole[] = ['ADMIN', 'FACULTY', 'PROCTOR', 'STUDENT'];

export const NAV_SECTIONS: NavSection[] = [
  {
    items: [{ href: '/dashboard', label: 'Dashboard', roles: ALL }],
  },
  {
    title: 'Account',
    items: [{ href: '/profile', label: 'My Profile', roles: ALL }],
  },
  {
    title: 'Administration',
    items: [
      { href: '/admin/users', label: 'Users', roles: ['ADMIN'] },
      { href: '/admin/settings', label: 'Settings', roles: ['ADMIN'] },
      { href: '/admin/audit', label: 'Audit Log', roles: ['ADMIN'] },
    ],
  },
  {
    title: 'Coming soon',
    items: [
      { href: '#', label: 'Courses', roles: ALL, disabled: true },
      { href: '#', label: 'Exams', roles: ALL, disabled: true },
      {
        href: '#',
        label: 'Monitoring',
        roles: ['ADMIN', 'FACULTY', 'PROCTOR'],
        disabled: true,
      },
      {
        href: '#',
        label: 'Reports',
        roles: ['ADMIN', 'FACULTY'],
        disabled: true,
      },
      {
        href: '#',
        label: 'Canvas Integration',
        roles: ['ADMIN'],
        disabled: true,
      },
    ],
  },
];
