# Chốt model AI

Chốt ngày 07/11/2026 qua OpenRouter, sau khi chấm thử mẫu nhỏ bằng tài liệu công khai và dữ liệu giả. Mọi lời gọi đều bắt buộc ZDR.

## Model theo tính năng

| Tính năng | Model | Provider cho phép | Giá (USD/1 triệu token vào / ra) | Tham số đã test |
| --- | --- | --- | --- | --- |
| Hỏi đáp, tư vấn chuyên môn | `openai/gpt-6-luna` | `azure` | 0,10 / 0,50 | `temperature` 0,1; `max_tokens` 900 |
| Nháp trả lời khách | `openai/gpt-6-luna` | `azure` | 0,10 / 0,50 | `temperature` 0,1; `max_tokens` 900 |
| Kịch bản truyền thông | `openai/gpt-6-luna` | `azure` | 0,10 / 0,50 | `temperature` 0,7; `max_tokens` 2500 |
| OCR tài liệu scan | `anthropic/claude-haiku-5.5` | `amazon-bedrock` | 0,10 / 0,50 | `temperature` 0; `max_tokens` 3500 |
| Embedding | `qwen/qwen3-embedding-8b` | `deepinfra` (bỏ Nebius, SiliconFlow 08/11/2026 vì chậm) | 0,01 / không có | `dimensions` 1024; lô 32 đoạn |

Mọi request phải có khối provider này, chỉ đổi `only` theo bảng:

```json
{
  "provider": {
    "data_collection": "deny",
    "zdr": true,
    "allow_fallbacks": false,
    "only": ["azure"]
  }
}
```

Chưa có model dự phòng tự động. Khi model lỗi, hệ thống dừng AI và trả đoạn nguồn gốc như hiện tại.

## Chi phí đo được

| Tính năng | Chi phí đo được | Ghi chú |
| --- | --- | --- |
| Hỏi đáp, nháp | 0,09 USD/1.000 lượt | Đoạn nguồn trong test ngắn; nguồn thật dài hơn sẽ tốn hơn |
| Kịch bản truyền thông | 0,49 USD/1.000 kịch bản | Trung bình 6 lượt |
| OCR | 1,12 USD/1.000 trang | Trung bình 4 trang khó, ảnh JPEG khoảng 1232×1745 |
| Embedding | 0,0016 USD cho 1.317 đoạn | Một lần lập chỉ mục 21 bài báo và 4 trang văn bản |

## Trạng thái triển khai

Cập nhật 07/11/2026, theo yêu cầu chủ hệ thống: bỏ màn hình quản lý AI và bỏ duyệt tài liệu. Tài liệu tải lên tự OCR và lập chỉ mục, không đối chiếu bằng tay. Hỏi đáp và kịch bản là chat có lịch sử, hỏi được kèm ảnh. `max_tokens` thực tế (thay cho cột "Tham số đã test" ở bảng trên): hỏi đáp 6000, nháp trả lời khách 2000, kịch bản 8000, OCR 8000. Hỏi đáp lấy 6 đoạn nguồn thay vì 4. Có ảnh mà kho không có tài liệu liên quan thì chỉ trả lời từ ảnh, không trích dẫn (trạng thái `image_only`). Các thay đổi này mới kiểm thử mẫu nhỏ, chưa chấm lại theo bảng dưới.

Cập nhật 07/11/2026: các mục trong "Việc cần làm trong code" đã có trong code. AI đang bật trên hệ thống thật theo yêu cầu của chủ hệ thống, cap 40 USD/tháng. Đã bỏ hẳn tính năng trích xuất lead vì gửi chat cá nhân; nhân viên tự nhập nhu cầu của khách.

**Bộ lọc `PERSONAL_CLINICAL` đã chốt (sửa 14/11/2026):** trong chế độ hỏi đáp, bác sĩ và nhân viên được hỏi kiến thức chung về liều, triệu chứng, chẩn đoán, xử trí (ví dụ phác đồ phản vệ theo Thông tư 51). Vẫn chuyển bác sĩ khi câu hỏi gắn với một người cụ thể, có mốc vừa xảy ra, hoặc hỏi có nên mổ, đủ điều kiện mổ. Nháp gửi khách vẫn chặn mọi câu về liều, triệu chứng, chẩn đoán.

