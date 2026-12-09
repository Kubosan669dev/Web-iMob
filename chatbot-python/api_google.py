"""Đăng nhập bằng tài khoản Google (09/12/2026).

CÁCH CHẠY, cho người mới:

  1. Trang /dang-nhap hiện nút "Tiếp tục với Google" (thư viện của Google,
     accounts.google.com/gsi/client). Người dùng chọn tài khoản.
  2. Google trả cho TRÌNH DUYỆT một "ID token": một JWT do Google ký bằng khóa
     RSA, ghi mã tài khoản (sub), email, tên, hạn dùng, và cấp cho ứng dụng nào
     (aud = Client ID của imob.vn).
  3. Trình duyệt gửi nguyên token đó lên POST /api/dang-nhap-google.
  4. Ở đây KIỂM CHỮ KÝ bằng khóa công khai Google công bố tại
     googleapis.com/oauth2/v3/certs, rồi kiểm aud, iss, hạn, email đã xác minh.
  5. Qua hết thì tìm tài khoản gắn với sub đó (lần đầu thì tạo), rồi phát vé
     của CHÍNH MÌNH (auth.tao_ve) y như đăng nhập bằng mật khẩu. Từ đây mọi thứ
     khác trên website không cần biết người này vào bằng cửa nào.

KHÔNG CẦN "Client secret". Secret chỉ dùng cho kiểu đăng nhập chuyển hướng
(server đổi mã lấy token). Kiểu này Google ký sẵn token, mình chỉ kiểm chữ ký
bằng khóa CÔNG KHAI — nên máy chủ không giữ bí mật nào của Google cả.

Client ID là mã công khai (nằm sẵn trong mã JavaScript gửi về mọi trình duyệt),
nên để làm giá trị mặc định ở đây được. Đổi sang ứng dụng Google khác thì đặt
biến môi trường GOOGLE_CLIENT_ID, và nhớ sửa cả src/utils/constants.js.

KHÔNG TỰ GỘP với tài khoản mật khẩu có sẵn. Tài khoản cũ không lưu email, nên
không có gì chứng minh "nam.tran" đăng ký hôm trước và nam.tran@gmail.com hôm
nay là cùng một người. Gộp theo tên là trao tài khoản người khác cho bất kỳ ai
có Gmail trùng tên — nên Google luôn ra tài khoản MỚI.
"""

import cau_hinh  # noqa: F401  — nạp .env trước khi đọc os.getenv

import logging
import os
import re

import jwt
from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel

import auth
import db
from api_thanh_vien import DAI_TEN_TOI_DA, don_ho_ten, duong_dan_anh, kiem_ten

log = logging.getLogger(__name__)
router = APIRouter(tags=["thanh-vien"])

GOOGLE_CLIENT_ID = os.getenv(
    "GOOGLE_CLIENT_ID",
    "898773352195-g18c8ge3tad414jjhokrnb097jm306cr.apps.googleusercontent.com",
).strip()

# Google ghi iss theo MỘT TRONG HAI dạng này, tùy lúc. Tài liệu của Google nói rõ
# phải nhận cả hai.
ISS_HOP_LE = {"accounts.google.com", "https://accounts.google.com"}

MAU_ANH_GOOGLE = re.compile(r"^https://lh\d\.googleusercontent\.com/[\w\-./=~%]+$")

DIA_CHI_KHOA_GOOGLE = "https://www.googleapis.com/oauth2/v3/certs"

# Tạo MỘT LẦN rồi dùng lại: PyJWKClient tự nhớ bộ khóa (mặc định 5 phút), nên
# không phải gọi sang Google mỗi lần có người đăng nhập. Google xoay khóa vài
# tuần một lần; gặp token ký bằng khóa lạ thì thư viện tự tải lại bộ khóa.
_khoa_google = jwt.PyJWKClient(DIA_CHI_KHOA_GOOGLE, cache_keys=True, timeout=10)


class LoiVeGoogle(Exception):
    """Token không dùng được. Câu lỗi đọc được, đưa thẳng cho người dùng."""


def _lay_khoa_that(token: str):
    try:
        return _khoa_google.get_signing_key_from_jwt(token).key
    except jwt.PyJWKClientConnectionError as e:
        # Lỗi phía mình (mạng ra ngoài hỏng), không phải lỗi của người dùng.
        log.error("Không tải được khóa công khai của Google: %s", e)
        raise
    except jwt.PyJWKClientError as e:
        raise LoiVeGoogle("Phiên đăng nhập Google không hợp lệ.") from e


def kiem_ve_google(token: str, lay_khoa=_lay_khoa_that) -> dict:
    """Kiểm ID token của Google. Trả về các trường đã tin được, hoặc ném LoiVeGoogle.

    lay_khoa tách ra thành tham số CHỈ để bộ test ký token bằng khóa tự sinh mà
    không cần mạng. Đường dẫn thật luôn dùng giá trị mặc định.
    """
    if not token or len(token) > 4096:
        raise LoiVeGoogle("Phiên đăng nhập Google không hợp lệ.")
    try:
        du = jwt.decode(
            token,
            lay_khoa(token),
            # Ghi cứng RS256. Để thư viện tin thuật toán ghi trong token là mở
            # cửa cho kiểu tấn công đổi "alg" sang HS256/none.
            algorithms=["RS256"],
            audience=GOOGLE_CLIENT_ID,
            options={"require": ["exp", "iat", "iss", "aud", "sub"]},
            leeway=60,  # đồng hồ máy chủ lệch vài chục giây không làm hỏng
        )
    except jwt.ExpiredSignatureError as e:
        raise LoiVeGoogle("Phiên đăng nhập Google đã hết hạn. Bạn bấm lại nút Google nhé.") from e
    except jwt.InvalidTokenError as e:
        raise LoiVeGoogle("Phiên đăng nhập Google không hợp lệ.") from e

    if du.get("iss") not in ISS_HOP_LE:
        raise LoiVeGoogle("Phiên đăng nhập Google không hợp lệ.")
    # email_verified = false nghĩa là Google chưa chắc người này sở hữu địa chỉ
    # đó. Không nhận, để không ai mượn email của người khác làm danh tính.
    if du.get("email_verified") is not True or not du.get("email"):
        raise LoiVeGoogle("Email của tài khoản Google này chưa được xác minh.")

    anh = str(du.get("picture") or "")
    return {
        "sub": str(du["sub"]),
        "email": str(du["email"]).strip().lower(),
        "ten": str(du.get("name") or ""),
        # Chỉ nhận ảnh nằm trên máy chủ ảnh của Google. Địa chỉ này sẽ được
        # đặt thẳng vào thẻ <img> cho người khác xem (trang quản trị), nên
        # không để lọt một đường dẫn tùy ý nào.
        "anh": anh if MAU_ANH_GOOGLE.match(anh) else "",
    }


