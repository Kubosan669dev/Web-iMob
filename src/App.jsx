import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { MotionConfig } from "motion/react";
import Layout from "./components/layout/Layout.jsx";
import ScrollToTop from "./components/util/ScrollToTop.jsx";
import ChuyenHuongCu from "./components/util/ChuyenHuongCu.jsx";
import HomePage from "./pages/HomePage.jsx";
import { NoiDungProvider } from "./context/NoiDungContext.jsx";
import { BangMauProvider } from "./context/BangMauContext.jsx";

// Trang chat cả màn hình (giai đoạn 2, 16/11/2026).
const HoiDapPage = lazy(() => import("./pages/HoiDapPage.jsx"));

// Trang "Về chúng tôi" = trang chủ cũ (từ 13/11/2026, xem pages/HomePage.jsx).
const VeChungToiPage = lazy(() => import("./pages/VeChungToiPage.jsx"));

// Các trang dịch vụ tách bundle bằng lazy() — khách vào trang chủ không tải
// kèm. Nội dung từng trang đọc từ data/servicePages.json.
const ZaloMiniAppPage = lazy(() => import("./pages/ZaloMiniAppPage.jsx"));
const SoftwareHardwarePage = lazy(
  () => import("./pages/SoftwareHardwarePage.jsx"),
);
const DigitalTransformationPage = lazy(
  () => import("./pages/DigitalTransformationPage.jsx"),
);
// Trang chi tiết Trợ lý AI địa phương; nội dung lấy từ servicePages.json.
const TroLyDiaPhuongPage = lazy(
  () => import("./pages/TroLyDiaPhuongPage.jsx"),
);
// Hai trang thêm 21/08/2026 từ tài liệu công ty gửi. /robot là đích thật cho
// mục thứ 4 trong bảy mục ở trang chủ — trước đó mục đó chỉ dẫn về form liên
// hệ vì chưa có trang nào để đi tới.
const RobotPage = lazy(() => import("./pages/RobotPage.jsx"));
const Vr360Page = lazy(() => import("./pages/Vr360Page.jsx"));
// Trang tour 360° (16/10/2026) — đích của mục "VR360" riêng trên thanh menu:
// danh sách điểm ngắm bên trái, tour Panoee bên phải.
const TourVr360Page = lazy(() => import("./pages/TourVr360Page.jsx"));
// Đăng nhập / đăng ký người dùng website (làm lại 18/11/2026).
const TaiKhoanPage = lazy(() => import("./pages/TaiKhoanPage.jsx"));
const TrangCaNhanPage = lazy(() => import("./pages/TrangCaNhanPage.jsx"));

// Tin tức: MỘT trang cho cả "Tin công ty" và "Câu chuyện khách hàng" (gộp
// 16/11/2026, xem pages/TinTucPage.jsx). Nội dung trong bảng bai_viet, soạn ở
// /admin. lazy() — khách vào trang chủ không tải kèm.
const TinTucPage = lazy(() => import("./pages/TinTucPage.jsx"));
const BaiVietPage = lazy(() => import("./pages/BaiVietPage.jsx"));

// Trang pháp lý (Chính sách bảo mật / Điều khoản dịch vụ) — cùng một component
// LegalPage, khác nhau ở prop slug. Nội dung đọc từ data/legalPages.json.
const LegalPage = lazy(() => import("./pages/LegalPage.jsx"));

// Style-guide nội bộ: tách khỏi bundle chính bằng lazy() vì khách
// truy cập trang chủ không bao giờ cần tới nó.
const UiKitPage = lazy(() => import("./pages/UiKitPage.jsx"));

// Trang quản trị nội dung. Cũng lazy() — khách vào xem website không bao giờ
// cần tới, và bundle của nó khá nặng (nhiều form). Không có trong menu;
// public/robots.txt chặn Google lập chỉ mục đường dẫn này.
const AdminPage = lazy(() => import("./pages/AdminPage.jsx"));

