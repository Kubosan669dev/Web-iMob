import { useState } from "react";
import { duongDanAnh, tenGoi } from "../../services/taiKhoanService.js";

// Ảnh đại diện tròn: ảnh tự tải lên / ảnh Google, không có (hoặc tải hỏng)
// thì hiện chữ cái đầu của tên gọi trên nền màu thương hiệu.
//
// referrerPolicy="no-referrer": ảnh Google (lh3.googleusercontent.com) hay trả
// lỗi 403 khi trình duyệt gửi kèm địa chỉ trang đang xem.
export default function AnhDaiDien({ nguoi, className = "h-8 w-8 text-sm" }) {
  const src = duongDanAnh(nguoi?.anh);
  const [hongSrc, setHongSrc] = useState("");
  const chu = (tenGoi(nguoi) || "?").charAt(0).toUpperCase();
  if (src && hongSrc !== src) {
    return (
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setHongSrc(src)}
        className={`${className} shrink-0 rounded-full bg-mist object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} grid shrink-0 place-items-center rounded-full bg-brand font-semibold text-tren-brand`}
    >
      {chu}
    </span>
  );
}
