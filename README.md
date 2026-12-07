# Website iMob (imob.vn)

Bản đồ dự án: cái gì nằm ở đâu, sửa việc gì thì mở file nào. Cập nhật 13/11/2026.

Từ 13/11/2026 website có **hai mục**: Hỏi đáp AI cho địa phương (trang chủ) và
Về chúng tôi (trang chủ cũ chuyển sang). Giao diện theo bản công ty chốt; màu
là bảng "Bản địa" (`ban-dia`).

> **Người mới tiếp nhận:** đọc [docs/BAN-GIAO-GIAI-DOAN-3.md](docs/BAN-GIAO-GIAI-DOAN-3.md) trước: việc đang làm, việc cần làm, các nguyên tắc phải giữ.

Website chạy thật tại **https://imob.vn** trên máy chủ **103.170.123.171** (gọi tắt `ssh imob`;
chuyển từ máy CMC 162.4.8.113 ngày 07/12/2026). Gồm ba phần:

| Phần | Thư mục | Là gì |
|---|---|---|
| Website | `src/`, `public/`, `index.html` | React + Vite + Tailwind. Build ra thư mục `dist/` |
| API | `chatbot-python/` | Python (FastAPI) + PostgreSQL: trang quản trị, bài viết, tài khoản, form liên hệ, bot cũ |
| Triển khai | `trien-khai/` | Cấu hình nginx, script đưa bản mới lên máy chủ |

