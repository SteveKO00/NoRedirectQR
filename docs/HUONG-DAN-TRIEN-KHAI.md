# Hướng dẫn triển khai NoRedirectQR: Vercel, tên miền, AdSense, CMP và Google Search Console

> **Lưu ý quan trọng về độ chính xác.** Khi viết tài liệu này, môi trường làm việc **không truy cập được**
> support.google.com và vercel.com (bị chặn mạng), nên các bước dưới đây được viết từ hiểu biết về các trang hướng dẫn
> chính thức, **chưa được đối chiếu với phiên bản mới nhất**. Giao diện AdSense, Search Console và Vercel thay đổi
> thường xuyên; tên menu có thể khác tùy tài khoản, quốc gia và ngôn ngữ giao diện. Mỗi mục đều có đường dẫn đến trang
> chính thức — hãy mở trang đó để kiểm tra trước khi làm.
>
> Không bước nào trong tài liệu này yêu cầu bạn gửi mật khẩu, mã xác thực hay token cho bất kỳ ai. Không tài liệu
> nào có thể đảm bảo AdSense phê duyệt, đảm bảo thứ hạng tìm kiếm hay đảm bảo tuân thủ pháp luật.

---

## 0. Việc cần làm trước khi công khai trang web

Code đã chạy được, nhưng các thông tin sau **chỉ bạn mới cung cấp/quyết định được**. Hệ thống không tự bịa ra.

| Việc | Ở đâu | Ghi chú |
| --- | --- | --- |
| Tên người/đơn vị vận hành | biến `NEXT_PUBLIC_OPERATOR_NAME` | Hiện trong Chính sách quyền riêng tư và Điều khoản. Để trống thì hiển thị "the operator of noredirectqr.com". |
| Email liên hệ công khai | biến `NEXT_PUBLIC_CONTACT_EMAIL` | Nên là email thật bạn đọc thường xuyên. AdSense và nhiều luật yêu cầu có cách liên hệ. Để trống thì trang Liên hệ ghi "chưa công bố". |
| Rà soát bản dịch | `messages/*.json` | 14 ngôn ngữ ngoài tiếng Anh được dịch bằng AI. **Cần người thông thạo rà soát**, nhất là trang Privacy và Terms. |
| Rà soát nội dung pháp lý | `messages/en.json` → `privacy`, `terms` | Đây là bản nháp mô tả đúng tính năng hiện có, **không phải tư vấn pháp lý**. Chưa có điều khoản luật áp dụng/tòa án (governing law) vì phụ thuộc nơi bạn đăng ký. Nếu nhắm người dùng Đức, cân nhắc trang Impressum. Nên hỏi luật sư nếu có điều kiện. |
| Ngày cập nhật nội dung | `lib/site.ts` → `CONTENT_LAST_UPDATED` | Sửa khi bạn sửa Privacy/Terms. |
| Nhà cung cấp hosting | `privacy` → mục Hosting | Chính sách đang ghi trang được host trên **Vercel**. Nếu bạn host nơi khác, hãy sửa. |
| Giấy phép mã nguồn | README | Chưa chọn license. Nếu repo công khai, hãy quyết định có cho người khác dùng lại code hay không. |

---

## 1. Triển khai lên Vercel

Tài liệu chính thức: https://vercel.com/docs/getting-started-with-vercel

1. Đăng nhập https://vercel.com bằng tài khoản GitHub.
2. **Add New… → Project** → chọn repo `NoRedirectQR` → **Import**. Lần đầu có thể Vercel yêu cầu cài
   "Vercel GitHub App" và cấp quyền cho repo — bạn tự bấm cho phép trên GitHub.