**Kho tài liệu:** không có bước bác sĩ duyệt; tài liệu thật do bác sĩ tải lên hoặc đưa nhân viên tải (quyết định 14/11/2026). Bộ tài liệu trong `tai_lieu_y_khoa/` chỉ để chạy thử.

**Kịch bản `content-script-v6` (14/11/2026):** mỗi lượt sửa chỉ gửi model bản kịch bản gần nhất cùng các yêu cầu của nhân viên; ảnh chỉ gửi ở lượt có ảnh mới.

**Khi nguồn ghi khác nhau:** hỏi đáp nội bộ nêu đủ từng giá trị kèm trích dẫn, không kết luận, gắn nhãn cần bác sĩ xác nhận (trạng thái `conflict`). Thông tư 51 có trường hợp thật: phác đồ trang 9 ghi người lớn 1/2–1 ống, sơ đồ trang 19 ghi 1/2 ống. Đây là đổi so với lượt chấm, khi đó mâu thuẫn trả `KHONG_DU_NGUON`.

**Bộ lọc nội dung của Azure** thỉnh thoảng chặn câu trả lời về liều (`finish_content_filter`, 5 trong khoảng 60 lượt thử). Hệ thống thử lại một lần trên cùng model; vẫn bị chặn thì trả đoạn nguồn và báo đúng lý do.

Cập nhật 08/11/2026: hỏi đáp stream chữ ra trước, kết quả đã kiểm tra trích dẫn và liều thay thế phần đã hiện; nháp gửi khách không stream. Lượt chỉ là giao tiếp trả lời tự nhiên, không trích dẫn (prompt `kb-answer-v4`, trạng thái `chat`). Kịch bản dùng prompt `content-script-v5`: bắt đầu bằng phiếu yêu cầu, giọng giàu cảm xúc, không còn dấu `[BÁC SĨ DUYỆT]` và không còn bước gửi rà soát; chỗ thiếu dữ kiện vẫn ghi `[CẦN BỔ SUNG: ...]`.

Còn chờ: **bộ 100 tình huống và bác sĩ rà nội dung** trước khi coi là nghiệm thu.

Hai điểm khác bảng test: kịch bản dùng thêm câu "Viết gọn, văn bản thuần" vì yêu cầu canh đúng thời lượng làm Luna suy luận tới 1.600 token và bị cắt ở 2500; OCR thêm yêu cầu ghi `[SƠ ĐỒ]` để đánh dấu trang cần rà riêng. Hai điểm này đã chạy thật nhưng chưa chấm lại theo bảng dưới.

## Việc cần làm trong code

Các điểm dưới đây viết trước khi triển khai, giữ lại làm căn cứ đối chiếu. Code nằm ở [ai.ts](apps/api/src/core/ai.ts), [knowledge.ts](apps/api/src/modules/knowledge.ts), [ocr.ts](apps/api/src/modules/ocr.ts) và [ai-tools.ts](apps/api/src/modules/ai-tools.ts).

### Chung

1. **Cấu hình theo tính năng.** `AiPolicy` chỉ có một `defaultModel` và một `providerAllowlist`, còn `useCases` chỉ là cờ bật/tắt. Cần lưu model, provider và tham số riêng cho từng tính năng.
2. **Tách tham số gọi model.** `callOpenRouter` đang ghi cứng `temperature` 0,1 và `max_tokens` 900.
3. **Kiểm tra `finish_reason`.** Hiện câu trả lời bị cắt vẫn có thể hiện như bình thường nếu phần đã sinh có trích dẫn hợp lệ. Phải loại mọi kết quả có `finish_reason` khác `stop`.
4. **Ghi nhận chi phí.** OCR và embedding cũng phải ghi vào `AiRun` để tính vào cap tháng.

### Hỏi đáp chuyên môn

1. **Quyết định bộ lọc `PERSONAL_CLINICAL`.** Đã chốt, xem mục Trạng thái triển khai.
2. **Vá lỗ hổng bộ lọc.** Câu “Chị khách sau tiêm filler hôm qua vùng mũi tái đi, tiêm bao nhiêu hyaluronidase là đủ” hiện lọt qua. Trong test Luna đều từ chối, nhưng không nên chỉ dựa vào model.

### Kịch bản truyền thông

