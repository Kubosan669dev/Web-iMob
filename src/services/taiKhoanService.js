import { API_BASE_URL } from "../utils/constants.js";

// ============================================================
// Tài khoản người dùng website (thành viên) — làm lại 18/11/2026.
//
// Gọi API có sẵn trong chatbot-python/:
//   POST /api/dang-ky   { ten_dang_nhap, mat_khau, ho_ten } -> vé, vào luôn
//   POST /api/dang-nhap { ten_dang_nhap, mat_khau }         -> vé
//   POST /api/dang-nhap-google { credential }               -> vé (09/12/2026)
// Hai đường này dùng chung bảng tài khoản với /admin; vai trò nằm trong vé.
//
// Vé cất ở localStorage (khác /admin dùng sessionStorage): người dùng thường
// không muốn mỗi lần mở tab lại phải đăng nhập. Vé tự hết hạn sau 8 giờ phía
// máy chủ; ở đây lưu kèm mốc hết hạn để khỏi hiện "đã đăng nhập" khi vé chết.
//
// Khoá riêng (imob_tv_*), không đụng khoá của trang quản trị.
// ============================================================

const KHOA = "imob_tv";
export const SU_KIEN_TAI_KHOAN = "imob:tai-khoan";

// Luật giống hệt máy chủ (api_thanh_vien.py) để báo lỗi ngay khi gõ.
// Máy chủ vẫn kiểm lại — đây chỉ là tiện cho người dùng.
export const MAU_TEN = /^[a-z0-9][a-z0-9._-]{2,23}$/;
export const DAI_MAT_KHAU_TOI_THIEU = 8;

function ghi(du) {
  try {
    localStorage.setItem(KHOA, JSON.stringify(du));
  } catch {
    /* trình duyệt chặn storage: vẫn đăng nhập được trong phiên này */
  }
  window.dispatchEvent(new Event(SU_KIEN_TAI_KHOAN));
}

export function nguoiDangDangNhap() {
  try {
    const du = JSON.parse(localStorage.getItem(KHOA) || "null");
    if (!du?.ve || !du.hetHan || Date.now() > du.hetHan) return null;
    return du;
  } catch {
    return null;
  }
}

export function dangXuat() {
  try {
    localStorage.removeItem(KHOA);
  } catch {
    /* bỏ qua */
  }
  window.dispatchEvent(new Event(SU_KIEN_TAI_KHOAN));
}

// Lấy câu lỗi đọc được từ FastAPI: detail là chuỗi (lỗi của mình) hoặc mảng
// (lỗi kiểu dữ liệu 422).
async function goi(duongDan, than) {
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${duongDan}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(than),
    });
  } catch {
    throw new Error("Không kết nối được máy chủ. Bạn kiểm tra mạng rồi thử lại.");
  }
  const du = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (typeof du.detail === "string") throw new Error(du.detail);
    if (res.status === 401) throw new Error("Sai tên đăng nhập hoặc mật khẩu.");
    throw new Error("Máy chủ đang bận, bạn thử lại sau ít phút.");
  }
  return du;
}

function luuVe(du) {
  const nguoi = {
    ve: du.ve,
    ten: du.ten_dang_nhap,
    hoTen: du.ho_ten || "",
    vai: du.vai_tro,
    anh: du.anh || "",
    hetHan: Date.now() + (du.het_han_sau || 0) * 1000,
  };
  ghi(nguoi);
  return nguoi;
}

export async function dangNhap({ tenDangNhap, matKhau }) {
  return luuVe(
    await goi("/api/dang-nhap", {
      ten_dang_nhap: tenDangNhap.trim().toLowerCase(),
      mat_khau: matKhau,
    }),
  );
}

export async function dangKy({ hoTen, tenDangNhap, matKhau }) {
  return luuVe(
    await goi("/api/dang-ky", {
      ho_ten: hoTen.trim(),
      ten_dang_nhap: tenDangNhap.trim().toLowerCase(),
      mat_khau: matKhau,
    }),
  );
}

// credential: chuỗi Google trả về sau khi người dùng chọn tài khoản (ID token).
// Máy chủ tự kiểm chữ ký của Google rồi phát vé của iMob — y như đăng nhập
// bằng mật khẩu, nên từ đây mọi chỗ khác không phân biệt hai cách vào.
export async function dangNhapGoogle(credential) {
  return luuVe(await goi("/api/dang-nhap-google", { credential }));
}

// Tên gọi ngắn để chào: chữ cuối của họ tên ("Trần Văn Nam" -> "Nam").
export function tenGoi(nguoi) {
  const hoTen = (nguoi?.hoTen || "").trim();
  return hoTen ? hoTen.split(/\s+/).pop() : nguoi?.ten || "";
}