3. Framework Preset: **Next.js** (tự nhận). Giữ nguyên Build Command / Output Directory mặc định.
4. Mở **Environment Variables** và thêm (có thể để trống những biến chưa có):
   - `NEXT_PUBLIC_SITE_URL` = `https://noredirectqr.com`
   - `NEXT_PUBLIC_OPERATOR_NAME` = tên của bạn hoặc doanh nghiệp
   - `NEXT_PUBLIC_CONTACT_EMAIL` = email liên hệ
   - Các biến AdSense: **để trống lúc này**, thêm ở bước 4.
5. Bấm **Deploy**. Khi xong, Vercel cho một địa chỉ dạng `*.vercel.app` để kiểm tra.

> Các biến `NEXT_PUBLIC_*` được "nướng" vào lúc build. **Mỗi lần thêm/sửa biến phải Redeploy**:
> Project → **Deployments** → bản mới nhất → menu **⋯** → **Redeploy**.

Vercel chỉ deploy tự động nhánh được đặt làm **Production Branch** (thường là `main`). Code hiện nằm ở nhánh
`claude/blissful-mendel-jybrug`; bạn cần merge vào `main` (qua Pull Request trên GitHub) hoặc đổi Production Branch
trong Project → Settings → Git. Các nhánh khác sẽ tạo bản Preview.

## 2. Gắn tên miền noredirectqr.com

Tài liệu chính thức: https://vercel.com/docs/domains/working-with-domains/add-a-domain

1. Project → **Settings → Domains** → nhập `noredirectqr.com` → **Add**. Thêm cả `www.noredirectqr.com`.
2. Chọn để `www.noredirectqr.com` **redirect** về `noredirectqr.com` (vì canonical URL của trang dùng bản không có www).
3. Vercel hiển thị bản ghi DNS cần tạo. Thông thường:
   - Tên miền gốc: bản ghi **A** trỏ tới IP Vercel hiển thị, **hoặc** đổi nameserver sang Vercel.
   - `www`: bản ghi **CNAME** trỏ tới giá trị Vercel hiển thị.
   Hãy dùng **đúng giá trị Vercel hiển thị trong tài khoản của bạn**, không chép từ nơi khác.
4. Tạo các bản ghi đó ở nơi bạn mua tên miền. DNS có thể mất từ vài phút đến 48 giờ. Vercel tự cấp chứng chỉ HTTPS.
5. Kiểm tra: mở https://noredirectqr.com, https://noredirectqr.com/vi, https://noredirectqr.com/sitemap.xml,
   https://noredirectqr.com/robots.txt.

---

## 3. AdSense — chuẩn bị

Code đã hỗ trợ sẵn AdSense nhưng **tắt hoàn toàn khi chưa cấu hình**: không tải script, không hiện khung quảng cáo,
không có chữ "Quảng cáo" giả.

| Biến | Đã có trong code | Bạn cần làm |
| --- | --- | --- |
| `NEXT_PUBLIC_ADSENSE_CLIENT` (`ca-pub-…`) | Tải script AdSense, thêm thẻ meta `google-adsense-account`, bật `/ads.txt` | Lấy publisher ID từ tài khoản của bạn |
| `NEXT_PUBLIC_ADSENSE_SLOT_TOOL` | Khối quảng cáo dưới công cụ tạo QR, tách xa nút Download, có nhãn "Advertisement" | Tạo ad unit, chép số `data-ad-slot` |
| `NEXT_PUBLIC_ADSENSE_SLOT_CONTENT` | Khối quảng cáo giữa phần hướng dẫn | Tạo ad unit thứ hai |
| CMP (thông báo đồng ý EEA/UK/Thụy Sĩ) | Không cần code thêm: thông báo của Google được tải qua cùng script AdSense | Tạo thông báo trong AdSense (mục 4d) |

Code tự bỏ qua giá trị sai định dạng. Khung quảng cáo có chiều cao giữ chỗ để giảm dịch chuyển bố cục (CLS),
nhưng không thể đảm bảo CLS bằng 0. Khi Google không trả quảng cáo, khung tự thu gọn.