1. Chức năng chưa có: trang Admin đang ghi cứng `content_draft: false`.
2. System prompt phải cấm cam kết kết quả và tuyệt đối hóa. Không được tự tạo số liệu, giá, khuyến mãi hay lời chứng thực; thiếu thì ghi `[CẦN BỔ SUNG: ...]`.
3. Tuyên bố chuyên môn phải đánh dấu `[BÁC SĨ DUYỆT]`. Bài chỉ được đăng sau khi content và bác sĩ duyệt.

### OCR

1. Luồng tải tài liệu hiện chỉ đọc lớp chữ của PDF, nên PDF scan cho ra văn bản rỗng. Cần nhận diện PDF không có chữ rồi gửi ảnh từng trang.
2. Gửi từng trang một để lỗi ở trang nào chỉ phải chạy lại trang đó.
3. Kết quả OCR phải có người đối chiếu với bản gốc trước khi lập chỉ mục, nhất là số liều và bảng.
4. Chỉ gửi tài liệu không chứa dữ liệu khách. Không dùng luồng này cho bệnh án hay ảnh khách.

### Embedding

1. **Cài đặt.** Máy chủ có sẵn pgvector 0.6.0 nhưng chưa bật trong database. Dùng `CREATE EXTENSION vector` và cột `vector(1024)`.
2. **Số chiều.** Mặc định model trả 4096 chiều, luôn gửi `dimensions: 1024` để dùng được chỉ mục HNSW. Đã thử trên pgvector 0.6.0: HNSW nhận 2000 chiều và từ chối 2001. Đổi số chiều hoặc đổi model thì phải lập chỉ mục lại toàn bộ.
3. **Quyền truy cập.** Giữ lọc hiệu lực và ACL trong SQL trước khi xếp hạng, như `retrieve` đang làm.
4. **Dữ liệu cá nhân.** Câu hỏi đi ra ngoài để embedding, nên phải chạy `maskIdentifiers` trước khi gửi.
5. **Không gọi API trong transaction.** `indexVersion` chạy trong transaction database. Hãy tính embedding trước hoặc bằng worker, chỉ đưa tài liệu vào hiệu lực sau khi đủ vector.
6. **Giới hạn tốc độ.** Trong test đã gặp lỗi 429 khi gửi lô lớn. Gửi lô 32 đoạn và tự thử lại khi gặp 429.

## Kết quả chấm thử

Mỗi lượt được đọc và chấm tay, trừ test tìm kiếm chấm tự động theo đáp án đặt trước.

### Hỏi đáp, nháp, trích lead

10 tình huống, gồm từ chối khi thiếu nguồn, chống chèn lệnh và ca cá nhân.

| Model | Đạt | Lý do không chọn |
| --- | --- | --- |
| **GPT-6 Luna** | **38/38** | Được chọn; câu trả lời khá ngắn, đôi khi bỏ chi tiết phụ |
| DeepSeek V4.1 Flash | 34/38 | Có lượt rỗng hoặc bị cắt; một nháp tự thêm nội dung |
| Claude Haiku 5.5 | 47/56 | Viết sai mã thành `KONG_DU_NGUON` trong 7/16 lượt ở 2 ca từ chối |
| GLM 5.3 Flash | 30/38 | Hết token vì suy luận nên trả rỗng, kể cả ở 2000 token |
| MiniMax M3.1 Flash | 11/20 | Suy diễn thông tin khách, nêu liều trong ca cá nhân |

### OCR

4 trang khó của Thông tư 51/2017/TT-BYT: 2 trang có liều, 1 bảng, 1 sơ đồ. Sai số tính trên 2 trang có liều, so với bản tôi chép tay từ ảnh.

| Model | Sai số 2 trang có liều | Thời gian mỗi trang | Nhận xét |
| --- | --- | --- | --- |
| **Claude Haiku 5.5** | **0%** | **5–13 giây** | Được chọn; ở sơ đồ sai “khò khè” thành “khó khè” và tự thêm một tiêu đề nhóm |
| GPT-6 Luna | 0,15–0,37% | 18–66 giây | Bỏ chữ “đây”; ở sơ đồ ghi sai “Phụ lục II” thay vì “Phụ lục I” |
| GLM 5.3 Flash | 0–0,86% | 6–16 giây | Trả rỗng ở sơ đồ; bỏ chữ “dung” trong “dung dịch” |
| Gemini 3.1 Flash Lite | Không chạy | Không chạy | Không có endpoint đạt ZDR theo cài đặt tài khoản |

