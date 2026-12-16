# Saigon Rush · Nhật ký sử dụng AI

Bảng ghi lại phần việc AI hỗ trợ, phản hồi của người thiết kế và cách kiểm tra kết quả. Các lượt mô phỏng và thao tác Playwright được tách khỏi dữ liệu người chơi thật.

| Hạng mục | Công cụ | Phần AI hỗ trợ | Phản hồi, điều chỉnh và kiểm chứng |
| --- | --- | --- | --- |
| Luật chơi | Antigravity Agent, Harness Game | Phân tích yêu cầu, viết đặc tả di chuyển và ghép ba xe. | Cho phép ghép ở ô cuối trước khi kiểm tra đầy bãi. Số ô chờ thay đổi theo màn. |
| Bộ giải | Antigravity Agent, TypeScript, Vitest | Viết [luật dùng chung](src/core/rules.ts), kiểm tra dữ liệu và tìm lời giải. | [Kiểm thử chiến dịch](src/core/__tests__/levels.test.ts) phát lại từng nước qua engine, tính cả xe trong gara và xác nhận chiến thắng. |
| Người bán xoài | Tripo Studio Nexus v2, Codex, Three.js | Tạo một nhân vật bằng mô tả văn bản. [Chỉnh tư thế, nén texture](tools/prepare_vendor.mjs) và xuất [GLB cho Bến Thành](public/assets/models/ben-thanh.glb). | Kiểm tra mặt, quai nón, vị trí tay và rổ từ chính diện, cạnh bên và góc camera trong game. Dùng đúng một lần ở bên phải cổng chợ. |
| Quầy trái cây | Codex, Blender 5.3, Three.js | [Dựng trái cây, rổ tre và chậu hoa](tools/blender/build_market.py), tham khảo [ảnh hàng rong Sài Gòn](https://kenh14.vn/doi-song/chum-anh-thuong-lam-nhung-ganh-qua-rong-tren-pho-sai-gon-2015010407035575.chn). | Dùng mẫu nhẹ ở quầy bên đường và gộp hình học khi tải màn. |
| Xe 3D | Antigravity Agent, tìm kiếm hình ảnh, Blender | Tham khảo xe tại Việt Nam và viết [script dựng xe](tools/blender). | Người thiết kế yêu cầu thay taxi vàng bằng mẫu Xanh SG. Sửa lỗi mất vật liệu khi xuất GLB và kiểm tra nhiều góc nhìn. |
| Bối cảnh và góc máy | Antigravity Agent, Codex, Three.js, Playwright | Dựng năm khu phố, bảng hiệu, hoạt ảnh xe, ánh sáng và camera. | Từ ảnh phản hồi về nhà lặp, lộ mép bản đồ và khuất bãi chờ, mở rộng cảnh, thay mặt tiền và chỉnh góc máy. |
| Giao diện | Codex, tìm kiếm hình ảnh, Playwright | Đóng gói phông tiếng Việt, sửa nút và bố trí màn hình chạm. | Bỏ khay trùng với bãi trên bản đồ. [Đối chiếu giao diện và nguồn tham khảo](LAB_MOBILE.md). |
| Bài tập tương tác | Codex, Vitest, Playwright | Đọc dữ liệu màn đích để nhận diện luật mới và dựng bàn tập riêng. | Người thiết kế yêu cầu bài học đi trước màn thật và thích ứng khi admin đổi chiến dịch. Kiểm tra thứ tự và lịch sử đã học. |
| Quản lý màn | Codex, Three.js, IndexedDB | Làm [Puzzle Lab](LAB_ADMIN.md) với thao tác kéo thả, khóa, hoàn tác, lưu và áp dụng màn. | Theo phản hồi về hai danh sách khó hiểu, gom vào một nơi và tách rõ thay đổi đang chờ duyệt. Kiểm tra ghi tệp trên bản sao. |
| Phân tích độ khó | Codex, Web Worker, Vitest | Viết ba chính sách mô phỏng, biểu đồ độ khó và cảnh báo bước tăng lớn. | Tách hai tình huống nhập môn ở mức 15 và 17. Bỏ đơn vị dễ gây nhầm với thành tích. [Công thức, giới hạn và nguồn](LAB_DIFFICULTY.md). |
| Tạo hàng loạt | Codex, TypeScript, Playwright | Tạo bộ ba theo màu, lọc bố cục trùng, kiểm tra lời giải và đề xuất màn đệm. | Cho chọn khoảng độ khó. Giảm lặp mức khó bằng cách ưu tiên phương án khác khi tạo, vẫn cho admin duyệt. [Thí nghiệm và nguồn](LAB_PRODUCTION.md). |
| Thống kê chơi thử | Codex, Vitest, Playwright | Ghi lượt chơi cục bộ, tách chiến dịch và Lab, nhập và xuất JSON. | Bản phát hành chỉ ghi khi bật `?playtest=1`. Loại lượt học và tự giải. [Quy trình, quyền riêng tư và nguồn](LAB_PLAYTEST.md). |
| Gara | Codex, Three.js, Vitest, Playwright | Dựng gara, hàng xe, bài tập và chế độ tạo tăng dần. | Người thiết kế yêu cầu tự chọn 1–5 xe, thứ tự, ô và hướng ra. Kiểm tra xe dài, đổi hướng, hủy và hoàn tác. [Thiết kế và nguồn](LAB_GARAGE.md). |
| Hiệu năng | Codex, Three.js, Playwright | Phân tích số lệnh vẽ và tối ưu cảnh 3D. | [Đối chiếu cùng cảnh 15 xe](DELIVERY.md) trước và sau khi gộp các bộ phận xe. Cần đo thêm trên điện thoại thật. |
| Âm thanh | Antigravity Agent, Codex, Web Audio, FFmpeg | Lập trình phát hai bản nhạc người dùng cung cấp, hiệu ứng xe và âm thanh đường phố. | Thay bản thử dùng giọng tổng hợp bằng [năm đoạn thu từ bốn tệp được cung cấp](public/audio/CREDITS.md). Cắt, lọc, cân âm lượng và đặt theo khu phố. Kiểm tra giải mã, tắt bật, tạm dừng, chuyển cảnh và nghe lại bản thu. |
| Video | Codex, Playwright, FFmpeg | Ghi lại thao tác chơi trên trình duyệt và dựng [video giới thiệu](artifacts/saigon-rush.mp4). | Dùng bộ giải chọn nước đi, Playwright chạm xe trên bản web. Ghi hình cả giao diện và âm thanh game, thêm vòng tròn chỉ vị trí chạm. |
| Đóng gói và tài liệu | Antigravity Agent, Codex | Viết cấu hình Docker, Nginx, README và nhật ký này. | Đối chiếu bốn câu hỏi với đề bài, lệnh chạy với [package.json](package.json), dữ liệu màn với manifest. |

2026-12-16 · Codex dựng xe tay ga, tài xế và xe giao hàng bằng BMesh (tools/blender/scooter.py), tạo tán cây bằng Three.js. Tham khảo tỉ lệ xe từ https://hondaphucthanh.vn/honda-vision-2025-mau-moi-nhat/ . Kiểm tra Blender riêng, Three.js và Playwright. Không dùng thêm Tripo.

Chợ Bến Thành · Tripo tạo mẫu cô bán xoài đội nón ở cửa đông, Codex xử lý GLB cho Three.js. Cô bán thanh long ở cửa tây, giỏ trái cây và chậu hoa được dựng bằng mã Blender trong tools/blender/build_market.py.

Codex dựng thêm các mẫu mái bạt, hoa giấy, dù quán, thùng thư và lồng đèn bằng Blender, ghép vào cảnh Three.js và kiểm tra qua Playwright.

Codex chỉnh mặt tiền Phố cà phê, mái che, lối vào 42 và ban công bằng Three.js. Kiểm tra hình ảnh bằng Playwright ở hai kích thước.

Codex dựng lại Hẻm 206 trong SaigonStreets.ts với lối hẻm lát nền, xe bánh mì, quán cà phê và bốn mặt tiền. Kiểm tra bằng Playwright.