### a) Kiểm tra tài khoản AdSense đang dùng cho YouTube

Tài liệu chính thức: https://support.google.com/adsense (tìm "AdSense for YouTube" và "add a site").

1. Vào https://adsense.google.com bằng **đúng tài khoản Google** đang nhận tiền YouTube.
2. Nếu tài khoản được tạo qua YouTube (tài khoản "host" / AdSense for YouTube), trang chủ có thể chỉ hiện thanh toán
   YouTube. Tìm mục **Sites** (Trang web) ở menu trái. Nếu có, bạn thêm website ở đó như bước b.
3. Nếu không thấy Sites, Google thường cho bạn thêm trang web lần đầu từ trang chủ/biểu ngữ "Get started" hoặc
   "Thêm trang web". Khi trang được duyệt, tài khoản được nâng thành tài khoản AdSense đầy đủ.
   **Đừng tạo tài khoản AdSense thứ hai** — Google thường chỉ cho phép một tài khoản cho mỗi người.
4. Kiểm tra **Account → Settings → Account information**: tên người nhận thanh toán, địa chỉ, và thông tin xác minh
   danh tính đã đầy đủ.

Giao diện bước này phụ thuộc mạnh vào tình trạng tài khoản của bạn; nếu khác với mô tả, hãy làm theo hướng dẫn
trong chính tài khoản và trang trợ giúp ở trên.

### b) Thêm trang, kết nối, xác minh và gửi xét duyệt

1. Chuẩn bị: trang đã chạy công khai trên `https://noredirectqr.com`, có Privacy, Terms, About, Contact
   (đã có sẵn) và **đã điền tên vận hành + email liên hệ** (mục 0).