def goc_ten_tu_email(email: str) -> str:
    """Phần trước @ của email, làm sạch cho khớp luật tên đăng nhập.

    'Nam.Tran+abc@gmail.com' -> 'nam.tran'. Không hợp luật hoặc là tên bị giữ
    chỗ (admin@..., hotro@...) thì dùng 'thanhvien' — tên đăng nhập của người
    dùng Google không ai phải gõ, nên không cần đẹp, chỉ cần không trùng.
    """
    phan = email.split("@", 1)[0].split("+", 1)[0].lower()
    phan = re.sub(r"[^a-z0-9._-]", "", phan)
    phan = re.sub(r"^[^a-z0-9]+", "", phan)
    # Chừa 3 ký tự cho số đuôi khi tên đã có người dùng (nam.tran2 ... nam.tran999).
    phan = phan[: DAI_TEN_TOI_DA - 3].rstrip("._-")
    if kiem_ten(phan) is not None:
        return "thanhvien"
    return phan


def cac_ten_thu(goc: str):
    """goc, goc2, goc3, ... — thứ tự thử khi tạo tài khoản."""
    yield goc
    for so in range(2, 1000):
        yield f"{goc}{so}"


class YeuCauGoogle(BaseModel):
    credential: str


class KetQuaGoogle(BaseModel):
    ve: str
    het_han_sau: int
    ten_dang_nhap: str
    vai_tro: str
    ho_ten: str
    anh: str | None = None
    moi: bool  # True nếu vừa tạo tài khoản lần đầu


def _phat_ve(nguoi: dict, moi: bool, anh: str = "") -> dict:
    if nguoi.get("bi_khoa"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản này đang bị khoá. Bạn liên hệ iMob để biết thêm.",
        )
    db.ghi_nhan_dang_nhap(nguoi["ten_dang_nhap"])
    if anh != (nguoi.get("anh_google") or ""):
        db.dat_anh_google(nguoi["ten_dang_nhap"], anh)
        nguoi = {**nguoi, "anh_google": anh or None}
    ve, het_han_sau = auth.tao_ve(nguoi["ten_dang_nhap"], nguoi["vai_tro"])
    return {
        "ve": ve,
        "het_han_sau": het_han_sau,
        "ten_dang_nhap": nguoi["ten_dang_nhap"],
        "vai_tro": nguoi["vai_tro"],
        "ho_ten": nguoi.get("ho_ten") or "",
        "anh": duong_dan_anh(nguoi),
        "moi": moi,
    }


@router.post("/api/dang-nhap-google", response_model=KetQuaGoogle)
def dang_nhap_google(yeu_cau: YeuCauGoogle, request: Request):
    if not db.co_db():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Máy chủ chưa cấu hình database nên chưa đăng nhập được.",
        )

    try:
        thong_tin = kiem_ve_google(yeu_cau.credential)
    except LoiVeGoogle as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e)) from e
    except jwt.PyJWKClientConnectionError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Máy chủ tạm thời không liên lạc được với Google. Bạn thử lại sau ít phút.",
        ) from e

    # Đã có tài khoản gắn với Google này -> vào luôn.
    nguoi = db.lay_nguoi_dung_google(thong_tin["sub"])
    if nguoi is not None:
        return _phat_ve(nguoi, moi=False, anh=thong_tin["anh"])

    # Lần đầu -> tạo. KHÔNG áp giới hạn 3 lần đăng ký/giờ/IP như /api/dang-ky:
    # mỗi tài khoản ở đây cần một tài khoản Google thật đã xác minh email, nên
    # không ai tạo hàng loạt được; còn cả văn phòng chung một IP thì sẽ vướng.
    ho_ten = don_ho_ten(thong_tin["ten"])
    for ten in cac_ten_thu(goc_ten_tu_email(thong_tin["email"])):
        nguoi = db.them_thanh_vien_google(ten, ho_ten, thong_tin["sub"], thong_tin["email"])
        if nguoi is not None:
            log.info("Tạo tài khoản Google mới: %s", ten)
            return _phat_ve(nguoi, moi=True, anh=thong_tin["anh"])
        # Vướng: có thể chính người này vừa được tạo ở một lần bấm song song.
        nguoi = db.lay_nguoi_dung_google(thong_tin["sub"])
        if nguoi is not None:
            return _phat_ve(nguoi, moi=False, anh=thong_tin["anh"])
        # Còn lại là tên đã có người dùng -> thử tên kế tiếp.

    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Không tạo được tên đăng nhập cho tài khoản này. Bạn liên hệ iMob giúp nhé.",
    )
