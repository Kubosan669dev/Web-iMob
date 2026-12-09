"""Trang cá nhân của thành viên + Quản lý tài khoản trong /admin (09/12/2026).

HAI GỐC ĐƯỜNG DẪN, CỐ Ý TÁCH HẲN (cùng lý do như api_tu_lieu.py):

    /api/toi/...                 của THÀNH VIÊN — tên luôn lấy từ VÉ, không bao
                                 giờ nhận từ đường dẫn hay thân request, nên
                                 không ai đụng được vào dữ liệu người khác.

    /api/quan-tri/tai-khoan/...  của QUẢN TRỊ — gắn CHI_QUAN_TRI ở MỌI đường.

LỊCH SỬ CHAT ĐẾN TỪ ĐÂU: khung chat là của nền tảng anh Thắng (chatbot.imob.vn)
nhúng vào trang. Câu hỏi và câu trả lời không đi qua máy chủ này, nên trình
duyệt của chính người dùng đọc lại từ khung chat rồi gửi về
(src/components/chatbot/GhiLichSuChat.jsx). Hệ quả cần biết:
  · Đây là "người dùng tự khai" — ai cố tình gọi thẳng API vẫn ghi được nội
    dung tùy ý VÀO LỊCH SỬ CỦA CHÍNH MÌNH. Không hại ai khác, nên chấp nhận;
    chỉ giới hạn độ dài và số lượt để không ai làm đầy database.
  · Nền tảng đổi cấu trúc khung chat thì việc ghi lặng lẽ dừng. Lịch sử trống
    bất thường là dấu hiệu đầu tiên — xem ghi chú trong GhiLichSuChat.jsx.

Theo yêu cầu 09/12/2026, thành viên KHÔNG tự xoá được lịch sử. Xoá tài khoản
(chỉ quản trị làm được) thì lịch sử xoá theo.
"""

import re
import secrets
import time

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from pydantic import BaseModel

import auth
import db
from api_anh import _kiem_du_lieu_anh
from api_thanh_vien import (
    YeuCauSuaHoSo,
    _ra_ho_so,
    cach_dang_nhap,
    duong_dan_anh,
    ghi_ho_so,
    kiem_mat_khau_moi,
    tai_khoan_con_dung,
)

router = APIRouter(tags=["ca-nhan"])

CHI_QUAN_TRI = auth.chi_quan_tri("Chỉ tài khoản quản trị mới quản lý được tài khoản.")

# Ảnh đại diện đã được trình duyệt cắt vuông và thu về 256px WebP trước khi gửi
# (vài chục KB). 512KB là trần cho trường hợp trình duyệt cũ không nén được.
ANH_KIEU_CHO_PHEP = {"image/webp", "image/jpeg", "image/png"}
ANH_TOI_DA = 512 * 1024

DAI_CAU_HOI_TOI_DA = 2000
DAI_TRA_LOI_TOI_DA = 20000
MAU_KHOA = re.compile(r"^[a-z0-9][a-z0-9_-]{0,79}$")  # khoá địa phương / tour / cảnh

# Trần số lượt ghi mỗi giờ cho MỘT tài khoản. Người thật hỏi vài chục câu một
# giờ đã là nhiều; con số này chỉ để một script không đổ cả triệu dòng.
SO_CHAT_MOI_GIO = 120
SO_VR_MOI_GIO = 600
_dem_ghi: dict[tuple[str, str], list[float]] = {}


def _con_luot(ten: str, loai: str, toi_da: int) -> bool:
    bay_gio = time.time()
    ds = [t for t in _dem_ghi.get((ten, loai), []) if bay_gio - t < 3600]
    if len(ds) >= toi_da:
        _dem_ghi[(ten, loai)] = ds
        return False
    ds.append(bay_gio)
    _dem_ghi[(ten, loai)] = ds
    return True


def _can_db() -> None:
    if not db.co_db():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Máy chủ chưa cấu hình database.",
        )


def _gio(moc) -> str | None:
    return moc.isoformat() if moc else None


def _ra_muc(hang: dict) -> dict:
    return {**hang, "tao_luc": _gio(hang["tao_luc"])}


def _don_chu(tho: str, toi_da: int) -> str:
    """Bỏ ký tự điều khiển trừ xuống dòng, cắt độ dài, gọn đầu đuôi."""
    sach = "".join(c for c in (tho or "") if c in "\n\t" or c >= " ")
    return sach.strip()[:toi_da]


