import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ghiLichSuChat } from "../../services/taiKhoanService.js";

// ============================================================
// Ghi lịch sử hỏi trợ lý AI vào tài khoản (09/12/2026).
//
// Khung chat là của nền tảng anh Thắng: câu hỏi và câu trả lời đi thẳng giữa
// trình duyệt và chatbot.imob.vn, KHÔNG qua máy chủ imob.vn. Nên ở đây đọc lại
// từ chính khung chat trên trang rồi gửi về /api/toi/lich-su-chat.
//
// Cấu trúc khung chat (đo thật 09/12/2026):
//   #imob-messages
//     .imob-msg.imob-msg-user   câu người dùng gõ
//     .imob-msg.imob-msg-bot    câu trả lời — trả lời XONG thì được gắn thêm
//                               lớp .imob-msg-has-menu (nút "⋯") => lúc ghi.
// Phòng khi nền tảng bỏ nút "⋯": câu trả lời nào đứng yên 8 giây cũng ghi.
//
// ⚠️ NỀN TẢNG ĐỔI TÊN CÁC LỚP TRÊN LÀ VIỆC GHI LẶNG LẼ DỪNG — không lỗi, chỉ
// là lịch sử thôi có thêm dòng mới. Lịch sử của mọi người cùng ngừng một ngày
// là dấu hiệu; mở /hoi-dap, F12, xem lại tên lớp của khung tin nhắn.
//
// TRÁNH GHI TRÙNG khi khung chat dựng lại tin cũ (tải lại trang, quay lại
// tab): tin có sẵn lúc bắt đầu theo dõi coi như cũ; tin cũ được dựng lại thì
// câu hỏi và câu trả lời hiện ra CÙNG MỘT LÚC, còn lượt thật thì câu trả lời
// đến sau câu hỏi ít nhất vài trăm mili-giây (phải chờ máy chủ AI). Máy chủ
// còn chặn thêm một lần: trùng y hệt trong 24 giờ thì bỏ qua.
// ============================================================

const CHO_DUNG_YEN_MS = 8000;
const CACH_TOI_THIEU_MS = 250;

function vanBan(node) {
  return (node.innerText || node.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
}

export default function GhiLichSuChat() {
  const { pathname } = useLocation();
  // Đọc lúc GHI chứ không phải lúc gắn: khách đổi từ Yên Tử sang Quảng Tân mà
  // khung chat vẫn là một, câu hỏi sau phải mang địa phương mới.
  const diaPhuongRef = useRef("");
  useEffect(() => {
    diaPhuongRef.current = pathname.split("/")[2] || "";
  }, [pathname]);

  useEffect(() => {
    let quanSat = null;
    let henTim = null;
    let henYen = null;
    let conLan = 200; // ~30 giây chờ khung chat xuất hiện
    const thayLuc = new WeakMap(); // node -> lần đầu thấy (ms); 0 = có sẵn từ trước
    const daGhi = new WeakSet();

    const cauHoiTruoc = (bot) => {
      for (let e = bot.previousElementSibling; e; e = e.previousElementSibling) {
        if (e.classList.contains("imob-msg-user")) return e;
      }
      return null; // lời chào đầu tiên: không có câu hỏi nào trước nó
    };

    const ghi = (bot) => {
      if (daGhi.has(bot)) return;
      const hoi = cauHoiTruoc(bot);
      if (!hoi) return;
      const tHoi = thayLuc.get(hoi) ?? 0;
      const tTraLoi = thayLuc.get(bot) ?? 0;
      daGhi.add(bot);
      if (!tHoi || tTraLoi - tHoi < CACH_TOI_THIEU_MS) return; // tin cũ dựng lại
      const cauHoi = vanBan(hoi);
      const traLoi = vanBan(bot);
      if (!cauHoi || !traLoi) return;
      ghiLichSuChat({ diaPhuong: diaPhuongRef.current, cauHoi, traLoi });
    };

    const quet = (khung) => {
      const bayGio = Date.now();
      for (const e of khung.querySelectorAll(".imob-msg")) {
        if (!thayLuc.has(e)) thayLuc.set(e, bayGio);
      }
      for (const bot of khung.querySelectorAll(".imob-msg-bot.imob-msg-has-menu")) ghi(bot);
      clearTimeout(henYen);
      henYen = setTimeout(() => {
        for (const bot of khung.querySelectorAll(".imob-msg-bot")) ghi(bot);
      }, CHO_DUNG_YEN_MS);
    };

    const tim = () => {
      const khung = document.getElementById("imob-messages");
      if (!khung) {
        if (conLan-- > 0) henTim = setTimeout(tim, 150);
        return;
      }
      // Tin đang có = cũ (kể cả lời chào): đánh dấu "0" và coi như đã ghi.
      // TRỪ câu hỏi cuối cùng mà chưa có câu trả lời: đó là câu vừa gửi (trang
      // mở bằng ?hoi=... gửi ngay khi khung chat sẵn sàng, có thể trước lúc
      // bộ ghi này tìm thấy khung chat) — câu trả lời của nó vẫn phải được ghi.
      const tin = [...khung.querySelectorAll(".imob-msg")];
      const cuoi = tin[tin.length - 1];
      for (const e of tin) {
        thayLuc.set(e, 0);
        if (e.classList.contains("imob-msg-bot")) daGhi.add(e);
      }
      if (cuoi?.classList.contains("imob-msg-user")) thayLuc.set(cuoi, Date.now() - 1000);
      quanSat = new MutationObserver(() => quet(khung));
      quanSat.observe(khung, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["class"],
      });
    };
    tim();

    return () => {
      clearTimeout(henTim);
      clearTimeout(henYen);
      quanSat?.disconnect();
    };
  }, []);

  return null;
}
