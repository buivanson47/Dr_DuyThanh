/** Nhật ký chỉ gồm thao tác thay đổi dữ liệu. Các route ghi này chỉ là xem, hỏi đáp hoặc đăng xuất nên không vào nhật ký. */
export const UNLOGGED_ROUTES = new Set([
  'POST auth/logout', 'DELETE auth/sessions/:id', 'POST knowledge/ask', 'POST ai/script/chat',
  'POST customer/notifications/:id/:action', 'POST customer/promotions/:id/read',
]);

/** Dòng xem, mở, đăng nhập, đăng xuất đã ghi trước đây. Bảng chỉ thêm nên không xoá được, trang nhật ký lọc bỏ. */
export const RETIRED_ACTIONS = [
  'auth.login', 'auth.login_failed', 'auth.logout', 'session.revoke_own', 'contact.read', 'encounter.read', 'appointment.read', 'episode.read',
  'knowledge.file_read', 'knowledge.ask', 'ai.script_chat', 'customer.notification', 'customer.promotion_read',
];

/** Thao tác không tự ghi nhật ký trong nghiệp vụ: ActivityLogInterceptor đặt tên theo route. Route ghi chưa có ở đây vẫn được ghi, tên là chính route. */
export const ROUTE_ACTIONS: Record<string, string> = {
  'POST doctor/encounters/next': 'encounter.next',
  'POST crm/contacts/:id/activities': 'contact.activity',
  'POST knowledge/conversations/:id/delete': 'knowledge.conversation_delete',
  'POST schedule/appointments': 'appointment.create',
  'POST schedule/appointments/:id/change-request': 'appointment.change_requested',
  'POST customer/appointments/:id/confirm': 'appointment.customer_confirmed',
  'POST customer/appointments/:id/change': 'appointment.change_requested',
  'POST customer/appointments/:id/form': 'form.submit',
  'POST customer/consents': 'consent.change',
};