# ============================================================
# Ảnh đại diện
# ============================================================
async def _doc_anh(file: UploadFile) -> tuple[str, bytes]:
    kieu = (file.content_type or "").split(";")[0].strip().lower()
    if kieu not in ANH_KIEU_CHO_PHEP:
        raise HTTPException(status_code=400, detail="Ảnh đại diện chỉ nhận JPG, PNG hoặc WebP.")
    du_lieu = await file.read(ANH_TOI_DA + 1)
    if not du_lieu:
        raise HTTPException(status_code=400, detail="File rỗng.")
    if len(du_lieu) > ANH_TOI_DA:
        raise HTTPException(status_code=413, detail="Ảnh nặng quá 512KB.")
    if not _kiem_du_lieu_anh(kieu, du_lieu):
        raise HTTPException(status_code=400, detail="Nội dung file không phải là ảnh.")
    return kieu, du_lieu


@router.post("/api/toi/anh-dai-dien")
async def doi_anh_dai_dien(file: UploadFile = File(...), ten: str = Depends(auth.yeu_cau_dang_nhap)):
    _can_db()
    tai_khoan_con_dung(ten)
    kieu, du_lieu = await _doc_anh(file)
    ma = secrets.token_urlsafe(12)
    db.luu_anh_dai_dien(ten, ma, kieu, du_lieu)
    return _ra_ho_so(db.lay_nguoi_dung(ten))


@router.delete("/api/toi/anh-dai-dien")
def bo_anh_dai_dien(ten: str = Depends(auth.yeu_cau_dang_nhap)):
    _can_db()
    tai_khoan_con_dung(ten)
    db.xoa_anh_dai_dien(ten)
    return _ra_ho_so(db.lay_nguoi_dung(ten))


@router.get("/api/anh-dai-dien/{ma}")
def xem_anh_dai_dien(ma: str):
    """CÔNG KHAI (thẻ <img> không gửi vé được). Mã ngẫu nhiên và đổi mỗi lần
    thay ảnh, nên cache lâu được: ảnh mới luôn ở địa chỉ mới."""
    anh = db.lay_anh_dai_dien(ma)
    if anh is None:
        raise HTTPException(status_code=404, detail="Không có ảnh này.")
    return Response(
        content=bytes(anh["du_lieu"]),
        media_type=anh["kieu"],
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
        },
    )


# ============================================================
# Lịch sử của chính mình
# ============================================================
class YeuCauGhiChat(BaseModel):
    dia_phuong: str = ""
    cau_hoi: str
    tra_loi: str


class YeuCauGhiVr(BaseModel):
    tour: str
    diem: str
    ten_tour: str = ""
    ten_diem: str = ""


@router.post("/api/toi/lich-su-chat", status_code=204)
def ghi_chat(yeu_cau: YeuCauGhiChat, ten: str = Depends(auth.yeu_cau_dang_nhap)):
    _can_db()
    tai_khoan_con_dung(ten)
    cau_hoi = _don_chu(yeu_cau.cau_hoi, DAI_CAU_HOI_TOI_DA)
    tra_loi = _don_chu(yeu_cau.tra_loi, DAI_TRA_LOI_TOI_DA)
    dia_phuong = yeu_cau.dia_phuong.strip().lower()
    if not cau_hoi or not tra_loi:
        raise HTTPException(status_code=400, detail="Thiếu câu hỏi hoặc câu trả lời.")
    if dia_phuong and not MAU_KHOA.match(dia_phuong):
        dia_phuong = ""
    if not _con_luot(ten, "chat", SO_CHAT_MOI_GIO):
        raise HTTPException(status_code=429, detail="Ghi lịch sử quá nhiều trong một giờ.")
    db.them_lich_su_chat(ten, dia_phuong, cau_hoi, tra_loi)
    return None


