import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react";
import { GOOGLE_CLIENT_ID } from "../../utils/constants.js";
import { dangNhapGoogle } from "../../services/taiKhoanService.js";

// ============================================================
// Nút "Tiếp tục với Google" — 09/12/2026.
//
// Dùng NÚT CHÍNH CHỦ của Google (Google Identity Services) chứ không tự vẽ:
//   · Google quy định hình thức nút đăng nhập; nút tự vẽ dễ bị coi là giả.
//   · Nút của họ tự hiện "Tiếp tục với tên Nam" khi trình duyệt đã đăng nhập
//     Google sẵn — một chạm là xong.
//
// Google trả về một "credential" (ID token do Google ký). Gửi nguyên chuỗi đó
// lên máy chủ; máy chủ tự kiểm chữ ký (chatbot-python/api_google.py). Ở đây
// KHÔNG đọc hay tin nội dung token — trình duyệt thì ai sửa cũng được.
//
// Trình duyệt NHÚNG trong Zalo/Facebook/Instagram: Google chặn đăng nhập ở đó
// (lỗi "disallowed_useragent"). Người Việt mở link từ Zalo rất nhiều, nên thay
// vì để họ bấm rồi gặp trang lỗi tiếng Anh, nhận ra trước và chỉ cách mở bằng
// trình duyệt thật. Đăng nhập bằng mật khẩu bên dưới vẫn dùng được bình thường.
// ============================================================

const DIA_CHI_THU_VIEN = "https://accounts.google.com/gsi/client";

// Nạp thư viện của Google MỘT LẦN cho cả trang, dù nút được dựng lại bao nhiêu
// lần (chuyển thẻ Đăng nhập <-> Đăng ký).
let huaNap = null;
function napThuVien() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!huaNap) {
    huaNap = new Promise((xong, hong) => {
      const the = document.createElement("script");
      the.src = DIA_CHI_THU_VIEN;
      the.async = true;
      the.onload = () => xong();
      the.onerror = () => {
        huaNap = null; // cho lần sau thử lại
        hong(new Error("khong-nap-duoc"));
      };
      document.head.appendChild(the);
    });
  }
  return huaNap;
}

// initialize() chỉ nên gọi một lần; gọi lại Google in cảnh báo và có thể giữ
// callback CŨ. Nên callback trỏ qua một biến, nút mới chỉ việc thay biến đó.
let daKhoiTao = false;
let xuLyHienTai = () => {};

function laTrinhDuyetNhung(
  ua = typeof navigator === "undefined" ? "" : navigator.userAgent,
) {
  return /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Zalo|Line\/|MicroMessenger|TikTok|musical_ly/i.test(
    ua,
  );
}

// che: "dang-nhap" -> chữ "Đăng nhập bằng Google"; "dang-ky" -> "Đăng ký bằng Google".
// (Chữ do Google tự dịch theo locale, mình chỉ chọn kiểu.) children: dòng ghi
// chú dưới nút — chỉ hiện khi nút hiện, ẩn trong Zalo/Facebook.
export default function NutGoogle({
  khiXong,
  khiLoi,
  che = "dang-nhap",
  children,
}) {
  const choNut = useRef(null);
  const [trangThai, setTrangThai] = useState("dang-nap"); // dang-nap | san-sang | dang-gui | hong
  const nhung = laTrinhDuyetNhung();

  // Luôn trỏ tới hàm mới nhất (khiXong đổi theo ?tiep=...). Gán trong effect,
  // không gán lúc render — React có thể render nhiều lần mà không dùng kết quả.
  useEffect(() => {
    xuLyHienTai = async ({ credential }) => {
      setTrangThai("dang-gui");
      khiLoi?.("");
      try {
        const nguoi = await dangNhapGoogle(credential);
        khiXong?.(nguoi);
      } catch (err) {
        khiLoi?.(err.message);
        setTrangThai("san-sang");
      }
    };
  });

  useEffect(() => {
    if (nhung) return undefined;
    let conSong = true;
    napThuVien()
      .then(() => {
        if (!conSong || !choNut.current) return;
        const id = window.google.accounts.id;
        if (!daKhoiTao) {
          id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: (kq) => xuLyHienTai(kq),
            ux_mode: "popup",
            auto_select: false,
            cancel_on_tap_outside: true,
            context: "signin",
          });
          daKhoiTao = true;
        }
        // Google cần bề rộng bằng px (tối đa 400). Đo khung chứa để nút dài
        // bằng nút "Đăng nhập" bên dưới.
        const rong = Math.min(
          400,
          Math.max(200, Math.round(choNut.current.offsetWidth)),
        );
        choNut.current.innerHTML = "";
        id.renderButton(choNut.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: che === "dang-ky" ? "signup_with" : "signin_with",
          shape: "rectangular",
          logo_alignment: "center",
          locale: "vi",
          width: rong,
        });
        setTrangThai("san-sang");
      })
      .catch(() => conSong && setTrangThai("hong"));
    return () => {
      conSong = false;
    };
  }, [nhung, che]);

  if (nhung) return <GoiYMoTrinhDuyet />;

  // Không nạp được thư viện Google (mạng chặn, trình chặn quảng cáo...): ẩn
  // hẳn nút, để lại một dòng nhỏ. Form mật khẩu vẫn dùng được.
  if (trangThai === "hong") {
    return (
      <p className="rounded-xl border border-dashed border-line px-4 py-3 text-center text-sm text-ink-faint">
        Chưa tải được nút đăng nhập Google. Bạn tải lại trang, hoặc dùng tên
        đăng nhập bên dưới.
      </p>
    );
  }

  return (
    <>
      <div className="relative">
        {/* Giữ chỗ đúng chiều cao nút Google cỡ "large" (40px) để trang không giật khi nút hiện ra */}
        <div
          ref={choNut}
          className="flex min-h-[40px] w-full justify-center [color-scheme:light]"
        />
        {trangThai === "dang-nap" && (
          <div
            className="absolute inset-0 animate-pulse rounded-[4px] border border-line bg-panel"
            aria-hidden="true"
          />
        )}
        {trangThai === "dang-gui" && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-[4px] bg-panel/90 text-sm font-medium text-ink-soft">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang đăng nhập bằng Google…
          </div>
        )}
      </div>
      {children}
    </>
  );
}

function GoiYMoTrinhDuyet() {
  const [daChep, setDaChep] = useState(false);
  const chep = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setDaChep(true);
      setTimeout(() => setDaChep(false), 2500);
    } catch {
      /* trình duyệt nhúng chặn clipboard: người dùng tự dùng menu ⋯ */
    }
  };
  return (
    <div className="rounded-xl border border-line bg-mist px-4 py-3.5 text-sm leading-relaxed text-ink-soft">
      <p className="flex items-start gap-2 font-medium text-ink">
        <ExternalLink className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Muốn đăng nhập bằng Google, bạn mở trang này bằng Chrome hoặc Safari.
      </p>
      <p className="mt-1.5 pl-6">
        Google không cho đăng nhập bên trong Zalo hay Facebook. Bấm nút{" "}
        <strong>⋯</strong> ở góc màn hình, chọn <em>Mở bằng trình duyệt</em>,
        hoặc sao chép đường dẫn:
      </p>
      <button
        type="button"
        onClick={chep}
        className="ml-6 mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
      >
        {daChep ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {daChep ? "Đã sao chép" : "Sao chép đường dẫn"}
      </button>
    </div>
  );
}