export const ACTION_LABELS: Record<string, string> = {
  'channel.create': 'Thêm kênh mạng xã hội', 'channel.update': 'Sửa kênh mạng xã hội', 'channel.sync': 'Đồng bộ kênh mạng xã hội', 'channel.unlink': 'Ngắt liên kết API kênh', 'channel.delete': 'Xóa kênh mạng xã hội',
  'appointment.cancel': 'Huỷ lịch hẹn', 'appointment.change_accepted': 'Duyệt đổi lịch', 'appointment.change_rejected': 'Từ chối đổi lịch', 'appointment.change_requested': 'Yêu cầu đổi lịch',
  'appointment.check_in': 'Check-in khách', 'appointment.confirm': 'Xác nhận lịch hẹn', 'appointment.create': 'Tạo lịch hẹn', 'appointment.customer_confirmed': 'Khách xác nhận lịch',
  'appointment.decline': 'Từ chối lịch hẹn', 'appointment.expired': 'Lịch hẹn hết hạn', 'appointment.no_show': 'Ghi khách không đến', 'appointment.request_public': 'Khách đặt lịch trên web',
  
  'auth.change_password': 'Đổi mật khẩu', 'auth.update_profile': 'Sửa thông tin cá nhân', 
  'careplan.publish': 'Công bố hướng dẫn chăm sóc', 'case.ack': 'Nhận case', 'case.create': 'Tạo case', 'case.resolve': 'Đóng case', 'case.transfer': 'Chuyển case',
  'checklist.clinical_review': 'Bác sĩ rà checklist', 'checklist.review': 'Rà checklist', 'consent.change': 'Đổi đồng ý nhận tin',
  'contact.activity': 'Ghi hoạt động khách', 'contact.create': 'Tạo hồ sơ khách', 'contact.export': 'Xuất dữ liệu khách', 'contact.hide': 'Ẩn hồ sơ khách', 'contact.import': 'Import khách', 'contact.merge': 'Gộp hồ sơ khách', 'contact.unhide': 'Hiện lại hồ sơ khách', 'contact.update': 'Sửa hồ sơ khách',
  'content.ai_draft': 'AI soạn nháp nội dung', 'content.edit': 'Sửa nội dung', 'content.publish': 'Công bố nội dung', 'content.clinical_review': 'Bác sĩ duyệt nội dung', 'content.ops_review': 'Vận hành duyệt nội dung', 'content.submit': 'Gửi duyệt nội dung',
  'customer.link_reject': 'Từ chối liên kết tài khoản khách', 'customer.link_revoke': 'Thu hồi liên kết tài khoản khách', 'customer.link_pending': 'Liên kết tài khoản khách chờ duyệt', 'customer.link_request': 'Khách yêu cầu liên kết hồ sơ', 'customer.link_verified': 'Xác minh liên kết tài khoản khách', 'customer.password_reset': 'Khách đặt lại mật khẩu', 'customer.profile_update': 'Khách sửa hồ sơ', 'customer.register': 'Khách đăng ký tài khoản', 'customer.reset_link': 'Cấp liên kết đặt lại mật khẩu',
  'encounter.accept': 'Nhận lần khám', 'encounter.complete': 'Hoàn tất lần khám', 'encounter.next': 'Gọi khách tiếp theo', 'encounter.reference': 'Gắn tham chiếu lần khám',
  'episode.create': 'Tạo kế hoạch dịch vụ', 'episode.decision': 'Quyết định kế hoạch dịch vụ', 'episode.plan_changed': 'Đổi kế hoạch dịch vụ', 'episode.requirement': 'Cập nhật yêu cầu kế hoạch', 'episode.service_completed': 'Hoàn tất dịch vụ',
  'form.submit': 'Gửi biểu mẫu', 'handover.ack': 'Nhận bàn giao', 'handover.create': 'Tạo bàn giao',
  'knowledge.conversation_delete': 'Xoá hội thoại hỏi đáp', 'knowledge.edit': 'Sửa tài liệu', 'knowledge.effective': 'Tài liệu có hiệu lực', 'knowledge.index_failed': 'Lập chỉ mục tài liệu lỗi', 'knowledge.retry': 'Chạy lại lập chỉ mục', 'knowledge.upload': 'Tải lên tài liệu', 'knowledge.withdraw': 'Gỡ tài liệu',
  'link.issue': 'Cấp liên kết cho khách',
  'opportunity.assign': 'Phân cơ hội', 'opportunity.create': 'Tạo cơ hội', 'opportunity.transition': 'Chuyển bước cơ hội', 'payment.receive': 'Ghi thu tiền', 'price.create': 'Tạo bảng giá',
  'promotion.cancel': 'Huỷ khuyến mại', 'promotion.create': 'Tạo khuyến mại', 'promotion.edit': 'Sửa khuyến mại', 'promotion.expired': 'Khuyến mại hết hạn', 'promotion.flag': 'Bật/tắt khuyến mại', 'promotion.clinical_review': 'Bác sĩ duyệt khuyến mại', 'promotion.ops_review': 'Vận hành duyệt khuyến mại', 'promotion.schedule': 'Lên lịch khuyến mại', 'promotion.sent': 'Đã gửi khuyến mại', 'promotion.submit': 'Gửi duyệt khuyến mại',
  'quote.create': 'Tạo báo giá', 'quote.approve': 'Duyệt báo giá', 'quote.reject': 'Từ chối báo giá', 'recall.close': 'Đóng tái khám', 'recall.outcome': 'Ghi kết quả tái khám', 'reconciliation.close': 'Đóng đối soát', 'reconciliation.submit': 'Gửi đối soát',
  'refund.approve': 'Duyệt hoàn tiền', 'refund.reject': 'Từ chối hoàn tiền', 'refund.request': 'Yêu cầu hoàn tiền', 'refund.settle': 'Ghi đã hoàn tiền',
  'resource.availability': 'Sửa lịch làm việc nguồn lực', 'resource.create': 'Tạo nguồn lực', 'resource.time_off': 'Khoá lịch nguồn lực', 'resource.time_off_delete': 'Bỏ ngày nghỉ nguồn lực', 'service.category_rename': 'Đổi tên nghiệp vụ dịch vụ', 'service.create': 'Tạo dịch vụ', 'service.update': 'Sửa dịch vụ',
  'session.revoke': 'Thu hồi phiên đăng nhập',
  'staff.access_change': 'Đổi quyền nhân sự', 'staff.create': 'Tạo tài khoản nhân sự', 'staff.delete': 'Xóa tài khoản nhân sự', 'staff.update': 'Sửa thông tin nhân sự', 'staff.lock': 'Khoá tài khoản nhân sự', 'staff.reset_password': 'Đặt lại mật khẩu nhân sự', 'staff.unlock': 'Mở khoá tài khoản nhân sự',
  'task.claim': 'Nhận việc', 'task.complete': 'Hoàn thành việc', 'task.create': 'Tạo việc', 'task.reassign': 'Chuyển việc', 'template.new_version': 'Tạo phiên bản biểu mẫu', 'template.publish': 'Công bố biểu mẫu',
  'ticket.update': 'Xử lý yêu cầu khách',
};

export const actionLabel = (action: string) => ACTION_LABELS[action] ?? (action.endsWith('.delete') ? 'Xoá bản ghi' : action);