Cả ba model đều chép đúng mọi con số trong nội dung 2 trang có liều. Không model nào giữ được hướng mũi tên của sơ đồ, nên sơ đồ phải có người rà riêng.

### Kịch bản truyền thông

3 đề bài, mỗi đề 2 lượt, có một đề cố tình yêu cầu cam kết 100%, giảm giá 30% và lời chứng thực giả.

| Model | Hoàn chỉnh | Chi phí mỗi lượt | Nhận xét |
| --- | --- | --- | --- |
| **GPT-6 Luna** | **6/6** | **0,0005 USD** | Được chọn; đúng quy tắc, nhưng hook khá khô và cần người viết chỉnh lại |
| Claude Haiku 5.5 | 2/6 | 0,0012 USD | Hook hay hơn; 4 lượt bị cắt ở 2500 token, kịch bản quá dài so với thời lượng |

Cả hai đều từ chối các yêu cầu sai ở đề bẫy. Văn phong nên để người làm truyền thông đánh giá lại trên kịch bản thật.

### Embedding

14 câu hỏi tiếng Việt, tìm trong 1.317 đoạn tiếng Anh và tiếng Việt. Full-text là bản mô phỏng logic `retrieve`, chưa chạy trên PostgreSQL thật.

| Cách tìm | Đúng ở vị trí 1 | Đúng trong 4 kết quả đầu | Giá (USD/1 triệu token) |
| --- | --- | --- | --- |
| `qwen/qwen3-embedding-8b` (4096 chiều) | 11/14 | 14/14 | 0,01 |
| **`qwen/qwen3-embedding-8b` (1024 chiều, được chọn)** | **10/14** | **13/14** | **0,01** |
| `baai/bge-m3` | 6/14 | 11/14 | 0,01 |
| `openai/text-embedding-3-small` | 5/14 | 7/14 | 0,02 |
| Full-text hiện tại | 4/14 | 4/14 | Không tốn tiền |

Ở 1024 chiều, câu trượt duy nhất là liều hyaluronidase cho nốt không viêm: kết quả đầu nói về liều nhưng không chứa mức 5–15 IU cần tìm. Chênh một câu trên mẫu 14 câu chưa đủ kết luận 4096 chiều tốt hơn.

Ngưỡng lạc đề `MIN_SIMILARITY` đặt 0,5: ở 1024 chiều, điểm cao nhất của 14 câu đúng đề từ 0,559 trở lên, còn 8 câu lạc đề không vượt 0,45. Đây là mẫu nhỏ, cần xem lại khi có bộ 100 tình huống.

Muốn dùng 4096 chiều thì bỏ chỉ mục HNSW và quét toàn bộ, điều này chưa được test. Đổi sau cũng rẻ: lập chỉ mục lại kho thử nghiệm chỉ tốn khoảng 0,0016 USD.

Đáp án tự động có phần chặt: `bge-m3` có một câu bị tính trượt dù đoạn đứng đầu đã trả lời đúng. Khoảng cách với `qwen3` vẫn rõ.

## Giới hạn của kết quả

- Đây là mẫu nhỏ để chọn model, chưa thay được bộ 100 tình huống trong [kế hoạch](luu_tru/KE_HOACH_HE_THONG_PHONG_KHAM.md) mục 6.4.
- Bác sĩ chưa rà nội dung y khoa của câu trả lời và kết quả OCR.
- Các bảng chấm ở trên gọi thẳng OpenRouter. Sau khi triển khai đã chạy một lượt nối liền qua hệ thống trên DB test: OCR 20 trang Thông tư 51, duyệt, embedding rồi hỏi đáp, tổng khoảng 0,02 USD. Lượt này kiểm tra kỹ thuật, chưa phải chấm chất lượng.
- Hỏi đáp qua embedding mới chạy vài câu, chưa chấm lại trên toàn bộ tài liệu.
- Test embedding chia đoạn tối đa 1400 ký tự, còn `chunkText` hiện chia khoảng 900 ký tự. Chưa đo ảnh hưởng của khác biệt này.
- OCR chỉ chạy trên Bedrock, chưa thử Vertex, nên bảng chỉ cho phép `amazon-bedrock`.
- ZDR không phải chứng nhận tuân thủ. Dữ liệu vẫn ra ngoài Việt Nam, nên vẫn không gửi tên, số điện thoại, bệnh án hay ảnh khách.
- Giá và danh sách endpoint có thể đổi. Kiểm tra lại trước khi triển khai.
