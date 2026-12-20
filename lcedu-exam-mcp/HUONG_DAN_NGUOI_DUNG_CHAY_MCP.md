# Hướng Dẫn Người Dùng (Gửi Nguyên File `.zip` Cho AI Agent)

Bạn **không cần** tự giải nén hay tự gõ lệnh cài đặt. Chỉ cần đưa file **`lcedu-exam-mcp-share.zip`** (nằm cùng thư mục với file này) cho AI Agent (Antigravity, Claude Code, Cursor...) và gửi kèm câu lệnh dưới đây:

---

## Bước 1: Tạo Mã truy cập cá nhân (PAT) `LC-Exam.<mã>`
*(Chỉ tài khoản **Giáo viên xác thực** trở lên mới truy cập được tính năng này. Nếu mất quyền Giáo viên xác thực, toàn bộ PAT sẽ bị thu hồi ngay và xóa vĩnh viễn sau 24 giờ nếu không được khôi phục.)*

Truy cập [https://lceduvn.web.app/teacher/exam/tokens](https://lceduvn.web.app/teacher/exam/tokens) (hoặc bấm nút **Mã truy cập (PAT)** tại trang Tạo đề, Quản lý đề hoặc Cài đặt tài khoản):
1. Bấm **Tạo mã truy cập mới**.
2. Đặt **tên gợi nhớ** (ví dụ: `Antigravity máy cá nhân`, `Cursor phòng bộ môn`).
3. Chọn **thời gian hết hạn** (`7 ngày`, `30 ngày`, `90 ngày`, `1 năm`, `Không hết hạn` hoặc tự chọn ngày).
4. Chọn **quyền (`scopes`)**: mặc định nên bật `exam:read` và `exam:draft` (chỉ bật `exam:publish` hoặc `exam:delete_draft` khi thật sự cần).
5. **Sao chép ngay mã `LC-Exam.<mã>`** (mã chỉ hiện đúng 1 lần khi tạo).

---

## Bước 2: Copy-paste gửi cho Agent cùng file `.zip`

> Hãy tự giải nén tệp `lcedu-exam-mcp-share.zip`, đọc `lcedu-exam-mcp/AGENT_BOOTSTRAP.md` bên trong và tự thực hiện toàn bộ việc cài đặt, kiểm tra, cấu hình MCP `lcedu-exam-mcp` cho tôi với mã truy cập `LCEDU_EXAM_TOKEN` là: **`LC-Exam.<DÁN_MÃ_CỦA_BẠN>`**. Sau khi cài xong, báo lại trạng thái hoạt động và xác nhận bạn đã sẵn sàng tạo đề theo `HUONG_DAN_MCP_TAO_DE_LCEDU.md`.

*(Lưu ý: Gói `.zip` này **không cần** `service-account.json` và **không cần** `npm install` — chỉ cần Node.js >= 18 và mã `LC-Exam.<mã>` của bạn. Khi hệ thống nâng cấp tính năng tạo đề, công cụ sẽ tự cập nhật từ máy chủ mà không cần tải lại `.zip`. Tuyệt đối không chia sẻ mã `LC-Exam.` lên mạng công khai.)*

---

## Sau khi Agent cài xong, bạn có thể ra lệnh tạo đề ngay

> Hãy dùng MCP `lcedu-exam-mcp` tạo một **bản nháp đề thi** môn Toán lớp 12, thời gian 45 phút, gồm 4 câu trắc nghiệm, 2 câu Đúng/Sai và 2 câu trả lời ngắn. Bắt buộc validate đạt 0 lỗi rồi mới lưu nháp, chưa xuất bản công khai.

Nếu chỉ muốn chạy thử không ghi vào hệ thống: thêm chữ **`(dùng dryRun: true)`** ở cuối câu.

---

## Lưu ý nhanh khi gặp lỗi
- **Chưa có Node.js (>= 18)**: Cài bản LTS từ [https://nodejs.org](https://nodejs.org), sau đó bảo Agent chạy lại.
- **Chế độ ngoại tuyến**: Không có `service-account.json` thì Agent vẫn soạn đề, kiểm tra lỗi, kiểm tra ma trận GDPT 2018 và xem thử bản đề học sinh bình thường.
- **Cần mở đề trên web** (khi đã kết nối Firestore): dùng liên kết Agent trả về dạng `https://lceduvn.web.app/teacher/exam/<mã_đề_viết_thường>`.
