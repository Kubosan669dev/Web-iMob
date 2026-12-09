import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  MapPin,
  MessageCircleQuestion,
  Phone,
  Search,
  Trash2,
  User,
  View,
} from "lucide-react";
import * as api from "../../services/adminService.js";
import AnhDaiDien from "../tai-khoan/AnhDaiDien.jsx";
import { LichSuChat, LichSuVr } from "../tai-khoan/LichSu.jsx";

// ============================================================
// MucTaiKhoan — /admin → Tài khoản (09/12/2026).
//
// Danh sách thành viên -> bấm một người để xem chi tiết: sửa thông tin, khoá /
// mở khoá, đặt lại mật khẩu, gỡ ảnh đại diện, xoá tài khoản, xem lịch sử hỏi
// AI và VR360 của người đó.
//
// TỰ LƯU LẤY từng thao tác (không qua thanh "Lưu thay đổi" chung) — giống
// MucTuLieu. Tài khoản quản trị hiện trong danh sách nhưng chỉ xem: nó do biến
// môi trường ADMIN_USER/ADMIN_PASSWORD đặt trên máy chủ.
// ============================================================

const ngayGio = (chuoi) =>
  chuoi
    ? new Date(chuoi).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

const choAnh = (tk) => ({ anh: tk.anh || "", hoTen: tk.ho_ten, ten: tk.ten_dang_nhap });

