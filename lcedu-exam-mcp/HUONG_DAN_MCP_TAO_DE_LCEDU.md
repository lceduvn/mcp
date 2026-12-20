# Hướng Dẫn Sử Dụng MCP Tạo Đề LC Edu (`lcedu-exam-mcp`) Cho Agent

Tài liệu này hướng dẫn AI Agent (Antigravity, Claude Desktop, Cursor, hoặc bất kỳ MCP client nào) kết nối và sử dụng **MCP Server `lcedu-exam-mcp`** để tạo, kiểm tra, cập nhật và xuất bản đề thi tương thích 100% với trang tạo đề [https://lceduvn.web.app/teacher/exam/taode](https://lceduvn.web.app/teacher/exam/taode) **mà không cần thao tác trực tiếp trên giao diện web**, giúp tránh bấm nhầm, mất dữ liệu hoặc lỗi đồng bộ.

---

## 1. Tổng Quan Kiến Trúc

- **Mã nguồn TypeScript**: `src/mcp/exam-server.ts`, `src/mcp/examTools.ts`, `src/mcp/firebaseAdmin.ts`
- **Bản build chạy trực tiếp (Node.js ESM, không cần cài thêm SDK ngoài)**: `mcp-dist/exam-server.mjs`
- **Giao thức**: Model Context Protocol (JSON-RPC 2.0 qua `stdio`, chuẩn `2024-11-05`)
- **Single Source of Truth**: Tái sử dụng trực tiếp engine `src/admin/edu/examContract.ts` (validate đề, vòng đời `draft -> published`, lọc đáp án phía học sinh, trộn đề xác định theo seed).
- **Lệnh build & chạy nhanh**:
  - Build: `npm run build:mcp`
  - Chạy server: `npm run mcp:exam`
  - Liệt kê tool từ CLI: `node mcp-dist/exam-server.mjs --list-tools`

---

## 2. Cấu Hình Kết Nối MCP Client

### 2.1. Xác thực bắt buộc bằng Mã truy cập cá nhân (`LC-Exam.<mã>`)
- **Tên gọi chuẩn kỹ thuật**: Đây là **Personal Access Token (PAT)** (tương tự `ghp_...` của GitHub, `sbp_...` của Supabase, hay `pat_...` của các nền tảng lớn), không phải API key công khai.
- **Bắt buộc**: Mọi công cụ MCP (`lcedu_*`) đều yêu cầu biến môi trường `LCEDU_EXAM_TOKEN` bắt đầu bằng **`LC-Exam.`** được tạo tại [https://lceduvn.web.app/teacher/exam/tokens](https://lceduvn.web.app/teacher/exam/tokens) (**chỉ dành cho tài khoản Giáo viên xác thực trở lên**).
- **Thu hồi tự động khi mất quyền**: Nếu tài khoản bị hạ xuống vai trò thấp hơn Giáo viên xác thực, toàn bộ PAT bị **thu hồi ngay lập tức**, MCP ngừng hoạt động, hệ thống gửi thông báo cá nhân và **xóa vĩnh viễn sau 24 giờ** nếu vai trò không được khôi phục.
- **Bảo mật**: Mã gốc chỉ hiển thị **đúng 1 lần** khi tạo. Hệ thống chỉ lưu **mã băm SHA-256** trong Firestore `exam_api_tokens`, hỗ trợ đặt tên gợi nhớ, giới hạn **quyền (`scopes`)**, đặt **thời gian hết hạn**, **thu hồi tức thì**, và tự động gán `creatorCodeId` / `creatorUid` / `creatorNdid` theo đúng chủ sở hữu của token.
- **Scopes hỗ trợ**:
  - `exam:read` — `lcedu_get_exam_schema`, `lcedu_get_exam`, `lcedu_list_exams`, `lcedu_preview_student_view`
  - `exam:draft` — `lcedu_validate_exam`, `lcedu_create_exam_draft`, `lcedu_update_exam`, `lcedu_append_questions`
  - `exam:publish` — `lcedu_publish_exam`, `lcedu_unpublish_exam`
  - `exam:delete_draft` — `lcedu_delete_exam_draft`

### 2.2. Xác thực Firebase Admin (cho tầng kết nối Firestore)
Server tự động tìm tệp xác thực theo thứ tự ưu tiên:
1. Biến môi trường `LCEDU_SERVICE_ACCOUNT_PATH`
2. Biến môi trường `GOOGLE_APPLICATION_CREDENTIALS`
3. Tệp `service-account.json` tại thư mục gốc dự án

### 2.3. Mẫu cấu hình JSON (`mcp_config.json`)
```json
{
  "mcpServers": {
    "lcedu-exam-mcp": {
      "command": "node",
      "args": ["d:/Project/WebSite/LCEdu/mcp-dist/exam-server.mjs"],
      "env": {
        "LCEDU_EXAM_TOKEN": "LC-Exam.<LAY_TAI_TRANG_/teacher/exam/tokens>",
        "LCEDU_SERVICE_ACCOUNT_PATH": "d:/Keys/service-account.json"
      }
    }
  }
}
```

### 2.4. Biến môi trường hỗ trợ
| Biến | Ý nghĩa |
| :--- | :--- |
| `LCEDU_EXAM_TOKEN` | **Bắt buộc.** Mã truy cập cá nhân (PAT) dạng `LC-Exam.<mã>` tạo tại `/teacher/exam/tokens`. |
| `LCEDU_SERVICE_ACCOUNT_PATH` | Đường dẫn tuyệt đối tới tệp service account JSON. |
| `GOOGLE_APPLICATION_CREDENTIALS` | Đường dẫn service account chuẩn của Google Cloud. |
| `LCEDU_DEFAULT_CODE_ID` | CodeID dự phòng khi token không có `ownerCodeId`. |
| `LCEDU_DEFAULT_LCID` | LCID thô dự phòng khi token không có `ownerNdid` (không tự thêm `@`). |

---

## 3. Quy Trình Chuẩn Bắt Buộc Khi Tạo Đề (Safety Workflow)

Agent **luôn** tuân thủ đúng 5 bước sau để tránh tạo đề lỗi hoặc xuất bản nhầm:

1. **Lấy đặc tả & danh mục**: Gọi `lcedu_get_exam_schema` để biết chính xác 10 dạng câu hỏi, mức độ nhận thức, khối/môn/loại đề đang dùng.
2. **Kiểm tra hợp lệ trước khi lưu**: Gọi `lcedu_validate_exam`. Nếu `valid: false`, sửa toàn bộ `errors` cho đến khi `errors` rỗng. Rà soát cả `warnings` và `stats.matrixWarnings`.
3. **Tạo bản nháp an toàn**: Gọi `lcedu_create_exam_draft` (mặc định luôn lưu `isDraft: true`, `status: "draft"`, `visibility: "private"`). Nên thử `dryRun: true` trước nếu đề phức tạp.
4. **Nối câu hỏi theo lô (nếu đề dài > 15 câu)**: Dùng `lcedu_append_questions` thêm từng nhóm 5–10 câu để tránh tràn token hoặc sai sót chỉ số.
5. **Mô phỏng & xuất bản**:
   - Gọi `lcedu_preview_student_view` để xác nhận đáp án/rubric đã được ẩn sạch phía học sinh.
   - Chỉ gọi `lcedu_publish_exam` khi giáo viên/người dùng xác nhận muốn đưa đề lên công khai.

> Sau khi tạo hoặc sửa, gửi lại cho người dùng liên kết trình soạn thảo đầy đủ:
> - Chính thức: `https://lceduvn.web.app/teacher/exam/<examId_viet_thuong>`
> - Thử nghiệm: `https://lcedu-vn.web.app/teacher/exam/<examId_viet_thuong>`

---

## 4. Danh Mục 11 Công Cụ MCP

| Tên công cụ | Ghi DB? | Chức năng chính |
| :--- | :---: | :--- |
| `lcedu_get_exam_schema` | Không | Lấy JSON Schema cho 10 dạng câu hỏi, 4 mức nhận thức GDPT 2018, `categories` (ưu tiên đọc từ Firestore nếu có). |
| `lcedu_validate_exam` | Không | Kiểm tra hợp lệ đề thi bằng `examContract.ts`, trả về `errors`, `warnings`, `stats` và `matrixWarnings`. |
| `lcedu_create_exam_draft` | Có (trừ `dryRun`) | Tạo đề mới ở trạng thái bản nháp riêng tư (`draft` / `private`). Chặn tự động nếu còn lỗi validation (trừ khi đặt `allowIncompleteDraft: true`). |
| `lcedu_update_exam` | Có (trừ `dryRun`) | Cập nhật theo kiểu gộp (merge), hỗ trợ sửa lẻ từng câu bằng `questionPatches` theo chỉ số 0-based. |
| `lcedu_append_questions` | Có (trừ `dryRun`) | Nối thêm câu hỏi vào cuối đề hiện có mà không động chạm câu cũ. |
| `lcedu_get_exam` | Không | Đọc đề thi theo mã đề. Hỗ trợ `includeQuestions: false` (tiết kiệm token) và `sanitizeForStudent: true`. |
| `lcedu_list_exams` | Không | Liệt kê đề thi dạng tóm tắt theo bộ lọc `creatorCodeId`, `status`, `subject`, `grade`, `limit` (tối đa 50). |
| `lcedu_publish_exam` | Có (trừ `dryRun`) | Chuyển trạng thái `draft -> published`. Bắt buộc đạt `valid: true` (0 errors). |
| `lcedu_unpublish_exam` | Có (trừ `dryRun`) | Đưa đề đang xuất bản về lại `draft` / `private` để sửa an toàn. |
| `lcedu_preview_student_view` | Không | Mô phỏng đề thi phía học sinh (xóa sạch đáp án/rubric/giải thích) và kiểm thử trộn đề theo `seed`. |
| `lcedu_delete_exam_draft` | Có | Xóa đề **chỉ khi là bản nháp** và `confirmExamId` khớp chính xác `examId`. |

### MCP Resources (chỉ đọc)
- `lcedu://exam/schema` — Đặc tả JSON cho 10 dạng câu hỏi & danh mục.
- `lcedu://exam/guide` — Toàn bộ nội dung tài liệu hướng dẫn này.

---

## 5. Đặc Tả Nhanh 10 Dạng Câu Hỏi

Tất cả câu hỏi đều hỗ trợ các trường tùy chọn: `points` (number), `cognitiveLevel` (`nhan_biet` | `thong_hieu` | `van_dung` | `van_dung_cao`), `explanation` (string, hỗ trợ Markdown + LaTeX `$...$`, `$$...$$`), `passageId`, `imageUrl`, `audioUrl`.

1. **`multiple`** (Trắc nghiệm 1 đáp án):
   - Bắt buộc: `question`, `options` (>= 2 chuỗi), `correct` (chỉ số 0-based: `0=A`, `1=B`, `2=C`, `3=D`).
2. **`truefalse`** (Đúng / Sai GDPT 2018):
   - Bắt buộc: `question`, `options` (các mệnh đề), `correctAnswers` (mảng boolean **cùng độ dài** với `options`).
3. **`short`** (Trả lời ngắn):
   - Bắt buộc: `question`, `correct` (chuỗi; hỗ trợ dấu `.` và `,`).
4. **`essay`** (Tự luận):
   - Bắt buộc: `question`. Nên có `rubric: [{ step, description, points }]` hoặc `correct` (hướng dẫn chấm).
5. **`matching`** (Nối cặp):
   - Bắt buộc: `question`, `pairs: [{ id, left, right }]` (>= 2 cặp).
6. **`cloze`** (Điền khuyết):
   - Bắt buộc: `question` (chứa `[1]`, `[2]`...), `blanks: [{ id, correct, options? }]`.
7. **`ordering`** (Sắp xếp thứ tự):
   - Bắt buộc: `question`, `items: [{ id, text }]` (>= 2 mục, lưu theo **đúng thứ tự chuẩn**).
8. **`multiselect`** (Chọn nhiều đáp án):
   - Bắt buộc: `question`, `options` (>= 2), `correct` (mảng chỉ số 0-based >= 1 phần tử).
9. **`grouping`** (Phân nhóm):
   - Bắt buộc: `question`, `categories: [{ id, name }]` (>= 2 nhóm), `items: [{ id, text, categoryId }]` (>= 1 mục).
10. **`error_identification`** (Tìm lỗi sai):
    - Bắt buộc: `question`, `underlines: [{ id, text, isError }]` (ít nhất 1 `isError: true`), `correctCorrection`.

---

## 6. Ví Dụ Gọi Tool Tạo Đề Nháp Chuẩn GDPT 2018

```json
{
  "name": "lcedu_create_exam_draft",
  "arguments": {
    "title": "Đề kiểm tra giữa kì I - Toán 12",
    "grade": "Lớp 12",
    "subject": "Toán",
    "examType": "Kiểm tra giữa kì",
    "matrixDuration": 45,
    "fullDuration": 60,
    "creatorCodeId": "0000",
    "creatorNdid": "lcedu",
    "examStructure": {
      "enabled": true,
      "counts": {
        "multiple": 1,
        "truefalse": 1,
        "short": 1,
        "essay": 0
      },
      "allowedModes": "both",
      "allowedSampling": "both",
      "shuffleQuestions": true,
      "shuffleOptions": true,
      "reviewPolicy": "after_close"
    },
    "questions": [
      {
        "type": "multiple",
        "question": "Đạo hàm của hàm số $y = x^3$ là:",
        "options": ["$3x^2$", "$x^2$", "$3x$", "$x^3$"],
        "correct": 0,
        "points": 0.25,
        "cognitiveLevel": "nhan_biet",
        "explanation": "Áp dụng công thức $(x^n)' = n x^{n-1}$."
      },
      {
        "type": "truefalse",
        "question": "Cho hàm số $f(x) = x^2 - 4$. Xét tính đúng sai của các mệnh đề sau:",
        "options": [
          "Hàm số có hai nghiệm phân biệt $x = \\pm 2$.",
          "Hàm số đạt cực đại tại $x = 0$."
        ],
        "correctAnswers": [true, false],
        "points": 1,
        "cognitiveLevel": "thong_hieu"
      },
      {
        "type": "short",
        "question": "Tính giá trị của $f(3)$ với $f(x) = 2x + 5$.",
        "correct": "11",
        "points": 0.5,
        "cognitiveLevel": "van_dung"
      }
    ]
  }
}
```

---

## 7. Quy Tắc Bắt Buộc & Xử Lý Lỗi Thường Gặp

1. **Không dùng dữ liệu giả**: Cấm tự sinh email ảo `@lcedu.vn` hoặc tạo đề mẫu rác vào kho công khai.
2. **Định danh chuẩn**: Lưu `creatorCodeId` theo CodeID (`users/{codeId}`), hiển thị `creatorNdid` giữ nguyên chuỗi gốc từ DB (không tự thêm `@`).
3. **Lỗi `"Chưa cấu hình Firebase Admin credentials"`**: Kiểm tra lại `LCEDU_SERVICE_ACCOUNT_PATH` hoặc đặt `service-account.json` ở thư mục gốc; dùng `dryRun: true` nếu chỉ cần kiểm tra payload.
4. **Lỗi `"Cập nhật bị chặn vì đề thi sau khi gộp có lỗi validation"`**: Đọc mảng `details.validation.errors`, sửa đúng trường `field` / `questionIndex` rồi gọi lại.
5. **Lỗi `"Từ chối xóa: đề đang ở trạng thái đã xuất bản"`**: Gọi `lcedu_unpublish_exam` trước nếu người dùng thực sự yêu cầu xóa.
6. **Không in log thừa ra `stdout`**: Khi mở rộng server MCP, mọi log debug bắt buộc ghi ra `process.stderr` để không làm hỏng luồng JSON-RPC 2.0 trên `stdout`.
