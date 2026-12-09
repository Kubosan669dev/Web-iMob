import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Camera,
  Check,
  KeyRound,
  Loader2,
  LogOut,
  MapPin,
  MessageCircleQuestion,
  Phone,
  User,
  UserRound,
  View,
} from "lucide-react";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import useTaiKhoan from "../hooks/useTaiKhoan.js";
import AnhDaiDien from "../components/tai-khoan/AnhDaiDien.jsx";
import { LichSuChat, LichSuVr } from "../components/tai-khoan/LichSu.jsx";
import diaPhuong from "../data/diaPhuong.json";
import {
  DAI_MAT_KHAU_TOI_THIEU,
  boAnhDaiDien,
  dangXuat,
  doiAnhDaiDien,
  doiMatKhau,
  layHoSo,
  layLichSuChat,
  layLichSuVr,
  suaHoSo,
  tenGoi,
} from "../services/taiKhoanService.js";

// ============================================================
// Trang cá nhân /tai-khoan — 09/12/2026.
//
// Ba thẻ, ghi lên địa chỉ (?muc=chat | vr) để gửi link thẳng được:
//   · Hồ sơ: họ tên, số điện thoại, nơi sống, ảnh đại diện, đổi mật khẩu.
//   · Lịch sử hỏi AI: tự ghi khi hỏi trợ lý lúc đã đăng nhập (GhiLichSuChat).
//   · VR360 đã xem: tự ghi ở /tour-360.
// Theo yêu cầu, lịch sử chỉ xem — không có nút xoá.
// ============================================================

const THE = [
  { khoa: "ho-so", nhan: "Hồ sơ", ngan: "Hồ sơ", icon: UserRound },
  { khoa: "chat", nhan: "Lịch sử hỏi AI", ngan: "Hỏi AI", icon: MessageCircleQuestion },
  { khoa: "vr", nhan: "VR360 đã xem", ngan: "VR360", icon: View },
];

const ngayThang = (chuoi) =>
  chuoi ? new Date(chuoi).toLocaleDateString("vi-VN", { day: "numeric", month: "numeric", year: "numeric" }) : "—";
const ngayGio = (chuoi) =>
  chuoi
    ? new Date(chuoi).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric", year: "numeric" })
    : "—";

// Cắt vuông ở giữa rồi thu về 256×256 WebP ngay trên trình duyệt: ảnh chụp từ
// điện thoại 3–5MB còn vài chục KB, máy chủ khỏi phải xử lý ảnh.
async function thuNhoAnh(file) {
  const bmp = await createImageBitmap(file);
  const canh = Math.min(bmp.width, bmp.height);
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  cv.getContext("2d").drawImage(bmp, (bmp.width - canh) / 2, (bmp.height - canh) / 2, canh, canh, 0, 0, 256, 256);
  bmp.close?.();
  const blob = await new Promise((xong) => cv.toBlob(xong, "image/webp", 0.86));
  if (blob && blob.type === "image/webp") return blob;
  // Safari cũ không xuất được WebP -> JPEG.
  return new Promise((xong) => cv.toBlob(xong, "image/jpeg", 0.88));
}