2. AdSense → **Sites → Add site** → nhập `noredirectqr.com` (không có https://, không có www).
3. Google cho chọn cách kết nối. Code hỗ trợ cả ba, chỉ cần một:
   - **AdSense code snippet** — code tự chèn khi có `NEXT_PUBLIC_ADSENSE_CLIENT`.
   - **Meta tag** — code tự chèn `<meta name="google-adsense-account" content="ca-pub-…">`.
   - **Ads.txt snippet** — code tự phục vụ `https://noredirectqr.com/ads.txt`.
4. Lấy publisher ID (xem mục c), thêm biến `NEXT_PUBLIC_ADSENSE_CLIENT` trên Vercel, **Redeploy**.
5. Kiểm tra bằng trình duyệt: xem mã nguồn trang chủ (Ctrl+U) có `pagead2.googlesyndication.com` và thẻ meta;
   mở `/ads.txt` thấy dòng `google.com, pub-…, DIRECT, f08c47fec0942fa0`.
6. Quay lại AdSense, đánh dấu đã đặt code → **Verify** → **Request review**.
7. Xét duyệt thường mất vài ngày đến vài tuần. Trong thời gian này **không cần tạo ad unit**, và không nên sửa lớn.
   Nếu bị từ chối, AdSense ghi lý do (ví dụ "Low value content", "Site down or unavailable", vi phạm chính sách);
   sửa theo lý do rồi gửi lại.

### c) Tìm publisher ID và tạo slot ID

- **Publisher ID**: AdSense → **Account → Settings → Account information** → "Publisher ID" dạng
  `pub-XXXXXXXXXXXXXXXX`. Trong biến môi trường, ghi thêm tiền tố `ca-`: `ca-pub-XXXXXXXXXXXXXXXX`.
- **Slot ID** (sau khi được duyệt): AdSense → **Ads → By ad unit → Display ads**.
  1. Tạo ad unit tên `noredirectqr-tool`, chọn kiểu **Responsive** → **Create** → trong đoạn mã hiện ra, chép số
     trong `data-ad-slot="……"` → dán vào `NEXT_PUBLIC_ADSENSE_SLOT_TOOL`.
  2. Tạo ad unit thứ hai `noredirectqr-guide` → chép `data-ad-slot` → `NEXT_PUBLIC_ADSENSE_SLOT_CONTENT`.
  3. Chỉ chép số; **không** dán cả đoạn mã vào code.

> **Auto ads**: nếu bật Auto ads trong AdSense (Ads → By site), Google có thể chèn quảng cáo ở bất kỳ đâu, kể cả
> gần nút tải xuống. Dự án được thiết kế với 2 vị trí thủ công; khuyên **tắt Auto ads** hoặc dùng tùy chọn
> loại trừ vùng nếu bật.

### d) CMP và lựa chọn quyền riêng tư (EEA, Vương quốc Anh, Thụy Sĩ)

Tài liệu chính thức: https://support.google.com/adsense → tìm "Privacy & messaging" và "European regulations message".

Google yêu cầu nhà xuất bản hiển thị quảng cáo cho người dùng EEA/UK/Thụy Sĩ dùng một **CMP được Google chứng
nhận**. Cách đơn giản nhất là dùng CMP của chính Google:

1. AdSense → **Privacy & messaging** → **European regulations** (tên có thể là "GDPR") → **Create message**.
2. Chọn site `noredirectqr.com`, ngôn ngữ (có thể thêm nhiều ngôn ngữ), giao diện.
3. Điền **URL chính sách quyền riêng tư**: `https://noredirectqr.com/privacy`.
4. Cân nhắc bật nút **"Do not consent"/"Manage options"** — nhiều cơ quan bảo vệ dữ liệu châu Âu yêu cầu từ chối
   phải dễ như chấp nhận.
5. **Publish**. Thông báo xuất hiện tự động qua script AdSense với người dùng thuộc khu vực đó; không cần sửa code.
6. Trong cùng mục, có thể cấu hình thông báo cho luật tiểu bang Mỹ ("US state regulations") nếu Google yêu cầu
   với tài khoản của bạn.
7. Kiểm tra: dùng VPN đặt tại Đức/Pháp, mở trang ở cửa sổ ẩn danh, phải thấy hộp thoại đồng ý.

Code không tự đặt cookie quảng cáo; mọi xử lý quảng cáo và đồng ý do Google thực hiện. Trang Privacy đã mô tả
điều này. Nếu sau này bạn đổi CMP khác, hãy cập nhật Privacy Policy.

### e) Đặt biến môi trường trên Vercel và Redeploy

1. Vercel → Project → **Settings → Environment Variables**.
2. Thêm/sửa `NEXT_PUBLIC_ADSENSE_CLIENT`, `NEXT_PUBLIC_ADSENSE_SLOT_TOOL`, `NEXT_PUBLIC_ADSENSE_SLOT_CONTENT`,
   chọn môi trường **Production** (có thể bỏ Preview để quảng cáo không chạy trên bản thử).
3. **Deployments → ⋯ → Redeploy**. Không cần sửa code, không commit ID vào Git.

### f) Kiểm tra quảng cáo sau khi được duyệt và lỗi thường gặp

- Quảng cáo mới có thể mất từ vài phút đến vài giờ mới hiện. Khi chưa có quảng cáo, khung tự ẩn (đúng thiết kế).
- Mở DevTools → Console: lỗi `adsbygoogle.push() error: No slot size for availableWidth=0` thường do khung bị ẩn;
  `TagError ... already have ads` do push lặp (code đã chống). Trình chặn quảng cáo sẽ làm quảng cáo không hiện —
  hãy tắt khi kiểm tra.
- **Không tự bấm vào quảng cáo** của mình và không nhờ người khác bấm: có thể bị khóa tài khoản.
- Trên điện thoại, kiểm tra quảng cáo không dính sát nút Download và không trông giống nút/menu.
- AdSense → **Policy center** báo vi phạm chính sách nếu có.
- Nếu `/ads.txt` báo "Not found" trong AdSense: kiểm tra biến `NEXT_PUBLIC_ADSENSE_CLIENT` đúng định dạng và đã
  Redeploy; AdSense có thể mất vài ngày để quét lại.

### g) ads.txt

- Trang tự trả về `https://noredirectqr.com/ads.txt` với nội dung
  `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0` khi có publisher ID; khi chưa có thì trả 404
  (không tạo file rỗng/giả).
- File phải nằm ở **gốc tên miền**. Vì `www` redirect về tên miền gốc, chỉ cần một file.
- Nếu sau này dùng thêm mạng quảng cáo khác (dự án hiện không dùng), cần thêm dòng của họ vào
  `app/ads.txt/route.ts`.

---

## 4. Google Search Console

Tài liệu chính thức: https://support.google.com/webmasters (tìm "Verify your site ownership", "Sitemaps report",
"URL Inspection tool").

