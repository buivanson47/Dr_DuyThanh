'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Head, Tabs } from '@/components/ui';
import { CrmTable, IntakeDialogButton } from '@/components/crm-list';
import { CustomerAccounts } from '@/components/customer-accounts';
import { canDo, useMe } from '@/components/shell';

function Crm() {
  const me = useMe(); const table = CrmTable({}); const sp = useSearchParams(); const [tab, setTab] = useState(sp.get('tab') === 'tai-khoan' ? 'tai-khoan' : 'list');
  const tabs = [{ key: 'list', label: 'Danh sách cơ hội' }, { key: 'tai-khoan', label: 'Tài khoản khách' }];
  return <>
    <Head title="Khách hàng">{canDo(me, 'crm.write') && <IntakeDialogButton reload={table.reload} />}</Head>
    <Tabs value={tab} onChange={setTab} tabs={tabs} />
    {tab === 'list' && table.node}
    {tab === 'tai-khoan' && <CustomerAccounts />}
  </>;
}

export default function Page() { return <Suspense fallback={<div className="loading">Đang tải…</div>}><Crm /></Suspense>; }
