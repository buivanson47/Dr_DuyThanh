import { api } from '@/lib/api';

/** Phòng khám chỉ có một nguồn bệnh án, nên bác sĩ chỉ cần nhập mã. Chỉ lưu mã, không chép bệnh án (BR-043). */
export const saveRecordRef = (encounterId: string, recordRef: string, sourceSystem?: string | null) =>
  api.post(`/doctor/encounters/${encounterId}/reference`, { sourceSystem: sourceSystem ?? 'Nguồn được phòng khám phê duyệt', recordRef });

export const recordDialog = (ask: any, encounterId: string, reload: () => void, current?: { recordRef?: string | null; sourceSystem?: string | null }) => ask({
  title: 'Mã hồ sơ',
  fields: [{ key: 'recordRef', label: 'Mã hồ sơ', required: true, full: true, initial: current?.recordRef ?? '' }],
  onSubmit: async (v: any) => { await saveRecordRef(encounterId, v.recordRef, current?.sourceSystem); reload(); },
  success: 'Đã lưu mã hồ sơ',
});