@router.post("/api/toi/lich-su-vr", status_code=204)
def ghi_vr(yeu_cau: YeuCauGhiVr, ten: str = Depends(auth.yeu_cau_dang_nhap)):
    _can_db()
    tai_khoan_con_dung(ten)
    tour, diem = yeu_cau.tour.strip().lower(), yeu_cau.diem.strip().lower()
    if not MAU_KHOA.match(tour) or not MAU_KHOA.match(diem):
        raise HTTPException(status_code=400, detail="Tour hoặc điểm không hợp lệ.")
    if not _con_luot(ten, "vr", SO_VR_MOI_GIO):
        raise HTTPException(status_code=429, detail="Ghi lịch sử quá nhiều trong một giờ.")
    db.them_lich_su_vr(ten, tour, diem, _don_chu(yeu_cau.ten_tour, 120), _don_chu(yeu_cau.ten_diem, 120))
    return None


def _trang(ds: list[dict], gioi_han: int) -> dict:
    """{"muc": [...], "con": bool} — "con" = còn mục cũ hơn để tải tiếp."""
    return {"muc": [_ra_muc(h) for h in ds[:gioi_han]], "con": len(ds) > gioi_han}


@router.get("/api/toi/lich-su-chat")
def xem_chat(
    truoc: int | None = Query(None, ge=1),
    gioi_han: int = Query(20, ge=1, le=100),
    ten: str = Depends(auth.yeu_cau_dang_nhap),
):
    _can_db()
    tai_khoan_con_dung(ten)
    return _trang(db.lich_su_chat(ten, truoc, gioi_han + 1), gioi_han)


@router.get("/api/toi/lich-su-vr")
def xem_vr(
    truoc: int | None = Query(None, ge=1),
    gioi_han: int = Query(30, ge=1, le=100),
    ten: str = Depends(auth.yeu_cau_dang_nhap),
):
    _can_db()
    tai_khoan_con_dung(ten)
    return _trang(db.lich_su_vr(ten, truoc, gioi_han + 1), gioi_han)


# ============================================================
# QUẢN TRỊ — quản lý tài khoản
# ============================================================
def _ra_tai_khoan(n: dict, dem: dict | None = None) -> dict:
    """KHÔNG BAO GIỜ trả mat_khau_hash hay google_sub ra ngoài."""
    dem = dem or n
    return {
        "ten_dang_nhap": n["ten_dang_nhap"],
        "vai_tro": n["vai_tro"],
        "ho_ten": n.get("ho_ten") or "",
        "email": n.get("email"),
        "so_dien_thoai": n.get("so_dien_thoai"),
        "noi_song": n.get("noi_song"),
        "anh": duong_dan_anh(n),
        "cach_dang_nhap": cach_dang_nhap(n),
        "bi_khoa": bool(n.get("bi_khoa")),
        "tao_luc": _gio(n.get("tao_luc")),
        "dang_nhap_luc": _gio(n.get("dang_nhap_luc")),
        "so_cau_hoi": int(dem.get("so_cau_hoi") or 0),
        "so_luot_vr": int(dem.get("so_luot_vr") or 0),
    }


def _lay_thanh_vien(ten: str, cho_ca_quan_tri: bool = False) -> dict:
    nguoi = db.lay_nguoi_dung(ten)
    if nguoi is None:
        raise HTTPException(status_code=404, detail="Không có tài khoản này.")
    if not cho_ca_quan_tri and nguoi["vai_tro"] != auth.VAI_THANH_VIEN:
        # Tài khoản quản trị do biến môi trường ADMIN_USER/ADMIN_PASSWORD đặt;
        # sửa ở đây thì lần khởi động sau cũng bị ghi đè lại.
        raise HTTPException(
            status_code=400,
            detail="Tài khoản quản trị không sửa ở đây (đặt bằng biến môi trường trên máy chủ).",
        )
    return nguoi


@router.get("/api/quan-tri/tai-khoan", dependencies=[Depends(CHI_QUAN_TRI)])
def qt_danh_sach(
    tim: str = Query("", max_length=100),
    trang: int = Query(1, ge=1),
    moi_trang: int = Query(30, ge=1, le=100),
):
    _can_db()
    ds, tong = db.danh_sach_tai_khoan(tim.strip(), moi_trang, (trang - 1) * moi_trang)
    return {"muc": [_ra_tai_khoan(n) for n in ds], "tong": tong, "trang": trang, "moi_trang": moi_trang}


@router.get("/api/quan-tri/tai-khoan/{ten}", dependencies=[Depends(CHI_QUAN_TRI)])
def qt_chi_tiet(ten: str):
    _can_db()
    nguoi = _lay_thanh_vien(ten, cho_ca_quan_tri=True)
    return _ra_tai_khoan(nguoi, db.dem_lich_su(nguoi["ten_dang_nhap"]))


