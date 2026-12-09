// ============================================================
// Hằng số toàn site.
//
// Thông tin công ty KHÔNG còn viết ở đây nữa — nó nằm trong
// data/company.json để CHATBOT cũng đọc được cùng một file (bot điền vào
// các chỗ {{cong_ty.*}} trong data/kienThuc.json). Trước đây thông tin bị
// chép ở 2 nơi, sửa một bên quên bên kia là bot nói sai thông tin công ty.
//
// Đổi tên/SĐT/email/địa chỉ → sửa data/company.json, KHÔNG sửa file này.
// ============================================================

import company from "../data/company.json";

// ⚠️ SITE giờ là GIÁ TRỊ MẶC ĐỊNH, không còn là nguồn duy nhất.
//
// Từ khi có trang quản trị /admin, thông tin công ty được lưu trong database và
// website tải về lúc chạy. Component nào hiển thị thông tin công ty phải dùng
// hook `useCongTy()` (src/context/NoiDungContext.jsx) thì mới thấy bản đã sửa.
//
// SITE chỉ còn dùng cho code KHÔNG PHẢI component React (không gọi hook được),
// và làm bản dự phòng khi chưa gọi được API. ĐỪNG dùng SITE trong component —
// sửa trong /admin sẽ không ăn.
export const SITE = company;

// Menu điều hướng — Navbar, MobileMenu, Footer đều đọc từ đây.
//
// GỌN LẠI CÒN HAI MỤC (13/11/2026; thêm "Tin tức" 16/11/2026) theo định hướng mới của công ty: imob.vn là
// nơi du khách, hộ kinh doanh hỏi đáp chatbot AI về địa phương; mọi phần giới
// thiệu công ty (dự án, công nghệ, tin tức, liên hệ) gom vào "Về chúng tôi".
// Menu cũ bảy mục (Trang chủ, Dự án, Công nghệ ▾, VR360, Về chúng tôi, Tin
// tức ▾, Liên hệ) xem trong lịch sử git; các trang con của nó VẪN CÒN, đi tới
// từ trang Về chúng tôi.
//
// `to` = đường dẫn trang (đi bằng <Link>). Mục đang mở tô màu theo pathname.
export const NAV_ITEMS = [
  { id: "hoi-dap", label: "Hỏi đáp AI", to: "/" },
  // Thêm 16/11/2026: một trang gộp tin công ty + câu chuyện khách hàng.
  // `cungMuc`: các đường dẫn khác cũng tô sáng mục này trên menu.
  { id: "tin-tuc", label: "Tin tức", to: "/tin-tuc", cungMuc: ["/cau-chuyen"] },
  // Trả lại 17/11/2026: mục riêng mở thẳng tour 360° (có từ 16/10/2026 theo
  // yêu cầu công ty), lỡ bị bỏ khi rút menu còn 3 mục ngày 13/11.
  { id: "tour-360", label: "VR360", to: "/tour-360" },
  { id: "ve-chung-toi", label: "Về chúng tôi", to: "/ve-chung-toi" },
];

// Nút chính bên phải thanh menu: tới form đăng ký ở cuối trang Hỏi đáp AI.
// Dùng <a href> chứ không phải <Link>: neo # phải để trình duyệt tự cuộn.
export const NUT_DANG_KY = { label: "Đăng ký cho địa phương", href: "/#dang-ky" };

// Base URL của backend — đặt trong file .env (VITE_API_URL).
// Để trống = gọi tương đối /api/* (đã có proxy trong vite.config.js).
//
// Chatbot chạy TRONG TRÌNH DUYỆT là chính (đọc data/kienThuc.json). Backend
// Python chỉ được gọi khi bật VITE_USE_BACKEND=true — xem services/chatService.js.
// Biến này cũng dành cho form Liên hệ (services/contactService.js).
//
// Vì sao phải "vá" tiền tố https:// ở dưới:
// trên Render, giá trị VITE_API_URL được lấy tự động từ dịch vụ API
// (render.yaml -> fromService/property: host) nên nó là tên miền TRẦN
// "imob-chatbot-api.onrender.com", không kèm https://. Nếu để nguyên thì
// fetch() hiểu nhầm thành đường dẫn tương đối và gọi sai chỗ. Đoạn này cũng
// tha thứ cho việc gõ thiếu https:// hoặc thừa dấu / ở cuối.
const API_URL_THO = (import.meta.env.VITE_API_URL || "").trim();

export const API_BASE_URL = API_URL_THO
  ? (/^https?:\/\//.test(API_URL_THO) ? API_URL_THO : `https://${API_URL_THO}`).replace(
      /\/+$/,
      ""
    )
  : "";

// Client ID của nút "Tiếp tục với Google" (ứng dụng "iMob" trên Google Cloud,
// tạo 09/12/2026 bằng tài khoản admin@imob.vn). Mã CÔNG KHAI — Google thiết kế
// để nằm trong mã gửi về trình duyệt, không phải bí mật. Đổi ở đây thì đổi cả
// GOOGLE_CLIENT_ID trong chatbot-python/api_google.py, lệch là máy chủ từ chối
// mọi lần đăng nhập Google.
export const GOOGLE_CLIENT_ID =
  "898773352195-g18c8ge3tad414jjhokrnb097jm306cr.apps.googleusercontent.com";