### Xác minh tên miền (Domain property)

1. Vào https://search.google.com/search-console → **Add property** → chọn **Domain** → nhập `noredirectqr.com`.
2. Google đưa một bản ghi **TXT** dạng `google-site-verification=…`. Chép chính xác.
3. Vào nơi quản lý DNS (nhà đăng ký tên miền, hoặc Vercel → Domains nếu bạn dùng nameserver Vercel) → thêm bản ghi
   **TXT** cho tên gốc (`@`) với giá trị đó.
4. Quay lại Search Console → **Verify**. Nếu chưa được, đợi DNS cập nhật (có khi vài giờ) rồi thử lại.
   Giữ nguyên bản ghi TXT sau khi xác minh.

Domain property bao gồm cả `https`, `http`, `www` và mọi đường dẫn ngôn ngữ.

### Gửi sitemap

1. Search Console → **Sitemaps** → nhập `https://noredirectqr.com/sitemap.xml` → **Submit**.
2. Sitemap có 75 URL (5 trang × 15 ngôn ngữ), kèm liên kết hreflang giữa các bản ngôn ngữ.
3. Trạng thái "Success" nghĩa là Google đọc được sitemap; **không có nghĩa** mọi trang đều được lập chỉ mục.

### Kiểm tra lập chỉ mục

1. Dán URL (ví dụ `https://noredirectqr.com/vi`) vào ô **URL Inspection** ở đầu trang.
2. Nếu "URL is not on Google": bấm **Test live URL** để chắc chắn Google truy cập được, rồi **Request indexing**
   (có giới hạn số lần mỗi ngày; không cần làm cho mọi trang).
3. Sau vài ngày đến vài tuần, xem **Indexing → Pages** để biết trang nào đã được lập chỉ mục và lý do trang nào
   chưa. "Discovered – currently not indexed" là bình thường với trang mới.
4. Xem **Experience → Core Web Vitals** sau khi có đủ lưu lượng.

Không ai đảm bảo được thứ hạng, rich result (FAQ) hay việc AI trích dẫn trang. Dữ liệu có cấu trúc
(WebApplication + FAQPage) khớp nội dung hiển thị và không có đánh giá/sao giả; có thể kiểm tra bằng
https://search.google.com/test/rich-results và https://validator.schema.org.

---

## 5. Danh sách kiểm tra nhanh trước khi in mã QR thật

- Tự quét mã QR bằng ít nhất 2 điện thoại khác hãng, mở thử nội dung.
- Với logo hoặc màu tùy chỉnh: quét thử bản in thật, ở kích thước thật.
- Với Wi-Fi: thử kết nối thật bằng điện thoại chưa từng lưu mạng đó.

## 6. Những gì cố ý không có

- Không có analytics, không có mạng quảng cáo ngoài AdSense, không có backend lưu nội dung QR.
- `robots.txt` không chặn crawler nào (kể cả crawler AI). Nếu muốn chặn crawler cụ thể, sửa `app/robots.ts` và
  ghi chú lại lý do.
