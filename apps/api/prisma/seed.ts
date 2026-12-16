/* Dữ liệu TỔNG HỢP để demo/kiểm thử. Không phải dữ liệu bệnh nhân hay chỉ số thực tế. Chạy: npm run seed (thêm --reset để xoá sạch). */
import { randomBytes } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { hashPassword } from '../src/core/auth';
import { prisma, nextCode } from '../src/core/db';
import { addDays, addMin, vnDay } from '../src/core/util';
import { Actor } from '../src/core/rbac';
import { AI_FEATURE_DEFAULTS } from '../src/core/ai';
import { indexVersion } from '../src/modules/knowledge';
import { DEFAULT_REQS } from '../src/modules/clinic';

const at = (day: string, hm: string) => new Date(`${day}T${hm}:00+07:00`);

async function reset() {
  const t: any[] = await prisma.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${t.map((x) => `"${x.tablename}"`).join(',')} RESTART IDENTITY CASCADE`);
}

export async function seed(opts: { credentialsFile?: string } = {}) {
  const pw = () => randomBytes(9).toString('base64url');
  const creds: Record<string, string> = {};
  const mk = async (username: string, fullName: string, code: string, role: 'ADMIN' | 'STAFF', isDoctor = false, scopeNote?: string, title?: string) => {
    const person = await prisma.person.create({ data: { code, fullName, title } });
    const p = pw(); creds[username] = p;
    return prisma.user.create({ data: { personId: person.id, username, passwordHash: await hashPassword(p), role, isDoctor, scopeNote } });
  };
  const doctor = await mk('bs.thanh', 'Hoàng Duy Thanh', 'BS-0001', 'ADMIN', true, 'Admin bác sĩ', 'Bác sĩ chuyên khoa I');
  const lan = await mk('lananh', 'Lan Anh', 'NV-0002', 'STAFF', false, 'Lễ tân, thu ngân');
  const phuong = await mk('minhphuong', 'Minh Phương', 'NV-0003', 'STAFF', false, 'Content');
  const huong = await mk('thuhuong', 'Thu Hương', 'NV-0004', 'STAFF', false, 'CSKH, điều dưỡng hỗ trợ');
  const mai = await mk('ngocmai', 'Ngọc Mai', 'AD-0001', 'ADMIN', false, 'Admin vận hành');

  const today = vnDay(); const tomorrow = vnDay(addDays(new Date(), 1));
  const drRes = await prisma.resource.create({ data: { kind: 'DOCTOR', name: 'BS. Hoàng Duy Thanh', userId: doctor.id } });
  const room1 = await prisma.resource.create({ data: { kind: 'ROOM', name: 'Phòng tư vấn 01' } });
  const room2 = await prisma.resource.create({ data: { kind: 'ROOM', name: 'Phòng tư vấn 02' } });
  for (const wd of [1, 2, 3, 4, 5, 6]) {
    await prisma.availability.createMany({ data: [{ resourceId: drRes.id, weekday: wd, startMin: 8 * 60, endMin: 12 * 60 }, { resourceId: drRes.id, weekday: wd, startMin: 13 * 60 + 30, endMin: 17 * 60 + 30 }] });
  }

  const since = addDays(new Date(), -30);
  const svc = async (code: string, name: string, category: string, apptType: any, durationMin: number, publicBooking: boolean, amount: number) => prisma.service.create({ data: { code, name, category, apptType, durationMin, publicBooking, prices: { create: { version: 1, amount: BigInt(amount), effectiveFrom: since } } } });
  const sBody = await svc('DM-001', 'Tư vấn tạo hình cơ thể', 'Tư vấn', 'CONSULT', 30, true, 300000);
  const sFace = await svc('DM-002', 'Tư vấn thẩm mỹ khuôn mặt', 'Tư vấn', 'CONSULT', 30, true, 300000);
  const sFollow = await svc('DM-003', 'Tái khám theo kế hoạch', 'Tái khám', 'FOLLOWUP', 30, true, 0);
  const sProc = await svc('DM-004', 'Dịch vụ theo kế hoạch được duyệt', 'Dịch vụ', 'SERVICE', 120, false, 3000000);

  const tpl = await prisma.formTemplate.create({ data: {
    code: 'INTAKE_CONSULT', version: 2, name: 'Thông tin hành chính trước tư vấn', status: 'effective', effectiveFrom: since,
    fields: [
      { key: 'fullName', label: 'Họ và tên người đến tư vấn', type: 'text', required: true },
      { key: 'birthYear', label: 'Năm sinh', type: 'text', required: false },
      { key: 'contactPref', label: 'Kênh liên hệ mong muốn', type: 'select', options: ['Điện thoại', 'Zalo', 'SMS'], required: true },
      { key: 'attendee', label: 'Người đi cùng/đại diện (nếu có)', type: 'text', required: false },
    ],
    checklist: [
      { key: 'identity', label: 'Định danh hành chính', hint: 'Đối chiếu tên và liên hệ', scope: 'ADMINISTRATIVE' },
      { key: 'self_report', label: 'Thông tin khách tự khai', hint: 'Bản khai chưa được rà', scope: 'ADMINISTRATIVE' },
      { key: 'contact_pref', label: 'Lựa chọn kênh liên hệ', hint: 'Cập nhật theo mong muốn của bạn', scope: 'ADMINISTRATIVE' },
      { key: 'clinical_review', label: 'Phần cần bác sĩ rà', hint: 'Nhân viên chỉ thấy trạng thái', scope: 'CLINICAL' },
    ],
  } });
  const items = tpl.checklist as any[];

  const contact = (name: string, phone: string | null, source: string, verification: any = 'unverified') => nextCode(prisma, 'KH').then((code) => prisma.contact.create({ data: { code, displayName: name, phone, phoneNorm: phone, firstSource: source, lastSource: source, verification } }));
  const consent = (contactId: string, marketing = false) => prisma.consent.createMany({ data: [{ contactId, purpose: 'data_processing', status: 'granted', textVersion: 'privacy-2026-11', collectedBy: 'seed' }, { contactId, purpose: 'marketing', status: marketing ? 'granted' : 'declined', textVersion: 'privacy-2026-11', collectedBy: 'seed' }] });
  const linh = await contact('Nguyễn Khánh Linh', '0900000218', 'Facebook', 'verified');
  const an = await contact('Trần Minh An', '0900000314', 'Giới thiệu', 'verified');
  const my = await contact('Lê Hà My', '0900000426', 'TikTok');
  const ha = await contact('Phạm Thu Hà', '0900000521', 'Hotline', 'verified');
  const noPhone = await contact('Khách Facebook chưa có số', null, 'Facebook');
  await prisma.channelIdentity.create({ data: { contactId: noPhone.id, platform: 'facebook', pageId: 'page-demo', externalId: 'psid-demo-001' } });
  const anh = await contact('Nguyễn Mai Anh', '0900000633', 'Website');
  for (const c of [linh, an, my, ha, anh]) await consent(c.id);

  const opp = async (contactId: string, need: string, source: string, status: any, serviceId: string | null, ownerId: string | null, nextAction: string, nextActionAt: Date) => {
    const o = await prisma.opportunity.create({ data: { code: await nextCode(prisma, 'CH'), contactId, need, source, status, serviceId, ownerId, nextAction, nextActionAt, createdAt: addDays(new Date(), -5) } });
    const path = ['new', 'consulting', 'won'];
    const idx = path.indexOf(status);
    for (let i = 0; i <= Math.max(idx, 0); i++) await prisma.opportunityEvent.create({ data: { opportunityId: o.id, fromStatus: i ? (path[i - 1] as any) : null, toStatus: path[i] as any, actorId: ownerId, at: addDays(new Date(), -5 + i * 0.5) } });
    return o;
  };
  const oLinh = await opp(linh.id, 'Tư vấn tạo hình', 'Facebook', 'consulting', sBody.id, lan.id, 'Đối chiếu sau tư vấn', at(today, '14:00'));
  await opp(linh.id, 'Nhu cầu chưa xác định', 'Facebook', 'consulting', null, lan.id, 'Liên hệ lại', at(tomorrow, '09:30'));
  const oAn = await opp(an.id, 'Tái khám', 'Giới thiệu', 'consulting', sFollow.id, lan.id, 'Theo dõi lịch', at(today, '11:00'));
  const oMy = await opp(my.id, 'Tư vấn thẩm mỹ', 'TikTok', 'consulting', sFace.id, lan.id, 'Xác nhận lịch', at(today, '10:15'));
  const oHa = await opp(ha.id, 'Tư vấn tái khám', 'Hotline', 'consulting', sFollow.id, huong.id, 'Gọi nhắc', at(today, '15:00'));
  await opp(noPhone.id, 'Hỏi quy trình tư vấn', 'Facebook', 'new', null, null, 'Liên hệ lần đầu', addMin(new Date(), 15));
  await opp(anh.id, 'Tư vấn khuôn mặt', 'Website', 'consulting', sFace.id, lan.id, 'Theo dõi lịch', at(today, '15:00'));

  await prisma.activity.createMany({ data: [
    { contactId: linh.id, opportunityId: oLinh.id, kind: 'intake', channel: 'Facebook', summary: 'Khách gửi nhu cầu tư vấn qua Facebook (ghi tay từ Business Suite)', actorId: lan.id, actorName: 'Lan Anh', at: addDays(new Date(), -5) },
    { contactId: linh.id, opportunityId: oLinh.id, kind: 'call', channel: 'Điện thoại', summary: 'Trao đổi quy trình tư vấn, khách chọn thời gian', outcome: 'contacted', actorId: lan.id, actorName: 'Lan Anh', at: addDays(new Date(), -4) },
    { contactId: my.id, opportunityId: oMy.id, kind: 'call', channel: 'Điện thoại', summary: 'Đã trao đổi quy trình tư vấn hành chính', outcome: 'contacted', actorId: lan.id, actorName: 'Lan Anh', at: addDays(new Date(), -1) },
  ] });

  // Lịch hôm nay/ngày mai
  const appt = async (c: any, oppId: string | null, type: any, serviceId: string, status: any, day: string, hm: string, roomId: string | null, withBooking = true) => {
    const start = at(day, hm); const end = addMin(start, 30);
    const a = await prisma.appointment.create({ data: { code: await nextCode(prisma, 'LH'), contactId: c.id, opportunityId: oppId, serviceId, type, status, startsAt: start, endsAt: end, doctorId: status === 'requested' ? null : drRes.id, roomId, site: status === 'requested' ? null : 'Cơ sở được phòng khám xác nhận', source: 'Dữ liệu mẫu', version: 2 } });
    await prisma.appointmentEvent.create({ data: { appointmentId: a.id, toStatus: status, version: 2, actorLabel: 'Dữ liệu mẫu' } });
    if (status !== 'requested' && withBooking) for (const r of [drRes.id, roomId].filter(Boolean) as string[]) await prisma.resourceBooking.create({ data: { appointmentId: a.id, resourceId: r, startsAt: start, endsAt: end } });
    if (status !== 'requested') await prisma.checklistItem.createMany({ data: items.map((i) => ({ appointmentId: a.id, key: i.key, label: i.label, hint: i.hint, scope: i.scope, templateVer: tpl.version })) });
    return a;
  };
  const aLinh = await appt(linh, oLinh.id, 'CONSULT', sBody.id, 'checked_in', today, '09:00', room1.id);
  await prisma.checklistItem.updateMany({ where: { appointmentId: aLinh.id, key: { in: ['identity', 'contact_pref'] } }, data: { status: 'verified', actorId: lan.id, actorName: 'Lan Anh', actedAt: new Date() } });
  await prisma.formSubmission.create({ data: { templateId: tpl.id, appointmentId: aLinh.id, contactId: linh.id, answers: { fullName: 'Nguyễn Khánh Linh', contactPref: 'Điện thoại' }, submittedVia: 'secure_link' } });
  await prisma.encounter.create({ data: { code: await nextCode(prisma, 'LK'), appointmentId: aLinh.id, contactId: linh.id, doctorId: doctor.id, checkedInBy: lan.id, checkedInAt: at(today, '08:52') } });
  const aAn = await appt(an, oAn.id, 'FOLLOWUP', sFollow.id, 'checked_in', today, '09:30', room2.id);
  await prisma.encounter.create({ data: { code: await nextCode(prisma, 'LK'), appointmentId: aAn.id, contactId: an.id, doctorId: doctor.id, checkedInBy: lan.id, checkedInAt: at(today, '09:20'), recordRef: 'HS-0314', sourceSystem: 'Nguồn được phòng khám phê duyệt', handoff: 'reference_added' } });
  const aMy = await appt(my, oMy.id, 'CONSULT', sFace.id, 'requested', tomorrow, '10:30', null);
  await prisma.task.create({ data: { code: await nextCode(prisma, 'CV'), kind: 'CONFIRM_APPOINTMENT', title: `Đối chiếu yêu cầu lịch ${aMy.code}`, contactId: my.id, opportunityId: oMy.id, appointmentId: aMy.id, status: 'open', dueAt: addMin(new Date(), 90) } });
  const aHa = await appt(ha, oHa.id, 'FOLLOWUP', sFollow.id, 'confirmed', tomorrow, '14:00', room1.id);
  const aAnh = await appt(anh, null, 'CONSULT', sFace.id, 'confirmed', tomorrow, '15:00', room2.id);
  await prisma.changeRequest.create({ data: { code: await nextCode(prisma, 'DL'), appointmentId: aAnh.id, proposedStart: at(tomorrow, '16:00'), note: 'Khách bận buổi chiều', requestedBy: 'Khách hàng' } });

  // Hôm qua để có lịch đã qua, hồ sơ thiếu & recall no-show
  const yest = vnDay(addDays(new Date(), -1));
  const aPast = await appt(an, null, 'CONSULT', sFollow.id, 'completed', yest, '10:00', null, false);
  const encPast = await prisma.encounter.create({ data: { code: await nextCode(prisma, 'LK'), appointmentId: aPast.id, contactId: an.id, doctorId: doctor.id, status: 'completed', checkedInAt: at(yest, '09:50'), startedAt: at(yest, '10:00'), completedAt: at(yest, '10:25') } });
  await prisma.task.create({ data: { code: await nextCode(prisma, 'CV'), kind: 'RECORD_MISSING', title: `Cập nhật kết quả/reference ${encPast.code}`, contactId: an.id, refType: 'encounter', refId: encPast.id, ownerId: doctor.id, status: 'assigned', dueAt: at(today, '17:00'), dedupKey: `encounter:${encPast.id}:record` } });

  const t = (kind: string, title: string, contactId: string, ownerId: string | null, dueAt: Date, extra: any = {}) => nextCode(prisma, 'CV').then((code) => prisma.task.create({ data: { code, kind, title, contactId, ownerId, status: ownerId ? 'assigned' : 'open', dueAt, ...extra } }));
  await t('PREP_REVIEW', 'Rà thông tin trước khám', linh.id, lan.id, at(today, '09:00'), { appointmentId: aLinh.id });
  await t('CARE_FOLLOWUP', 'Liên hệ xác nhận tái khám', an.id, lan.id, at(today, '09:30'));
  await t('FIRST_CONTACT', 'Liên hệ lần đầu', noPhone.id, null, addMin(new Date(), 15));

  // Đợt dịch vụ: đã cọc nhưng chưa clinical approve → chứng minh gate độc lập
  const ep = await prisma.serviceEpisode.create({ data: { code: 'DV-0426', contactId: my.id, serviceId: sProc.id, doctorId: doctor.id, site: 'Cơ sở theo phạm vi được duyệt', planRef: 'HS-0426 · Bản dự thảo', clinicalStatus: 'pending_clinical_review', requirements: DEFAULT_REQS.map((r) => (r.key === 'source' ? { ...r, status: 'verified', actor: 'BS. Hoàng Duy Thanh' } : r)) } });
  const epHa = await prisma.serviceEpisode.create({ data: { code: 'DV-0521', contactId: ha.id, serviceId: sProc.id, doctorId: doctor.id, site: 'Cơ sở liên kết', planRef: 'HS-0521', clinicalStatus: 'approved', approvedBy: doctor.id, approvedAt: addDays(new Date(), -10), approvedVersion: 1, status: 'completed', completedAt: addDays(new Date(), -7), completedBy: doctor.id, requirements: DEFAULT_REQS.map((r) => ({ ...r, status: 'verified' })) } });
  await prisma.serviceCompletion.create({ data: { episodeId: epHa.id, planVersion: 1, actorId: doctor.id, performedAt: addDays(new Date(), -7) } });
  await prisma.carePlan.create({ data: { episodeId: epHa.id, version: 1, approvedBy: doctor.id, released: true, followerId: huong.id, instruction: 'Hướng dẫn minh hoạ: phòng khám sẽ liên hệ theo kế hoạch bác sĩ. Nội dung thật do bác sĩ chốt theo từng ca.', steps: [{ key: 's1', title: 'Gọi theo dõi theo kế hoạch', offsetDays: 8 }] } });
  await prisma.task.create({ data: { code: await nextCode(prisma, 'CV'), kind: 'CARE_FOLLOWUP', title: 'Gọi theo dõi theo kế hoạch', contactId: ha.id, refType: 'episode', refId: epHa.id, ownerId: huong.id, status: 'assigned', dueAt: addDays(new Date(), 1), dedupKey: `care:${epHa.id}:v1:s1` } });
  await prisma.clinicalCase.create({ data: { code: 'CS-0521', contactId: ha.id, episodeId: epHa.id, summary: 'Khách đề nghị trao đổi thêm với bác sĩ sau dịch vụ (nội dung minh hoạ).', sourceRef: 'Ghi từ cuộc gọi', createdBy: huong.id, assigneeId: doctor.id, status: 'awaiting_ack' } });
  await prisma.recall.create({ data: { code: 'RC-0521', contactId: ha.id, episodeId: epHa.id, doctorId: doctor.id, ownerId: huong.id, dueAt: addDays(new Date(), 7), planRef: 'DV-0521 · Kế hoạch v1', nextAction: 'Điều phối lịch tái khám', appointmentId: aHa.id, status: 'booked' } });
  await prisma.recall.create({ data: { code: 'RC-0314', contactId: an.id, doctorId: doctor.id, ownerId: lan.id, dueAt: addDays(new Date(), -2), lastOutcome: 'no_show', nextAction: 'Liên hệ đặt lại tái khám', nextActionAt: at(today, '15:30'), planRef: 'Theo kế hoạch bác sĩ' } });

  // Tài chính
  const quote = await prisma.quote.create({ data: { code: 'BG-0218', contactId: linh.id, status: 'issued', subtotal: 3000000n, total: 3000000n, validUntil: addDays(new Date(), 30), createdBy: lan.id, createdByPerson: lan.personId, items: { create: [{ description: sProc.name, qty: 1, unitAmount: 3000000n, priceVersion: 1 }] } } });
  const pay = (contactId: string, kind: any, amount: bigint, method: string, reference: string | null, quoteId: string | null, receivedAt: Date) => nextCode(prisma, 'PT').then((code) => prisma.payment.create({ data: { code, idemKey: `seed-${code}`, contactId, kind, amount, method, reference, quoteId, receivedBy: lan.id, receivedAt } }));
  const p1 = await pay(linh.id, 'deposit', 1000000n, 'Chuyển khoản', 'CK-DEMO-0218', quote.id, addDays(new Date(), -1));
  await pay(an.id, 'payment', 3000000n, 'Tiền mặt', null, null, at(today, '08:30'));
  await pay(my.id, 'deposit', 1000000n, 'Chuyển khoản', 'CK-DEMO-0426', null, at(today, '08:45'));
  await prisma.ticket.create({ data: { code: 'YC-0012', contactId: linh.id, kind: 'payment_query', description: 'Tra cứu khoản cọc (minh hoạ)', reference: 'PT-0001', status: 'processing', ownerId: lan.id } });

  // Tri thức — SOP vận hành minh hoạ, không phải nội dung y khoa thật
  const actor = { userId: doctor.id, personId: doctor.personId, name: 'Hoàng Duy Thanh', role: 'ADMIN', isDoctor: true, sessionId: '', username: 'bs.thanh' } as Actor;
  const doc = async (code: string, title: string, topic: string, audience: any[], version: string, status: any, text: string) => {
    const d = await prisma.knowledgeDoc.upsert({ where: { code }, update: {}, create: { code, title, topic, audience } });
    const v = await prisma.knowledgeVersion.create({ data: { docId: d.id, version, status: status === 'effective' ? 'approved' : status, sourceNote: 'Tài liệu minh hoạ do đội triển khai soạn', rightsNote: 'Nội bộ, dữ liệu mẫu', uploadedBy: lan.id, pageCount: 1, extractedText: JSON.stringify([{ page: 1, text }]), reviewDueAt: addDays(new Date(), 180) } });
    if (status === 'effective') await prisma.$transaction((tx) => indexVersion(tx, actor, v.id));
    return v;
  };
  await doc('KT-001', '[Minh hoạ] Tiếp nhận trước tư vấn', 'Quy trình', ['STAFF', 'ADMIN'], '1.2', 'effective', 'Mục 2. Thông tin khách cần chuẩn bị\n\nTrước buổi tư vấn, khách chuẩn bị thông tin liên hệ, mục tiêu muốn trao đổi và các tài liệu mà phòng khám đã yêu cầu cho buổi hẹn. Thông tin khách tự khai sẽ được nhân viên đối chiếu khi đến.\n\nMục 3. Xác nhận lịch\n\nYêu cầu đặt lịch từ website chưa phải lịch đã xác nhận. Nhân viên kiểm tra thời gian của bác sĩ, phòng và liên hệ lại với khách. Lịch phẫu thuật không được đặt trực tiếp từ form.');
  await doc('KT-002', '[Minh hoạ] Hướng dẫn đã công bố', 'Quy trình', ['STAFF', 'ADMIN'], '1.0', 'effective', 'Mục 1. Trường hợp cần bác sĩ xác nhận\n\nCác hướng dẫn riêng theo trường hợp cần bác sĩ phụ trách xác nhận. Nhân viên không tự suy ra chỉ định hoặc lịch thực hiện từ câu trả lời mẫu. Khi khách hỏi về tình trạng cá nhân, chuyển bác sĩ phụ trách.');
  await doc('KT-003', '[Minh hoạ] Tài liệu chuyên môn nội bộ', 'Chuyên môn', ['ADMIN'], '1.0', 'effective', 'Mục 1. Phạm vi lưu hành\n\nTài liệu chỉ lưu hành trong nhóm bác sĩ, nhân viên không xem được nội dung bằng chatbot hoặc API.');

  await prisma.contentItem.create({ data: { code: 'ND-0048', title: 'Quy trình đặt tư vấn', channel: 'Video ngắn', goal: 'Thông tin quy trình', brief: 'Giải thích các bước đặt lịch, không nêu kết quả điều trị.', body: 'Mở đầu: "Bạn có thể gửi yêu cầu tư vấn vào thời gian phù hợp với mình."\nNội dung: chọn thời gian, chờ phòng khám xác nhận, chuẩn bị thông tin.\nLời kết: "Lịch được xác nhận sau khi phòng khám kiểm tra thời gian và nguồn lực."', sourceRefs: ['KT-001 v1.2'], status: 'pending_review', hasMedicalClaim: true, createdBy: phuong.id, versions: { create: { version: 1, body: 'Mở đầu: "Bạn có thể gửi yêu cầu tư vấn vào thời gian phù hợp với mình."\nNội dung: chọn thời gian, chờ phòng khám xác nhận, chuẩn bị thông tin.\nLời kết: "Lịch được xác nhận sau khi phòng khám kiểm tra thời gian và nguồn lực."', source: 'edit', createdBy: phuong.id } } } });

  await prisma.channel.createMany({ data: [
    { platform: 'facebook', name: 'Facebook · drduythanhhn', url: 'https://www.facebook.com/drduythanhhn' },
    { platform: 'tiktok', name: 'TikTok · Tài khoản bác sĩ' },
  ] });
  await prisma.moduleFlag.createMany({ data: [
    { key: 'waitlist', gateNote: 'P1: cần policy ưu tiên, hạn offer và giới hạn gửi (DEC-14).' },
    { key: 'materials', gateNote: 'P1: cần chốt nguồn vật tư chính và loại cần truy vết (DEC-15).' },
    { key: 'clinical_records', gateNote: 'P1: cần gate pháp lý, phạm vi hành nghề, quy trình ký (DEC-04, DEC-08).' },
    { key: 'meta_inbox', gateNote: 'Có điều kiện: cần PoC với tài khoản thật (DEC-10).' },
    { key: 'promotions', gateNote: 'Bật sau nhắc lịch: cần chốt thời điểm mở khuyến mại (DEC-03).' },
  ] });
  await prisma.aiPolicy.create({ data: { id: 1, enabled: true, monthlyCapUsd: 40 } }); // Mặc định bật theo yêu cầu chủ hệ thống; không có key thì vẫn không gọi model.
  await prisma.aiFeature.createMany({ data: AI_FEATURE_DEFAULTS });

  // Tài khoản khách mẫu, đã liên kết hồ sơ Nguyễn Khánh Linh.
  const custPw = pw(); creds['0900000218'] = custPw;
  const custPerson = await prisma.person.create({ data: { code: 'TK-0001', fullName: 'Nguyễn Khánh Linh' } });
  const custUser = await prisma.user.create({ data: { personId: custPerson.id, username: '0900000218', passwordHash: await hashPassword(custPw), role: 'CUSTOMER' } });
  const custAccount = await prisma.customerAccount.create({ data: { userId: custUser.id, phone: '0900000218', privacyVersion: 'privacy-2026-11' } });
  await prisma.customerLink.create({ data: { code: 'LK-TK-0001', accountId: custAccount.id, contactId: linh.id, status: 'verified', method: 'staff_check', evidence: 'Dữ liệu mẫu', decidedBy: lan.id, decidedAt: new Date() } });

  // Mã đặt tay ở trên: đẩy bộ đếm để mã tự sinh sau này không trùng.
  for (const [name, value] of Object.entries({ DM: 4, KT: 3, DV: 521, CS: 521, RC: 521, BG: 218, HT: 18, YC: 12, ND: 48, TK: 1, 'LK-TK': 1 })) {
    await prisma.$executeRaw`INSERT INTO "Sequence"(name, value) VALUES (${name}, ${value}) ON CONFLICT (name) DO UPDATE SET value = GREATEST("Sequence".value, ${value})`;
  }

  if (opts.credentialsFile) {
    mkdirSync(join(opts.credentialsFile, '..'), { recursive: true });
    writeFileSync(opts.credentialsFile, Object.entries(creds).map(([u, p]) => `${u}\t${p}`).join('\n') + '\n', { mode: 0o600 });
  }
  return { creds, ids: { custUser, custAccount, doctor, lan, phuong, huong, mai, drRes, room1, room2, sBody, sFace, sProc, ep, linh, an, my, ha, anh, aHa, aAnh, aMy, p1 } };
}

if (require.main === module) {
  (async () => {
    if (process.argv.includes('--reset')) await reset();
    else if (await prisma.user.count()) { console.log('DB đã có dữ liệu. Dùng --reset để xoá và tạo lại.'); return; }
    const file = join(__dirname, '../../../.data/seed-credentials.txt');
    await seed({ credentialsFile: file });
    console.log('Đã tạo dữ liệu mẫu. Tài khoản ở', file);
  })().finally(() => prisma.$disconnect());
}
export { reset };