@router.put("/api/quan-tri/tai-khoan/{ten}", dependencies=[Depends(CHI_QUAN_TRI)])
def qt_sua(ten: str, yeu_cau: YeuCauSuaHoSo):
    _can_db()
    nguoi = _lay_thanh_vien(ten)
    moi = ghi_ho_so(nguoi["ten_dang_nhap"], yeu_cau)
    return _ra_tai_khoan(moi, db.dem_lich_su(moi["ten_dang_nhap"]))


class YeuCauKhoa(BaseModel):
    bi_khoa: bool


@router.put("/api/quan-tri/tai-khoan/{ten}/khoa", dependencies=[Depends(CHI_QUAN_TRI)])
def qt_khoa(ten: str, yeu_cau: YeuCauKhoa):
    _can_db()
    nguoi = _lay_thanh_vien(ten)
    db.dat_khoa(nguoi["ten_dang_nhap"], yeu_cau.bi_khoa)
    return qt_chi_tiet(nguoi["ten_dang_nhap"])


class YeuCauDatMatKhau(BaseModel):
    mat_khau_moi: str


@router.put("/api/quan-tri/tai-khoan/{ten}/mat-khau", status_code=204, dependencies=[Depends(CHI_QUAN_TRI)])
def qt_dat_mat_khau(ten: str, yeu_cau: YeuCauDatMatKhau):
    """Đặt mật khẩu mới cho người quên. Không cần mật khẩu cũ — đó là cả mục
    đích. Quản trị tự báo mật khẩu mới cho người đó và dặn họ đổi lại."""
    _can_db()
    nguoi = _lay_thanh_vien(ten)
    if nguoi["mat_khau_hash"] == db.MAT_KHAU_GOOGLE:
        raise HTTPException(
            status_code=400,
            detail="Tài khoản này đăng nhập bằng Google, không có mật khẩu để đặt lại.",
        )
    loi = kiem_mat_khau_moi(yeu_cau.mat_khau_moi, nguoi["ten_dang_nhap"].lower())
    if loi:
        raise HTTPException(status_code=400, detail=loi)
    db.doi_mat_khau(nguoi["ten_dang_nhap"], auth.bam_mat_khau(yeu_cau.mat_khau_moi))
    return None


@router.delete("/api/quan-tri/tai-khoan/{ten}/anh-dai-dien", dependencies=[Depends(CHI_QUAN_TRI)])
def qt_bo_anh(ten: str):
    """Gỡ ảnh tự tải lên không phù hợp. (Ảnh Google thì không gỡ được ở đây:
    lần đăng nhập sau Google lại gửi về.)"""
    _can_db()
    nguoi = _lay_thanh_vien(ten)
    db.xoa_anh_dai_dien(nguoi["ten_dang_nhap"])
    return qt_chi_tiet(nguoi["ten_dang_nhap"])


@router.delete("/api/quan-tri/tai-khoan/{ten}", status_code=204, dependencies=[Depends(CHI_QUAN_TRI)])
def qt_xoa(ten: str):
    _can_db()
    nguoi = _lay_thanh_vien(ten)
    db.xoa_tai_khoan(nguoi["ten_dang_nhap"])
    return None


@router.get("/api/quan-tri/tai-khoan/{ten}/lich-su-chat", dependencies=[Depends(CHI_QUAN_TRI)])
def qt_chat(ten: str, truoc: int | None = Query(None, ge=1), gioi_han: int = Query(20, ge=1, le=100)):
    _can_db()
    nguoi = _lay_thanh_vien(ten, cho_ca_quan_tri=True)
    return _trang(db.lich_su_chat(nguoi["ten_dang_nhap"], truoc, gioi_han + 1), gioi_han)


@router.get("/api/quan-tri/tai-khoan/{ten}/lich-su-vr", dependencies=[Depends(CHI_QUAN_TRI)])
def qt_vr(ten: str, truoc: int | None = Query(None, ge=1), gioi_han: int = Query(30, ge=1, le=100)):
    _can_db()
    nguoi = _lay_thanh_vien(ten, cho_ca_quan_tri=True)
    return _trang(db.lich_su_vr(nguoi["ten_dang_nhap"], truoc, gioi_han + 1), gioi_han)