function Nhan({ children, lop }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold ${lop}`}>{children}</span>;
}

function NhanTaiKhoan({ tk }) {
  return (
    <span className="flex flex-wrap gap-1">
      {tk.vai_tro === "quan_tri" && <Nhan lop="bg-ink text-paper">Quản trị</Nhan>}
      <Nhan lop="bg-mist text-ink-soft">{tk.cach_dang_nhap === "google" ? "Google" : "Mật khẩu"}</Nhan>
      {tk.bi_khoa && (
        <Nhan lop="bg-loi-nen text-loi">
          <Lock className="h-3 w-3" aria-hidden="true" /> Đang khoá
        </Nhan>
      )}
    </span>
  );
}

export default function MucTaiKhoan() {
  const [dangXem, setDangXem] = useState(null); // tên đăng nhập đang mở chi tiết
  const [lamMoi, setLamMoi] = useState(0);
  return dangXem ? (
    <ChiTiet
      ten={dangXem}
      quayLai={() => {
        setDangXem(null);
        setLamMoi((n) => n + 1);
      }}
    />
  ) : (
    <DanhSach moChiTiet={setDangXem} lamMoi={lamMoi} />
  );
}

// ---------- Danh sách ----------
function DanhSach({ moChiTiet, lamMoi }) {
  const [tim, setTim] = useState("");
  const [timThat, setTimThat] = useState("");
  const [trang, setTrang] = useState(1);
  const [kq, setKq] = useState(null);
  const [loi, setLoi] = useState("");
  const [dangTai, setDangTai] = useState(true);

  // Gõ xong 350ms mới tìm, khỏi gọi máy chủ theo từng phím.
  useEffect(() => {
    const hen = setTimeout(() => {
      setTimThat(tim);
      setTrang(1);
    }, 350);
    return () => clearTimeout(hen);
  }, [tim]);

  useEffect(() => {
    let conSong = true;
    setDangTai(true);
    setLoi("");
    api
      .danhSachTaiKhoan({ tim: timThat, trang })
      .then((d) => conSong && setKq(d))
      .catch((e) => conSong && setLoi(e.message))
      .finally(() => conSong && setDangTai(false));
    return () => {
      conSong = false;
    };
  }, [timThat, trang, lamMoi]);

  const soTrang = kq ? Math.max(1, Math.ceil(kq.tong / kq.moi_trang)) : 1;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[16rem] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
          <span className="sr-only">Tìm tài khoản</span>
          <input
            value={tim}
            onChange={(e) => setTim(e.target.value)}
            placeholder="Tìm theo tên, tên đăng nhập, email, số điện thoại"
            className="w-full rounded-xl border border-line bg-panel py-2.5 pl-10 pr-4 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
          />
        </label>
        {kq && <span className="text-sm text-ink-soft">{kq.tong} tài khoản</span>}
      </div>

      {loi && <p className="mt-4 rounded-xl bg-loi-nen px-4 py-3 text-sm text-loi">{loi}</p>}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <thead className="bg-mist text-xs uppercase tracking-wider text-ink-faint">
            <tr>
              <th className="px-4 py-3 font-semibold">Người dùng</th>
              <th className="px-4 py-3 font-semibold">Liên hệ</th>
              <th className="px-4 py-3 text-center font-semibold" title="Câu đã hỏi trợ lý AI">Hỏi AI</th>
              <th className="px-4 py-3 text-center font-semibold" title="Lượt xem điểm VR360">VR360</th>
              <th className="px-4 py-3 font-semibold">Đăng nhập gần nhất</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-panel">
            {kq?.muc.map((tk) => (
              <tr
                key={tk.ten_dang_nhap}
                onClick={() => moChiTiet(tk.ten_dang_nhap)}
                className={`cursor-pointer transition-colors hover:bg-mist/60 ${tk.bi_khoa ? "opacity-70" : ""}`}
              >
                <td className="px-4 py-3">
                  <button type="button" className="flex items-center gap-3 text-left" onClick={() => moChiTiet(tk.ten_dang_nhap)}>
                    <AnhDaiDien nguoi={choAnh(tk)} className="h-9 w-9 text-sm" />
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink">{tk.ho_ten || tk.ten_dang_nhap}</span>
                      <span className="block font-mono text-xs text-ink-faint">@{tk.ten_dang_nhap}</span>
                      <span className="mt-1 block">
                        <NhanTaiKhoan tk={tk} />
                      </span>
                    </span>
                  </button>
                </td>
                <td className="px-4 py-3 text-ink-soft">
                  <span className="block">{tk.email || "—"}</span>
                  <span className="block text-xs">{tk.so_dien_thoai || ""}</span>
                </td>
                <td className="px-4 py-3 text-center font-semibold text-ink">{tk.so_cau_hoi}</td>
                <td className="px-4 py-3 text-center font-semibold text-ink">{tk.so_luot_vr}</td>
                <td className="px-4 py-3 text-ink-soft">{ngayGio(tk.dang_nhap_luc)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {dangTai && (
          <p className="flex items-center justify-center gap-2 py-6 text-sm text-ink-soft">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang tải…
          </p>
        )}
        {!dangTai && kq?.muc.length === 0 && (
          <p className="py-8 text-center text-sm text-ink-soft">{timThat ? "Không tìm thấy tài khoản nào." : "Chưa có tài khoản nào."}</p>
        )}
      </div>

      {soTrang > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <button type="button" disabled={trang <= 1} onClick={() => setTrang((t) => t - 1)} className="rounded-lg border border-line p-2 disabled:opacity-40" aria-label="Trang trước">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="text-ink-soft">
            Trang {trang}/{soTrang}
          </span>
          <button type="button" disabled={trang >= soTrang} onClick={() => setTrang((t) => t + 1)} className="rounded-lg border border-line p-2 disabled:opacity-40" aria-label="Trang sau">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- Chi tiết ----------
function ChiTiet({ ten, quayLai }) {
  const [tk, setTk] = useState(null);
  const [loi, setLoi] = useState("");
  const [bao, setBao] = useState("");
  const [dangLam, setDangLam] = useState("");
  const [the, setThe] = useState("chat");

  useEffect(() => {
    api.chiTietTaiKhoan(ten).then(setTk).catch((e) => setLoi(e.message));
  }, [ten]);

  const lam = async (viec, ham, thongBao) => {
    setDangLam(viec);
    setLoi("");
    setBao("");
    try {
      const kq = await ham();
      if (kq) setTk(kq);
      if (thongBao) setBao(thongBao);
      return true;
    } catch (e) {
      setLoi(e.message);
      return false;
    } finally {
      setDangLam("");
    }
  };

  const taiChat = useCallback((truoc) => api.lichSuChatTaiKhoan(ten, truoc), [ten]);
  const taiVr = useCallback((truoc) => api.lichSuVrTaiKhoan(ten, truoc), [ten]);

  const laQuanTri = tk?.vai_tro === "quan_tri";

  return (
    <div>
      <button type="button" onClick={quayLai} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-brand">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Danh sách tài khoản
      </button>

      {loi && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-loi-nen px-4 py-3 text-sm text-loi">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {loi}
        </p>
      )}
      {bao && (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand">
          <Check className="h-4 w-4" aria-hidden="true" /> {bao}
        </p>
      )}

      {!tk ? (
        !loi && (
          <p className="flex items-center gap-2 py-10 text-sm text-ink-soft">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang tải…
          </p>
        )
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <AnhDaiDien nguoi={choAnh(tk)} className="h-16 w-16 text-2xl" />
            <div className="min-w-0 flex-1">
              <h3 className="text-xl font-semibold text-ink">{tk.ho_ten || tk.ten_dang_nhap}</h3>
              <p className="font-mono text-xs text-ink-faint">@{tk.ten_dang_nhap}</p>
              <div className="mt-1.5">
                <NhanTaiKhoan tk={tk} />
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-ink-soft">
              <dt>Tạo lúc</dt>
              <dd className="font-medium text-ink">{ngayGio(tk.tao_luc)}</dd>
              <dt>Đăng nhập gần nhất</dt>
              <dd className="font-medium text-ink">{ngayGio(tk.dang_nhap_luc)}</dd>
              <dt>Email</dt>
              <dd className="font-medium text-ink">{tk.email || "—"}</dd>
            </dl>
          </div>

          {laQuanTri ? (
            <p className="mt-6 rounded-xl bg-mist px-4 py-3 text-sm text-ink-soft">
              Đây là tài khoản quản trị, đặt bằng biến môi trường trên máy chủ — không sửa, khoá hay xoá ở đây.
            </p>
          ) : (
            <div className="mt-6 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
              <SuaThongTin tk={tk} dangLam={dangLam} luu={(du) => lam("sua", () => api.suaTaiKhoan(ten, du), "Đã lưu thông tin.")} />
              <div className="space-y-3">
                <NutViec
                  icon={tk.bi_khoa ? LockOpen : Lock}
                  dangLam={dangLam === "khoa"}
                  onClick={() =>
                    (tk.bi_khoa || window.confirm(`Khoá tài khoản @${ten}? Người này sẽ không đăng nhập và không chat được nữa (dữ liệu vẫn giữ).`)) &&
                    lam("khoa", () => api.khoaTaiKhoan(ten, !tk.bi_khoa), tk.bi_khoa ? "Đã mở khoá." : "Đã khoá tài khoản.")
                  }
                  canhBao={!tk.bi_khoa}
                >
                  {tk.bi_khoa ? "Mở khoá tài khoản" : "Khoá tài khoản"}
                </NutViec>
                {tk.cach_dang_nhap === "mat_khau" && <DatMatKhau ten={ten} lam={lam} dangLam={dangLam === "mat-khau"} />}
                {tk.anh?.startsWith("/api/anh-dai-dien/") && (
                  <NutViec
                    icon={ImageOff}
                    dangLam={dangLam === "anh"}
                    onClick={() => window.confirm("Gỡ ảnh đại diện người này tự tải lên?") && lam("anh", () => api.boAnhTaiKhoan(ten), "Đã gỡ ảnh đại diện.")}
                  >
                    Gỡ ảnh đại diện
                  </NutViec>
                )}
                <NutViec
                  icon={Trash2}
                  canhBao
                  dangLam={dangLam === "xoa"}
                  onClick={async () => {
                    const go = window.prompt(
                      `XOÁ HẲN tài khoản @${ten}, kèm toàn bộ lịch sử hỏi AI và VR360. Không hoàn tác được.\n\nGõ đúng tên đăng nhập "${ten}" để xác nhận:`,
                    );
                    if (go === null) return;
                    if (go.trim() !== ten) return setLoi("Tên gõ vào không khớp — chưa xoá gì cả.");
                    if (await lam("xoa", () => api.xoaTaiKhoan(ten))) quayLai();
                  }}
                >
                  Xoá tài khoản
                </NutViec>
              </div>
            </div>
          )}

          {/* Lịch sử */}
          <div className="mt-8 flex gap-1 border-b border-line" role="tablist">
            {[
              ["chat", `Hỏi AI (${tk.so_cau_hoi})`, MessageCircleQuestion],
              ["vr", `VR360 (${tk.so_luot_vr})`, View],
            ].map(([khoa, nhan, Icon]) => (
              <button
                key={khoa}
                type="button"
                role="tab"
                aria-selected={the === khoa}
                onClick={() => setThe(khoa)}
                className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${
                  the === khoa ? "border-brand text-ink" : "border-transparent text-ink-soft hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" /> {nhan}
              </button>
            ))}
          </div>
          <div className="mt-5">
            {the === "chat" ? (
              <LichSuChat key={`c-${ten}`} tai={taiChat} trong={<p className="py-6 text-sm text-ink-soft">Người này chưa hỏi trợ lý AI câu nào.</p>} />
            ) : (
              <LichSuVr key={`v-${ten}`} tai={taiVr} trong={<p className="py-6 text-sm text-ink-soft">Người này chưa xem điểm VR360 nào.</p>} />
            )}
          </div>
        </>
      )}
    </div>
  );
}

function NutViec({ icon: Icon, children, onClick, dangLam, canhBao }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={dangLam}
      className={`flex w-full items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors disabled:opacity-60 ${
        canhBao ? "border-line text-ink hover:border-loi hover:text-loi" : "border-line text-ink hover:border-brand hover:text-brand"
      }`}
    >
      {dangLam ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
      {children}
    </button>
  );
}

const O_NHAP =
  "w-full rounded-xl border border-line bg-panel py-2.5 pl-10 pr-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/10";

function ONhap({ nhan, icon: Icon, ...props }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-soft">{nhan}</span>
      <span className="relative block">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
        <input className={O_NHAP} {...props} />
      </span>
    </label>
  );
}

function SuaThongTin({ tk, luu, dangLam }) {
  const [hoTen, setHoTen] = useState(tk.ho_ten || "");
  const [soDienThoai, setSoDienThoai] = useState(tk.so_dien_thoai || "");
  const [noiSong, setNoiSong] = useState(tk.noi_song || "");
  const doi =
    hoTen.trim() !== (tk.ho_ten || "") || soDienThoai.trim() !== (tk.so_dien_thoai || "") || noiSong.trim() !== (tk.noi_song || "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        luu({ hoTen, soDienThoai, noiSong });
      }}
      className="space-y-3 rounded-2xl border border-line p-5"
    >
      <p className="text-sm font-semibold text-ink">Thông tin</p>
      <ONhap nhan="Họ và tên" icon={User} value={hoTen} onChange={(e) => setHoTen(e.target.value)} maxLength={60} />
      <ONhap nhan="Số điện thoại" icon={Phone} value={soDienThoai} onChange={(e) => setSoDienThoai(e.target.value)} maxLength={20} />
      <ONhap nhan="Nơi sinh sống" icon={MapPin} value={noiSong} onChange={(e) => setNoiSong(e.target.value)} maxLength={80} />
      <button
        type="submit"
        disabled={!doi || dangLam === "sua"}
        className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-tren-brand hover:bg-brand-deep disabled:opacity-50"
      >
        {dangLam === "sua" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        Lưu thông tin
      </button>
    </form>
  );
}

function DatMatKhau({ ten, lam, dangLam }) {
  const [mo, setMo] = useState(false);
  const [moi, setMoi] = useState("");
  if (!mo)
    return (
      <NutViec icon={KeyRound} onClick={() => setMo(true)}>
        Đặt lại mật khẩu
      </NutViec>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await lam("mat-khau", () => api.datMatKhauTaiKhoan(ten, moi), `Đã đặt mật khẩu mới cho @${ten}. Báo cho người dùng và dặn họ đổi lại trong trang cá nhân.`)) {
          setMoi("");
          setMo(false);
        }
      }}
      className="space-y-2 rounded-xl border border-line p-4"
    >
      <ONhap nhan="Mật khẩu mới (ít nhất 8 ký tự)" icon={KeyRound} value={moi} onChange={(e) => setMoi(e.target.value)} autoComplete="new-password" />
      <div className="flex gap-2">
        <button type="submit" disabled={dangLam || moi.length < 8} className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-tren-brand disabled:opacity-50">
          {dangLam ? "Đang đặt…" : "Đặt mật khẩu"}
        </button>
        <button type="button" onClick={() => setMo(false)} className="rounded-lg px-3 py-2 text-sm text-ink-soft hover:text-ink">
          Huỷ
        </button>
      </div>
    </form>
  );
}