// App: khai báo router tổng.
//
// MotionConfig reducedMotion="user" — MỘT dòng, áp cho MỌI component motion
// trong site: ai bật "giảm chuyển động" trong cài đặt hệ điều hành thì các
// hiệu ứng trượt/phóng to tự tắt (chỉ còn fade), không phải sửa từng file.
// (Hiệu ứng CSS thuần — float, drift — chặn riêng trong index.css.)
export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      {/* NoiDungProvider bọc NGOÀI router: nội dung (thông tin công ty, trang
          pháp lý) chỉ tải một lần cho cả site, chuyển trang không tải lại. */}
      <NoiDungProvider>
        {/* BangMauProvider nằm TRONG NoiDungProvider vì nó đọc bảng màu chính
            thức từ nội dung, và nằm NGOÀI router vì màu áp cho cả site — kể cả
            trang /admin, để không phải nhớ hai bộ màu. */}
        <BangMauProvider>
          <BrowserRouter>
            <ScrollToTop />
            {/* Link cũ -> trang mới (bảng: data/chuyenHuong.json). */}
            <ChuyenHuongCu>
            <Suspense fallback={null}>
              <Routes>
                {/* Các trang chính dùng chung Layout (Navbar + Footer) */}
                <Route element={<Layout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/ve-chung-toi" element={<VeChungToiPage />} />
                  <Route path="/hoi-dap" element={<HoiDapPage />} />
                  <Route path="/hoi-dap/:khoa" element={<HoiDapPage />} />
                  <Route path="/zalo-miniapp" element={<ZaloMiniAppPage />} />
                  <Route
                    path="/software-hardware"
                    element={<SoftwareHardwarePage />}
                  />
                  <Route
                    path="/digital-transformation"
                    element={<DigitalTransformationPage />}
                  />
                  {/* Đích "Tìm hiểu thêm" của thẻ Trợ lý AI địa phương ở /ve-chung-toi. */}
                  <Route
                    path="/tro-ly-ai-dia-phuong"
                    element={<TroLyDiaPhuongPage />}
                  />
                  <Route path="/robot" element={<RobotPage />} />
                  <Route path="/vr360" element={<Vr360Page />} />
                  <Route path="/tour-360" element={<TourVr360Page />} />
                  {/* Trang cá nhân (09/12/2026) — trong Layout để giữ thanh menu. */}
                  <Route path="/tai-khoan" element={<TrangCaNhanPage />} />
                  {/* Chuỗi "cau_chuyen"/"tin_cong_ty" viết thẳng ở đây thay
                      vì import hằng số từ services/baiVietService.js: import
                      sẽ kéo cả module dịch vụ vào bundle chính, trong khi hai
                      trang kia đang cố ý tách ra bằng lazy(). */}
                  <Route path="/cau-chuyen" element={<TinTucPage />} />
                  <Route
                    path="/cau-chuyen/:duongDan"
                    element={<BaiVietPage mucMacDinh="cau_chuyen" />}
                  />
                  <Route path="/tin-tuc" element={<TinTucPage />} />
                  <Route
                    path="/tin-tuc/:duongDan"
                    element={<BaiVietPage mucMacDinh="tin_cong_ty" />}
                  />
                  <Route
                    path="/privacy-policy"
                    element={<LegalPage slug="privacy-policy" />}
                  />
                  <Route
                    path="/terms-of-service"
                    element={<LegalPage slug="terms-of-service" />}
                  />
                </Route>

                {/* Đăng nhập / đăng ký — làm lại 18/11/2026, giao diện riêng
                    (không Navbar/Footer). Gọi API thành viên có sẵn trong
                    chatbot-python/. Trang hồ sơ /tai-khoan chưa làm lại nên
                    tạm đưa về trang đăng nhập (đã đăng nhập thì trang đó hiện
                    tên tài khoản và nút đăng xuất). */}
                <Route path="/dang-nhap" element={<TaiKhoanPage che="dang-nhap" />} />
                <Route path="/dang-ky" element={<TaiKhoanPage che="dang-ky" />} />

                {/* Style-guide nội bộ — không Navbar/Footer */}
                <Route path="/ui-kit" element={<UiKitPage />} />

                {/* Trang quản trị nội dung — không Navbar/Footer, không có trong menu */}
                <Route path="/admin" element={<AdminPage />} />
              </Routes>
            </Suspense>
            </ChuyenHuongCu>
          </BrowserRouter>
        </BangMauProvider>
      </NoiDungProvider>
    </MotionConfig>
  );
}