Khung chat trên website **không** nằm trong dự án này: đó là khung chat của nền
tảng iMob CMS (https://chatbot.imob.vn), website chỉ chèn vào.

## Thư mục gốc

```
src/              mã website (xem bảng bên dưới)
public/           ảnh, logo, robots.txt — chép nguyên sang dist/ khi build
chatbot-python/   API Python (có README riêng)
trien-khai/       nginx + script triển khai (có README riêng)
trang-demo/       trang tĩnh https://demo.imob.vn (bot Demo + VR360 bảo tàng)
scripts/          script kiểm tra, chạy bằng npm (xem "Lệnh thường dùng")
```

`New folder/` (tài liệu gốc của công ty) bị `.gitignore` chặn, **không bao giờ**
được đẩy lên GitHub. Nên để hẳn ra ngoài thư mục dự án.

## Sửa trang nào thì mở file nào

| Trang | Đường dẫn | File chính | Dữ liệu |
|---|---|---|---|
| Trang chủ = Hỏi đáp AI | `/` | `pages/HomePage.jsx` + các khối trong `sections/hoi-dap/` | `data/diaPhuong.json` (địa phương, số liệu, câu gợi ý) |
| Trang chat cả màn hình | `/hoi-dap/:diaPhuong` (vd `/hoi-dap/yen-tu?hoi=câu hỏi`) | `pages/HoiDapPage.jsx` + `sections/hoi-dap/KhungChatCaTrang.jsx` | `data/diaPhuong.json` (có toạ độ), thời tiết: `services/thoiTietService.js` (Open-Meteo) |
| Về chúng tôi (trang chủ cũ) | `/ve-chung-toi` | `pages/VeChungToiPage.jsx` + các khối trong `sections/` | `data/hero.json`, `about.json`, `doiTac.json`, `services.json` |
| Trang dịch vụ | `/zalo-miniapp`, `/software-hardware`, `/digital-transformation`, `/tro-ly-ai-dia-phuong`, `/robot`, `/vr360` | `pages/*Page.jsx` + `components/service/` | `data/servicePages.json` |
| Tour VR360 | `/tour-360` | `pages/TourVr360Page.jsx` | `data/tourVr360.json` |
| Tin tức (gộp tin công ty + câu chuyện khách hàng, có trên menu) | `/tin-tuc`, `/tin-tuc?muc=tin-cong-ty`, `/cau-chuyen`; bài: `/tin-tuc/:bai`, `/cau-chuyen/:bai` | `pages/TinTucPage.jsx`, `BaiVietPage.jsx` | từ API (`services/baiVietService.js`), soạn ở `/admin` → Bài viết |
| Quản trị nội dung | `/admin` | `pages/AdminPage.jsx` + `components/admin/` | từ API (`services/adminService.js`) |
| Pháp lý | `/privacy-policy`, `/terms-of-service` | `pages/LegalPage.jsx` | `data/legalPages.json` |
| Bảng mẫu giao diện (nội bộ) | `/ui-kit` | `pages/UiKitPage.jsx` | |

Thẻ **Trợ lý AI địa phương** trên trang Về chúng tôi được khai báo trong
`src/data/services.json`; nội dung trang riêng nằm ở mục `local-ai` trong
`src/data/servicePages.json`, còn route được nối trong `src/App.jsx`.
Trang này (`/tro-ly-ai-dia-phuong`) KHÔNG dùng khuôn trang dịch vụ chung mà có
khối riêng theo ảnh mẫu công ty gửi: `src/sections/tro-ly/KhoiTroLy.jsx`
(Thực trạng, Giải pháp, Đối tượng phục vụ, Quy trình 5 bước), cuối trang là form
Đăng ký cho địa phương.

Dùng chung cho mọi trang:

| Việc | File |
|---|---|
| Khai báo các trang (router) | `src/App.jsx` |
| Thanh menu, chân trang | `components/layout/`, mục menu + nút "Đăng ký cho địa phương" trong `utils/constants.js` |
| Nút "Hỏi ngay" gửi câu hỏi vào khung chat | `utils/chatBus.js` → `components/chatbot/ChatbotNenTang.jsx` (`guiCauHoi`) |
| Form "Đăng ký cho địa phương" | `sections/hoi-dap/DangKyDiaPhuong.jsx` → `POST /api/dang-ky-dia-phuong` (`chatbot-python/api_lien_he.py`) |
| Khung chat nền tảng (khoá bot, công tắc) | `components/chatbot/botNenTang.js`, `ChatbotNenTang.jsx` |
| Bot cũ của website (đang ẩn, để dự phòng) | `components/chatbot/ChatWidget.jsx`…, `services/chatBrain.js`, `data/kienThuc.json` |
| Nút, thẻ, logo… dùng lại | `components/ui/` |
| Màu sắc | `styles/index.css`, `styles/bangMau.css`, `data/bangMau.js` (tự sinh) |
| Chuyển hướng link cũ | `data/chuyenHuong.json` (xem bên dưới) |
| Thông tin công ty (tên, điện thoại…) | `data/company.json`, sửa được trong `/admin` |

## Lệnh thường dùng

```bash
npm run dev            # chạy website ở máy, http://localhost:5173
npm run build          # build ra dist/ (tự kiểm tra bảng chuyển hướng trước)
npm run lint           # soát lỗi mã

npm run chuyenhuong    # sinh lại file nginx từ data/chuyenHuong.json
npm run bangmau        # kiểm tra tương phản rồi sinh lại data/bangMau.js
npm run test:chat      # thử bot cũ với bộ câu hỏi data/chatTestQuestions.json
npm run test:chat:flow # thử bot cũ theo hội thoại nhiều lượt
npm run test:congty    # bot cũ có đọc đúng thông tin công ty không
npm run test:doitac    # biểu tượng đối tác ở trang chủ và /admin có khớp không
```

## Đưa bản mới lên imob.vn

```bash
git push
ssh imob "bash /var/www/imob/trien-khai.sh"
```

Script tự chạy kiểm tra, build, đổi sang bản mới; hỏng bước nào thì tự quay về
bản cũ. Chi tiết: `trien-khai/README.md`.

**Máy imob dùng chung với phần mềm khác** (quản lý thuê đất, chạy trong Docker).
Cổng 80 do gateway Docker của phần mềm đó giữ; imob chỉ thêm một file riêng
`/opt/gateway/conf.d/zz-imob-vn.conf` để chuyển `http://imob.vn` sang https
(và cho Let's Encrypt gia hạn). nginx của imob chỉ nghe cổng 443. Không sửa
các container hay file khác của phần mềm kia. Máy chỉ 1 nhân, 1,4 GB RAM:
một lần triển khai mất khoảng 10 phút.

`chatbot.imob.vn`, `cms.imob.vn`, `demo.imob.vn` vẫn ở máy CMC (`ssh chung`).

## Tài khoản thành viên (đã gỡ khỏi website)

Đăng ký, đăng nhập, hồ sơ thành viên đã gỡ khỏi website ngày 12/11/2026. Ba link
cũ (`/dang-nhap`, `/dang-ky`, `/tai-khoan`) tự về trang chủ. API thành viên
trong `chatbot-python/` vẫn còn nguyên. Mã giao diện cũ và phần đang làm dở (xác
minh email, quên mật khẩu) nằm ở nhánh git `luu-tai-khoan-dang-do`.

## Chuyển hướng link cũ

Bảng duy nhất: `src/data/chuyenHuong.json`, **đang bật** từ 13/11/2026. Hiện chỉ
chuyển các link neo của trang chủ cũ (`imob.vn/#contact`, `/#about`…) sang đúng
khối trên `/ve-chung-toi`; phần này chạy trong web nên không cần sửa nginx. Các
trang dịch vụ và tin tức vẫn giữ (trang Về chúng tôi có link tới chúng). Muốn
chuyển cả đường dẫn thì thêm vào `duongDan`, chạy `npm run chuyenhuong`, rồi làm
theo hướng dẫn ở đầu `trien-khai/nginx-chuyen-huong.conf`.

## Những điều không được làm

- **Không** đưa khoá Gemini, mật khẩu hay file `.env` vào git: kho mã này công khai.
  (Khoá bot `imob_live_…` trong `botNenTang.js` thì vốn công khai, không sao.)
- **Không** sửa thẳng file trên máy chủ: lần triển khai sau sẽ ghi đè mất.
- Trong cấu hình nginx, **không** `include` một file có thể vắng mặt mà thiếu dấu
  `*`, và **không** ghi tên miền trong `proxy_pass`: nginx không khởi động được
  là sập mọi trang trên máy chủ (đã xảy ra 04/11/2026).