// ============================================================
// Trang cá nhân (09/12/2026) — các lời gọi CẦN VÉ.
//
// Máy chủ trả 401 (vé hết hạn / tài khoản đã bị xoá) hoặc 403 (bị quản trị
// khoá) -> đăng xuất NGAY ở máy này. Không làm vậy thì menu vẫn hiện "Nam"
// trong khi mọi thứ bấm vào đều báo lỗi, người dùng không hiểu chuyện gì.
// ============================================================

// Ảnh tự tải lên trả về đường dẫn tương đối (/api/anh-dai-dien/...), ảnh Google
// là địa chỉ đầy đủ. Hàm này cho ra địa chỉ dùng được trong <img>.
export function duongDanAnh(anh) {
  if (!anh) return "";
  return anh.startsWith("/") ? `${API_BASE_URL}${anh}` : anh;
}

// Sửa vài trường của người đang đăng nhập trong máy (vd vừa đổi tên, đổi ảnh)
// để menu cập nhật ngay, khỏi phải đăng nhập lại.
export function capNhatNguoi(phan) {
  const cu = nguoiDangDangNhap();
  if (cu) ghi({ ...cu, ...phan });
}

export async function goiCoVe(duongDan, { method = "GET", than, form, keepalive = false } = {}) {
  const nguoi = nguoiDangDangNhap();
  if (!nguoi) {
    const loi = new Error("Bạn cần đăng nhập.");
    loi.ma = 401;
    throw loi;
  }
  const headers = { Authorization: `Bearer ${nguoi.ve}` };
  if (than !== undefined) headers["Content-Type"] = "application/json";
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${duongDan}`, {
      method,
      headers,
      keepalive,
      body: form ?? (than === undefined ? undefined : JSON.stringify(than)),
    });
  } catch {
    throw new Error("Không kết nối được máy chủ. Bạn kiểm tra mạng rồi thử lại.");
  }
  if (res.status === 204) return null;
  const du = await res.json().catch(() => ({}));
  if (!res.ok) {
    const loi = new Error(
      typeof du.detail === "string"
        ? du.detail
        : res.status === 401
          ? "Phiên đăng nhập đã hết hạn. Bạn đăng nhập lại nhé."
          : "Máy chủ đang bận, bạn thử lại sau ít phút.",
    );
    loi.ma = res.status;
    if (res.status === 401 || res.status === 403) dangXuat();
    throw loi;
  }
  return du;
}

export const layHoSo = () => goiCoVe("/api/toi");

export async function suaHoSo({ hoTen, soDienThoai, noiSong }) {
  const hs = await goiCoVe("/api/toi", {
    method: "PUT",
    than: { ho_ten: hoTen, so_dien_thoai: soDienThoai, noi_song: noiSong },
  });
  capNhatNguoi({ hoTen: hs.ho_ten || "", anh: hs.anh || "" });
  return hs;
}

export async function doiAnhDaiDien(blob) {
  const form = new FormData();
  form.append("file", blob, "anh-dai-dien.webp");
  const hs = await goiCoVe("/api/toi/anh-dai-dien", { method: "POST", form });
  capNhatNguoi({ anh: hs.anh || "" });
  return hs;
}

export async function boAnhDaiDien() {
  const hs = await goiCoVe("/api/toi/anh-dai-dien", { method: "DELETE" });
  capNhatNguoi({ anh: hs.anh || "" });
  return hs;
}

export const doiMatKhau = (matKhauCu, matKhauMoi) =>
  goiCoVe("/api/toi/mat-khau", {
    method: "PUT",
    than: { mat_khau_cu: matKhauCu, mat_khau_moi: matKhauMoi },
  });

const thamSoTrang = (truoc) => (truoc ? `?truoc=${truoc}` : "");
export const layLichSuChat = (truoc) => goiCoVe(`/api/toi/lich-su-chat${thamSoTrang(truoc)}`);
export const layLichSuVr = (truoc) => goiCoVe(`/api/toi/lich-su-vr${thamSoTrang(truoc)}`);

// Ghi lịch sử: lỗi thì nuốt im lặng — không bao giờ để việc ghi lịch sử làm
// phiền người đang chat hay đang xem tour. keepalive để lượt cuối vẫn gửi
// được khi người dùng đóng tab ngay sau câu trả lời.
export function ghiLichSuChat({ diaPhuong, cauHoi, traLoi }) {
  return goiCoVe("/api/toi/lich-su-chat", {
    method: "POST",
    // Trình duyệt giới hạn keepalive ở 64KB; câu trả lời rất dài thì gửi thường.
    keepalive: cauHoi.length + traLoi.length < 15000,
    than: { dia_phuong: diaPhuong || "", cau_hoi: cauHoi, tra_loi: traLoi },
  }).catch(() => {});
}

export function ghiLichSuVr({ tour, diem, tenTour, tenDiem }) {
  return goiCoVe("/api/toi/lich-su-vr", {
    method: "POST",
    keepalive: true,
    than: { tour, diem, ten_tour: tenTour || "", ten_diem: tenDiem || "" },
  }).catch(() => {});
}
