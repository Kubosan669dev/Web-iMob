import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, Loader2, RotateCcw } from "lucide-react";
import diaPhuong from "../../data/diaPhuong.json";

// ============================================================
// Danh sách lịch sử hỏi AI và VR360 — 09/12/2026.
// DÙNG CHUNG cho trang cá nhân (/tai-khoan) và /admin → Tài khoản: hai nơi
// nhận hàm `tai(truoc)` khác nhau (API của chính mình / API quản trị), còn
// cách hiện thì một. Máy chủ trả {muc, con}: "con" = còn mục cũ hơn.
// ============================================================

const DIA_PHUONG = Object.fromEntries(diaPhuong.danhSach.map((d) => [d.khoa, d]));

function ngay(chuoi) {
  const d = new Date(chuoi);
  const homNay = new Date();
  const homQua = new Date(Date.now() - 86400000);
  const cung = (a, b) => a.toDateString() === b.toDateString();
  if (cung(d, homNay)) return "Hôm nay";
  if (cung(d, homQua)) return "Hôm qua";
  return d.toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" });
}

const gio = (chuoi) => new Date(chuoi).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

// Gom các mục liền nhau cùng ngày dưới một tiêu đề ngày.
function theoNgay(muc) {
  const nhom = [];
  for (const m of muc) {
    const n = ngay(m.tao_luc);
    if (nhom.at(-1)?.ngay !== n) nhom.push({ ngay: n, muc: [] });
    nhom.at(-1).muc.push(m);
  }
  return nhom;
}

function useTaiTheoTrang(tai) {
  const [muc, setMuc] = useState([]);
  const [con, setCon] = useState(false);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState("");

  const taiThem = useCallback(
    async (truoc) => {
      setDangTai(true);
      setLoi("");
      try {
        const kq = await tai(truoc);
        setMuc((cu) => (truoc ? [...cu, ...kq.muc] : kq.muc));
        setCon(kq.con);
      } catch (e) {
        setLoi(e.message);
      } finally {
        setDangTai(false);
      }
    },
    [tai],
  );

  useEffect(() => {
    taiThem();
  }, [taiThem]);

  return { muc, con, dangTai, loi, taiTiep: () => taiThem(muc.at(-1)?.id) };
}

function ChanDanhSach({ con, dangTai, loi, taiTiep, coMuc }) {
  if (loi) return <p className="rounded-xl bg-loi-nen px-4 py-3 text-sm text-loi">{loi}</p>;
  if (dangTai)
    return (
      <p className="flex items-center justify-center gap-2 py-8 text-sm text-ink-soft">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang tải…
      </p>
    );
  if (con)
    return (
      <button
        type="button"
        onClick={taiTiep}
        className="mx-auto mt-2 flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-brand hover:text-brand"
      >
        <ChevronDown className="h-4 w-4" aria-hidden="true" /> Xem cũ hơn
      </button>
    );
  return coMuc ? <p className="pt-2 text-center text-xs text-ink-faint">Hết lịch sử.</p> : null;
}

function TieuDeNgay({ children }) {
  return (
    <h3 className="sticky top-16 z-[1] -mx-1 mb-3 bg-paper/95 px-1 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint backdrop-blur">
      {children}
    </h3>
  );
}

// ---------- Lịch sử hỏi AI ----------
// Câu hỏi đã được trang Hỏi đáp gắn tên địa phương ở đầu ("Yên Tử: ..."). Bỏ
// đi khi hiện và khi "Hỏi lại", không thì hỏi lại sẽ thành "Yên Tử: Yên Tử: ...".
function boTienTo(cau, dp) {
  return dp && cau.startsWith(`${dp.ten}: `) ? cau.slice(dp.ten.length + 2) : cau;
}

function MotLuotChat({ m, choHoiLai }) {
  const [mo, setMo] = useState(false);
  const dp = DIA_PHUONG[m.dia_phuong];
  const cau = boTienTo(m.cau_hoi, dp);
  const dai = m.tra_loi.length > 280;
  return (
    <li className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div className="flex items-center gap-2 text-xs text-ink-faint">
        {dp && <span className="rounded-full bg-brand-soft px-2 py-0.5 font-medium text-brand">{dp.ten}</span>}
        <span>{gio(m.tao_luc)}</span>
      </div>
      <p className="mt-2.5 font-semibold leading-snug text-ink">{cau}</p>
      <div className="relative mt-2">
        <p
          className={`whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink-soft ${
            dai && !mo ? "line-clamp-4" : ""
          }`}
        >
          {m.tra_loi}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {dai && (
          <button
            type="button"
            onClick={() => setMo((v) => !v)}
            aria-expanded={mo}
            className="font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline"
          >
            {mo ? "Thu gọn" : "Đọc hết câu trả lời"}
          </button>
        )}
        {choHoiLai && (
          <Link
            to={`/hoi-dap/${dp ? dp.khoa : "yen-tu"}?hoi=${encodeURIComponent(cau)}`}
            className="inline-flex items-center gap-1 font-medium text-brand underline-offset-2 hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Hỏi lại
          </Link>
        )}
      </div>
    </li>
  );
}

export function LichSuChat({ tai, choHoiLai = false, trong }) {
  const { muc, ...chan } = useTaiTheoTrang(tai);
  if (!chan.dangTai && !chan.loi && muc.length === 0) return trong ?? null;
  return (
    <div>
      {theoNgay(muc).map((n) => (
        <section key={n.ngay} className="mb-6">
          <TieuDeNgay>{n.ngay}</TieuDeNgay>
          <ul className="space-y-3">
            {n.muc.map((m) => (
              <MotLuotChat key={m.id} m={m} choHoiLai={choHoiLai} />
            ))}
          </ul>
        </section>
      ))}
      <ChanDanhSach {...chan} coMuc={muc.length > 0} />
    </div>
  );
}

// ---------- Lịch sử VR360 ----------
export function LichSuVr({ tai, choXemLai = false, trong }) {
  const { muc, ...chan } = useTaiTheoTrang(tai);
  if (!chan.dangTai && !chan.loi && muc.length === 0) return trong ?? null;
  return (
    <div>
      {theoNgay(muc).map((n) => (
        <section key={n.ngay} className="mb-6">
          <TieuDeNgay>{n.ngay}</TieuDeNgay>
          <ul className="grid gap-3 sm:grid-cols-2">
            {n.muc.map((m) => {
              const anh = DIA_PHUONG[m.tour]?.anh;
              const noiDung = (
                <>
                  <span className="relative block h-24 overflow-hidden bg-[#1b2a22]">
                    {anh && (
                      <img
                        src={anh}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                      />
                    )}
                    <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                    <span className="absolute bottom-2 left-3 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-white/85">
                      VR360 {m.ten_tour || m.tour}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-3 px-4 py-3">
                    <span>
                      <span className="block font-semibold leading-snug text-ink">{m.ten_diem || m.diem}</span>
                      <span className="text-xs text-ink-faint">{gio(m.tao_luc)}</span>
                    </span>
                    {choXemLai && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-brand">
                        Xem lại <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </span>
                </>
              );
              return (
                <li key={m.id} className="group overflow-hidden rounded-2xl border border-line bg-panel">
                  {choXemLai ? (
                    <Link
                      to={`/tour-360?tour=${encodeURIComponent(m.tour)}&diem=${encodeURIComponent(m.diem)}`}
                      className="block"
                    >
                      {noiDung}
                    </Link>
                  ) : (
                    noiDung
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <ChanDanhSach {...chan} coMuc={muc.length > 0} />
    </div>
  );
}
