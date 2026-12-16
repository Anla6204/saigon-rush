# Kiểm tra bản Saigon Rush ngày 16-12-2026

## Hiệu năng 3D

Chạy `node tools/qa_performance_ab.mjs` từ thư mục dự án sau khi cài gói. Cần Chrome và lịch sử Git có bản Garage `b3afe62`. [Kịch bản](../tools/qa_performance_ab.mjs) dùng cùng mã game, chỉ thay các tệp dựng cảnh trước và sau. [Bàn thử](../examples/saigon-50.json) là màn cuối của tập mẫu, mã `batch-813-50`, 15 xe. Dữ liệu được cấp cho phiên Chrome riêng. Không cần áp dụng vào chiến dịch.

Máy thử dùng Intel Core i7-11800H, Intel UHD Graphics, Windows, Chrome 159, Direct3D 11. Khung nhìn giả lập 390 × 844. Mỗi phiên đo hai lượt, mỗi lượt chờ 3,2 giây rồi lấy 120 khung liên tiếp khi đứng yên.

| Chỉ số | Trước, lượt 1 và 2 | Sau, lượt 1 và 2 |
| --- | --- | --- |
| Lệnh vẽ cảnh mỗi khung | 389 và 389 | 111 và 111 |
| Hình học trong bộ nhớ Three.js | 119 và 121 | 104 và 106 |
| Texture | 11 và 11 | 11 và 11 |
| Trung vị khoảng cách giữa khung hình | 6,9 và 6,9 ms | 6,9 và 6,9 ms |
| Phân vị 95 của khoảng cách giữa khung hình | 7,1 và 7,0 ms | 7,0 và 7,0 ms |

Lệnh vẽ giảm **71,5%**. Bộ đếm `renderer.info.render.calls` đo lượt vẽ cảnh, không cộng lượt dựng bản đồ bóng. Khoảng cách giữa các lần `requestAnimationFrame` gần như giữ nguyên. Số hình học là số đối tượng, không phải số byte bộ nhớ GPU. Phép so sánh A/B này chạy trên máy tính.

[VehicleBatches](../src/render/VehicleBatches.ts) dùng InstancedMesh cho các bộ phận xe có chung hình học, giữ riêng màu và hiệu ứng nhấp sáng. Lớp nhận chạm vẫn theo xe gốc. Khi bảng đứng yên, bóng cập nhật tối đa 12 lần mỗi giây. Bóng cập nhật theo khung hình khi xe chạy hoặc khi sửa màn. Kiểm tra thêm bằng cách đặt biến môi trường `PERF_MOVES=1` để kịch bản chạm xe qua tọa độ màn hình đến lúc thắng.

## Tiếng phố

Trong Cài đặt, **Tiếng phố và tiếng rao** có công tắc riêng và được lưu trên trình duyệt. Tiếng xe máy di chuyển qua hai kênh, xen với tiếng chim buổi sáng, ly cà phê hoặc còi xa. Game chọn [đoạn thu theo khu phố](../public/audio/CREDITS.md). Hai đoạn liên tiếp cách nhau ít nhất 12 giây, hoặc 28 giây nếu cùng đoạn. Trong một cảnh, tiếng rao hay tiếng trống lặp lại sau 34–46 giây. Có thể chơi tiếp nếu trình duyệt không tải được giọng rao.

Đặt `GAME_URL` trỏ tới máy chủ game, mặc định `http://localhost:5186`, rồi chạy `node tools/qa_audio.mjs`. Kịch bản tách riêng lớp tiếng phố, kiểm tra giải mã năm MP3, tạm dừng, tắt, lưu tùy chọn, bật lại và về menu.

## Kiểm thử điện thoại qua Wi-Fi

Ngày 16/12/2026, Android 16 và iPhone đều hoàn thành 5 màn cùng một bàn thử 15 xe bằng bộ giải. Trước khi tối ưu, nhịp gọi lại của trình duyệt khi chơi đạt 58,5–60,4 FPS trên Android và 56,4–60 FPS trên iPhone. Sau đó game dừng vẽ cảnh 3D sau menu, giới hạn khoảng 30 khung/giây khi chờ trên màn hình cảm ứng và giảm mức DPR tối đa từ 2 xuống 1,75. Chưa đo mức thay đổi nhiệt độ.

Để thử lại, chạy `npm run build -- --mode device --outDir .harness-game/memory/qa/device-v3` rồi chạy `node tools/device-wifi.mjs 192.168.1.23`, thay địa chỉ ví dụ bằng IP Wi-Fi của máy tính trên mạng 192.168.1.0/24. Mở đường dẫn in ra trên điện thoại cùng mạng. Phiên tự đóng sau hai giờ. Bản này hỗ trợ Lab cục bộ và xuất JSON. Thay đổi chiến dịch lưu riêng trong trình duyệt. Chỉ localhost ghi tệp chiến dịch gốc. Log trong `.harness-game/memory/qa/wifi/phone.jsonl` tách nhịp trình duyệt (`fps`) và số khung WebGL thực vẽ mỗi giây (`renderedFps`).

## Video

[Bản giới thiệu 45 giây](../artifacts/saigon-rush-gameplay-45s.mp4) dùng H.264 dọc 1080 × 1920, 30 khung/giây và AAC stereo 48 kHz. Xem [kịch bản và góc quay](VIDEO_GAMEPLAY.md). Để dựng lại với Chrome và FFmpeg, chạy `node tools/render-opening.mjs`, sau đó `node tools/render-trailer.mjs`. Các lệnh ghi đè bản mở đầu và bản 45 giây. Kịch bản dùng đúng mã xe của các màn 1, 2 và 5 trong chiến dịch này.

[Bản dọc khoảng một phút](../artifacts/saigon-rush.mp4) dùng H.264 720 × 1280, 30 khung/giây, âm thanh AAC stereo 48 kHz. Ghi từ bản web chạy với chiến dịch cục bộ ngày 16-12. Video chọn màn 1, 2 và 5 để giới thiệu ghép ba xe, ghép cùng màu khác loại, xe phủ bạt và gara. Bản quay dùng bộ giải để chọn xe và Playwright để chạm đúng tọa độ trong Chrome. Vòng sáng đánh dấu thao tác. Âm thanh lấy trực tiếp từ Web Audio của trò chơi.

Để tạo bản quay mới, cài Chrome và FFmpeg có libx264. Đặt biến `FFMPEG` nếu chương trình chưa có trong PATH. Chạy `npm run build` rồi `node tools/record_gameplay.mjs`. Kịch bản ghi đè tệp video, dùng hồ sơ trình duyệt mới và cần ít nhất năm màn. Nội dung và thời lượng phụ thuộc vào chiến dịch đang build.