export default function TrangCaNhanPage() {
  useDocumentTitle("Trang cá nhân");
  const nguoi = useTaiKhoan();
  const [thamSo, setThamSo] = useSearchParams();
  const the = THE.some((t) => t.khoa === thamSo.get("muc")) ? thamSo.get("muc") : "ho-so";

  const [hoSo, setHoSo] = useState(null);
  const [loiTai, setLoiTai] = useState("");
  const conVe = Boolean(nguoi);

  const taiHoSo = useCallback(async () => {
    try {
      setHoSo(await layHoSo());
    } catch (e) {
      setLoiTai(e.message);
    }
  }, []);
  useEffect(() => {
    if (conVe) taiHoSo();
  }, [conVe, taiHoSo]);

  // Chưa đăng nhập (hoặc vừa bị đăng xuất vì vé hết hạn / bị khoá) -> sang
  // trang đăng nhập, xong quay lại đúng đây.
  if (!nguoi) return <Navigate to="/dang-nhap?tiep=%2Ftai-khoan" replace />;

  const chonThe = (khoa) => setThamSo(khoa === "ho-so" ? {} : { muc: khoa }, { replace: true });

  return (
    <div className="min-h-screen bg-paper pb-20 pt-16">
      {/* ---------- Đầu trang ---------- */}
      <header className="border-b border-line bg-mist">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-5 pb-0 pt-10 sm:px-8 sm:pt-12">
          <div className="flex flex-wrap items-center gap-5">
            <DoiAnh nguoi={hoSo ? { ...nguoi, anh: hoSo.anh || "" } : nguoi} hoSo={hoSo} khiDoi={setHoSo} />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-3xl font-semibold leading-tight text-brand-deep sm:text-[2.5rem]">
                {nguoi.hoTen || tenGoi(nguoi)}
              </h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
                <span className="font-mono text-[0.8125rem]">@{nguoi.ten}</span>
                {hoSo && (
                  <>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span>{hoSo.cach_dang_nhap === "google" ? "Đăng nhập bằng Google" : "Đăng nhập bằng mật khẩu"}</span>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span>Thành viên từ {ngayThang(hoSo.tao_luc)}</span>
                  </>
                )}
              </p>
            </div>
            {hoSo && (
              <dl className="flex gap-3">
                <SoLieu so={hoSo.so_cau_hoi} nhan="câu đã hỏi AI" onClick={() => chonThe("chat")} />
                <SoLieu so={hoSo.so_luot_vr} nhan="lượt xem VR360" onClick={() => chonThe("vr")} />
              </dl>
            )}
          </div>

          {/* Thẻ chuyển */}
          <nav className="-mb-px flex gap-1 overflow-x-auto" role="tablist" aria-label="Mục trong trang cá nhân">
            {THE.map(({ khoa, nhan, ngan, icon: Icon }) => {
              const mo = the === khoa;
              return (
                <button
                  key={khoa}
                  type="button"
                  role="tab"
                  aria-selected={mo}
                  onClick={() => chonThe(khoa)}
                  className={`relative flex shrink-0 items-center gap-2 px-4 pb-3.5 pt-2 text-sm font-semibold transition-colors ${
                    mo ? "text-ink" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span className="sm:hidden">{ngan}</span>
                  <span className="hidden sm:inline">{nhan}</span>
                  {mo && (
                    <motion.span
                      layoutId="gach-the-ca-nhan"
                      className="absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-brand"
                      transition={{ type: "spring", stiffness: 500, damping: 40 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pt-8 sm:px-8">
        {loiTai && (
          <p className="mb-6 flex items-start gap-2.5 rounded-xl bg-loi-nen px-4 py-3 text-sm text-loi">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {loiTai}
          </p>
        )}
        {the === "ho-so" &&
          (hoSo ? (
            <HoSo hoSo={hoSo} khiLuu={setHoSo} />
          ) : (
            !loiTai && (
              <p className="flex items-center gap-2 py-10 text-sm text-ink-soft">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang tải hồ sơ…
              </p>
            )
          ))}
        {the === "chat" && (
          <div className="max-w-3xl">
            <GhiChu>
              Câu hỏi được lưu tự động mỗi khi bạn hỏi trợ lý AI lúc đã đăng nhập. Bấm <strong>Hỏi lại</strong> để hỏi
              tiếp từ câu cũ.
            </GhiChu>
            <LichSuChat
              tai={layLichSuChat}
              choHoiLai
              trong={
                <Trong
                  icon={MessageCircleQuestion}
                  tieuDe="Bạn chưa hỏi trợ lý AI câu nào"
                  moTa="Hỏi về đường lên chùa Đồng, lễ hội, thủ tục hành chính… câu hỏi sẽ được lưu lại ở đây."
                  nut="Hỏi trợ lý AI"
                  den="/hoi-dap/yen-tu"
                />
              }
            />
          </div>
        )}
        {the === "vr" && (
          <div className="max-w-3xl">
            <GhiChu>Mỗi điểm bạn dừng xem trong tour VR360 được lưu lại. Bấm vào thẻ để xem lại đúng điểm đó.</GhiChu>
            <LichSuVr
              tai={layLichSuVr}
              choXemLai
              trong={
                <Trong
                  icon={View}
                  tieuDe="Bạn chưa xem điểm VR360 nào"
                  moTa="Tham quan thực tế ảo Yên Tử và Quảng Tân ngay trên trình duyệt."
                  nut="Mở tour VR360"
                  den="/tour-360"
                />
              }
            />
          </div>
        )}
      </main>
    </div>
  );
}

function SoLieu({ so, nhan, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border border-line bg-panel px-4 py-2.5 text-left transition-colors hover:border-brand"
    >
      <dd className="font-display text-2xl font-semibold leading-none text-ink">{so ?? 0}</dd>
      <dt className="mt-1 text-xs text-ink-soft">{nhan}</dt>
    </button>
  );
}

function GhiChu({ children }) {
  return <p className="mb-6 text-sm leading-relaxed text-ink-soft">{children}</p>;
}

function Trong({ icon: Icon, tieuDe, moTa, nut, den }) {
  return (
    <div className="rounded-3xl border border-dashed border-line px-6 py-14 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-mist text-brand">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 font-display text-xl font-semibold text-ink">{tieuDe}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">{moTa}</p>
      <Link
        to={den}
        className="mt-6 inline-flex items-center rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-tren-brand transition-colors hover:bg-brand-deep"
      >
        {nut}
      </Link>
    </div>
  );
}

// ---------- Ảnh đại diện ----------
function DoiAnh({ nguoi, hoSo, khiDoi }) {
  const chonFile = useRef(null);
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState("");
  const tuTaiLen = Boolean(hoSo?.anh?.startsWith("/api/anh-dai-dien/"));

  const gui = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setLoi("Bạn chọn một tấm ảnh nhé.");
    setDangGui(true);
    setLoi("");
    try {
      khiDoi(await doiAnhDaiDien(await thuNhoAnh(file)));
    } catch (err) {
      setLoi(err.message || "Không đổi được ảnh.");
    } finally {
      setDangGui(false);
    }
  };

  const bo = async () => {
    setDangGui(true);
    setLoi("");
    try {
      khiDoi(await boAnhDaiDien());
    } catch (err) {
      setLoi(err.message);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative">
        <AnhDaiDien nguoi={nguoi} className="h-20 w-20 text-3xl ring-4 ring-panel sm:h-24 sm:w-24" />
        <button
          type="button"
          onClick={() => chonFile.current?.click()}
          disabled={dangGui || !hoSo}
          aria-label="Đổi ảnh đại diện"
          className="absolute -bottom-1 -right-1 grid h-9 w-9 place-items-center rounded-full border-2 border-panel bg-ink text-paper shadow-soft transition-transform hover:scale-105 disabled:opacity-60"
        >
          {dangGui ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
        </button>
        <input ref={chonFile} type="file" accept="image/*" className="hidden" onChange={gui} />
      </div>
      {tuTaiLen && (
        <button type="button" onClick={bo} disabled={dangGui} className="text-xs text-ink-faint underline-offset-2 hover:text-loi hover:underline">
          Bỏ ảnh
        </button>
      )}
      {loi && <p className="max-w-[10rem] text-center text-xs text-loi">{loi}</p>}
    </div>
  );
}

// ---------- Thẻ Hồ sơ ----------
const O_NHAP =
  "w-full rounded-xl border border-line bg-panel py-3 pl-11 pr-4 text-[0.9375rem] text-ink placeholder-ink-faint " +
  "outline-none transition-[border-color,box-shadow] focus:border-brand focus:ring-4 focus:ring-brand/10";

function O({ nhan, icon: Icon, goiY, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{nhan}</span>
      <span className="relative block">
        <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
        <input className={O_NHAP} {...props} />
      </span>
      {goiY && <span className="mt-1.5 block text-xs text-ink-faint">{goiY}</span>}
    </label>
  );
}

function The({ tieuDe, children, className = "" }) {
  return (
    <section className={`rounded-3xl border border-line bg-panel p-6 sm:p-7 ${className}`}>
      <h2 className="font-display text-xl font-semibold text-ink">{tieuDe}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function HoSo({ hoSo, khiLuu }) {
  const [hoTen, setHoTen] = useState(hoSo.ho_ten || "");
  const [soDienThoai, setSoDienThoai] = useState(hoSo.so_dien_thoai || "");
  const [noiSong, setNoiSong] = useState(hoSo.noi_song || "");
  const [trangThai, setTrangThai] = useState(""); // "" | dang-luu | da-luu
  const [loi, setLoi] = useState("");

  const doi =
    hoTen.trim() !== (hoSo.ho_ten || "") ||
    soDienThoai.trim() !== (hoSo.so_dien_thoai || "") ||
    noiSong.trim() !== (hoSo.noi_song || "");

  const luu = async (e) => {
    e.preventDefault();
    setLoi("");
    setTrangThai("dang-luu");
    try {
      const moi = await suaHoSo({ hoTen, soDienThoai, noiSong });
      khiLuu((cu) => ({ ...cu, ...moi }));
      setHoTen(moi.ho_ten || "");
      setSoDienThoai(moi.so_dien_thoai || "");
      setNoiSong(moi.noi_song || "");
      setTrangThai("da-luu");
    } catch (err) {
      setLoi(err.message);
      setTrangThai("");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <The tieuDe="Thông tin cá nhân">
        <form onSubmit={luu} className="space-y-5" noValidate>
          <O
            nhan="Họ và tên"
            icon={User}
            value={hoTen}
            onChange={(e) => (setHoTen(e.target.value), setTrangThai(""))}
            placeholder="Ví dụ: Trần Thị Hoa"
            autoComplete="name"
            maxLength={60}
          />
          <O
            nhan="Số điện thoại"
            icon={Phone}
            type="tel"
            inputMode="tel"
            value={soDienThoai}
            onChange={(e) => (setSoDienThoai(e.target.value), setTrangThai(""))}
            placeholder="Ví dụ: 0912 345 678"
            autoComplete="tel"
            maxLength={20}
            goiY="Không bắt buộc. Chỉ iMob và địa phương thấy, dùng khi cần liên hệ lại với bạn."
          />
          <O
            nhan="Nơi sinh sống"
            icon={MapPin}
            value={noiSong}
            onChange={(e) => (setNoiSong(e.target.value), setTrangThai(""))}
            placeholder="Chọn hoặc gõ xã/phường của bạn"
            list="goi-y-noi-song"
            maxLength={80}
            goiY="Sắp tới dùng để gửi khảo sát đúng người ở địa phương."
          />
          <datalist id="goi-y-noi-song">
            {diaPhuong.danhSach.map((d) => (
              <option key={d.khoa} value={d.hanhChinh || d.ten} />
            ))}
          </datalist>

          {loi && (
            <p role="alert" className="flex items-start gap-2.5 rounded-xl bg-loi-nen px-4 py-3 text-sm text-loi">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {loi}
            </p>
          )}

          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={!doi || trangThai === "dang-luu"}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-tren-brand transition-colors hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-50"
            >
              {trangThai === "dang-luu" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Lưu thay đổi
            </button>
            {trangThai === "da-luu" && !doi && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand">
                <Check className="h-4 w-4" aria-hidden="true" /> Đã lưu
              </span>
            )}
          </div>
        </form>
      </The>

      <div className="space-y-6">
        <The tieuDe="Tài khoản">
          <dl className="space-y-3 text-sm">
            <Dong nhan="Tên đăng nhập"><span className="font-mono">{hoSo.ten_dang_nhap}</span></Dong>
            {hoSo.email && <Dong nhan="Email">{hoSo.email}</Dong>}
            <Dong nhan="Cách đăng nhập">{hoSo.cach_dang_nhap === "google" ? "Google" : "Tên đăng nhập + mật khẩu"}</Dong>
            <Dong nhan="Tạo lúc">{ngayGio(hoSo.tao_luc)}</Dong>
            <Dong nhan="Lần đăng nhập gần nhất">{ngayGio(hoSo.dang_nhap_luc)}</Dong>
          </dl>
        </The>

        {hoSo.cach_dang_nhap === "mat_khau" && <DoiMatKhau ten={hoSo.ten_dang_nhap} />}

        <button
          type="button"
          onClick={dangXuat}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line px-5 py-3.5 text-sm font-semibold text-ink-soft transition-colors hover:border-loi hover:text-loi"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" /> Đăng xuất
        </button>
      </div>
    </div>
  );
}

function Dong({ nhan, children }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line pb-3 last:border-0 last:pb-0">
      <dt className="text-ink-soft">{nhan}</dt>
      <dd className="text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

function DoiMatKhau({ ten }) {
  const [cu, setCu] = useState("");
  const [moi, setMoi] = useState("");
  const [loi, setLoi] = useState("");
  const [xong, setXong] = useState(false);
  const [dangGui, setDangGui] = useState(false);

  const gui = async (e) => {
    e.preventDefault();
    setLoi("");
    setXong(false);
    if (moi.length < DAI_MAT_KHAU_TOI_THIEU) return setLoi(`Mật khẩu mới cần ít nhất ${DAI_MAT_KHAU_TOI_THIEU} ký tự.`);
    if (moi.trim().toLowerCase() === ten) return setLoi("Mật khẩu mới không được trùng tên đăng nhập.");
    setDangGui(true);
    try {
      await doiMatKhau(cu, moi);
      setCu("");
      setMoi("");
      setXong(true);
    } catch (err) {
      setLoi(err.message);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <The tieuDe="Đổi mật khẩu">
      <form onSubmit={gui} className="space-y-4" noValidate>
        <O nhan="Mật khẩu hiện tại" icon={KeyRound} type="password" value={cu} onChange={(e) => setCu(e.target.value)} autoComplete="current-password" />
        <O
          nhan="Mật khẩu mới"
          icon={KeyRound}
          type="password"
          value={moi}
          onChange={(e) => setMoi(e.target.value)}
          autoComplete="new-password"
          goiY={`Ít nhất ${DAI_MAT_KHAU_TOI_THIEU} ký tự, khác tên đăng nhập.`}
        />
        {loi && <p className="text-sm text-loi">{loi}</p>}
        {xong && (
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-brand">
            <Check className="h-4 w-4" aria-hidden="true" /> Đã đổi mật khẩu
          </p>
        )}
        <button
          type="submit"
          disabled={dangGui || !cu || !moi}
          className="inline-flex items-center gap-2 rounded-xl border border-line px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand disabled:opacity-50"
        >
          {dangGui && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Đổi mật khẩu
        </button>
      </form>
    </The>
  );
}

