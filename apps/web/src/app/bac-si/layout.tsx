import { StaffShell } from '@/components/shell';
export default function L({ children }: { children: React.ReactNode }) { return <StaffShell roles={['ADMIN']}>{children}</StaffShell>; }
