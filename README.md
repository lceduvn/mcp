# LC Edu MCP Tools

Kho phân phối chính thức các công cụ **Model Context Protocol (MCP)** của hệ sinh thái **LC Edu** (https://lceduvn.web.app).

Mỗi công cụ MCP nằm trong một thư mục riêng `<tên-công-cụ>/`, chứa:
- `<tên-công-cụ>-share.zip` — gói thin client không chứa khóa bí mật hay dữ liệu hệ thống.
- `install.ps1` — script cài đặt 1 dòng cho Windows (PowerShell).
- `install.sh` — script cài đặt 1 dòng cho macOS / Linux (curl/bash).
- Tài liệu hướng dẫn sử dụng cho người dùng và AI Agent.

## Danh sách công cụ
| Công cụ | Thư mục | Tiền tố PAT | Trang quản lý PAT |
| :--- | :--- | :--- | :--- |
| MCP Tạo & Quản lý Đề thi | `lcedu-exam-mcp/` | `LC-Exam.` | https://lceduvn.web.app/teacher/exam/tokens |

## Cài đặt nhanh `lcedu-exam-mcp`
- **Windows (PowerShell)**:
  ```powershell
  irm https://raw.githubusercontent.com/lceduvn/mcp/main/lcedu-exam-mcp/install.ps1 | iex
  ```
- **macOS / Linux (curl)**:
  ```bash
  curl -fsSL https://raw.githubusercontent.com/lceduvn/mcp/main/lcedu-exam-mcp/install.sh | bash
  ```
