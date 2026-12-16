# P2 · Thống kê chơi thử

Ngày 16-12-2026. Mục đích là so độ khó mô phỏng với hành vi chơi thực tế. Số liệu không tự thay đổi thứ tự màn, nội dung hoặc thuật toán chấm độ khó.

## Dùng trong Lab

1. Chơi chiến dịch bằng nút Chơi hoặc Chọn màn. Để thử một bản sửa, mở nó trong Lab rồi bấm Chơi thử. Hai nguồn được tổng hợp riêng.
2. Mở **Puzzle Lab → Thống kê chơi thử**. Chọn **Trong game** hoặc **Thử trong Lab**. Chạm một màn để xem nguyên nhân thua, số lần lùi, số gợi ý và thời gian hoàn thành. Chỉ các màn đã có dữ liệu mới xuất hiện.
3. **Xuất dữ liệu** tải JSON của cả hai nhóm. **Nhập tệp** kiểm tra định dạng và loại lượt trùng theo mã ngẫu nhiên từng lượt. Hủy xóa giữ nguyên dữ liệu. Xác nhận xóa chỉ xóa thống kê tại trình duyệt đó, giữ nguyên tiến độ, nội dung màn và lịch sử hướng dẫn.

Bản phát triển ghi cục bộ. Bản phát hành thông thường không ghi. Trên máy thử dùng đường dẫn game có tham số `?playtest=1` để bật ghi và nút **Xuất lượt chơi thử** trong Cài đặt. Dùng hồ sơ trình duyệt riêng nếu cần tách từng đợt thử. Kết thúc lượt trước khi xuất. Chuyển tệp về máy quản trị rồi nhập vào Lab. Không cần cài SDK hay tự động gửi dữ liệu qua mạng.

## Cách tính

- Một lượt bắt đầu khi vào màn thật hoặc chơi thử. Bài tập hướng dẫn, màn nền menu và các lượt đã chạy tự giải không được tính. Dùng gợi ý vẫn được tính. Chỉ ghi một gợi ý khi đã nhận được một nước đi hợp lệ.
- **Lượt chơi** là các lượt đã lưu gồm thắng, thua, làm lại giữa chừng hoặc bỏ dở. Lượt đang diễn ra chưa xuất hiện. **Tỷ lệ thắng** bằng số thắng chia cho tổng thắng và thua. Tương tự với tỷ lệ thua. Khi chưa có kết quả, hiển thị dấu gạch. Tỷ lệ tổng tính theo lượt, không lấy trung bình các tỷ lệ từng màn.
- **Thời gian thắng TB** tính bằng giây của các lượt thắng từ lúc mở màn, trừ khi tạm dừng hoặc ẩn tab. Mở phần phân tích trong khi vẫn chơi vẫn tính thời gian. Thua do đầy ô chờ và thua do kẹt đường được tách riêng. Lùi sau thua sẽ rút kết quả thua tạm thời và tiếp tục lượt cũ. Lượt đi là số lần di chuyển thành công kể cả bước đã lùi.
- **Làm lại giữa chừng** là kết quả của lượt cũ bị khởi động lại trước khi kết thúc. **Chơi lại** đếm lượt mới bắt đầu bằng nút chơi lại, kể cả sau thắng hoặc thua. Hai chỉ số có thể giao nhau. Quay về menu hoặc rời trang giữa chừng tính bỏ dở. Trình duyệt bị đóng cưỡng bức có thể làm mất lượt đang chơi.
- Dưới 10 lượt có kết quả, Lab ghi **Ít dữ liệu**. Từ 10 kết quả với tỷ lệ thắng dưới 40%, Lab ghi **Nên xem lại**. Đây là ngưỡng thử nghiệm do dự án chọn. Một người có thể tạo nhiều lượt. Không suy ra số người chơi, không coi 10 lượt là đủ xác nhận độ khó. Kiểm tra tỷ lệ bỏ dở và số lượt dùng gợi ý trước khi sửa màn.

## Dữ liệu và giới hạn

[Trình ghi](../../src/playtest.ts) dùng khóa localStorage saigon_rush_playtest_v1. Tối đa 2.000 lượt gần nhất theo thứ tự lưu. Khi thêm lượt mới, lượt cũ nhất bị loại nếu quá giới hạn. Nhập tệp quá 2 MB, sai cấu trúc hoặc làm tổng vượt 2.000 sẽ bị từ chối hoàn toàn. [Giao diện](../../src/lab/playtestPanel.ts) hiển thị phiên bản không còn khớp chiến dịch là Bản khác.

Mỗi bản ghi chứa mã lượt ngẫu nhiên, mã cấu hình màn, nguồn, tên và số thứ tự màn, kết quả, cờ chơi lại, mili giây hoạt động, số lần gợi ý, lùi và số bước. Không tạo mã người chơi, không thu địa chỉ, tài khoản hay thông tin thiết bị. Tên do admin đặt có trong tệp. Mã cấu hình dựa vào ID, kích thước, ô chờ, số lần lùi, xe, vật cản và gara. Đổi thứ tự hoặc tên giữ lịch sử. Đổi cấu hình tách thống kê. Mã này dùng để nhóm dữ liệu, không xác thực nguồn tệp. Nên dùng một tab khi thử. Dữ liệu có thể mất khi xóa bộ nhớ trình duyệt.

## Nguồn và quyết định thiết kế

Đối chiếu ngày 16-12-2026.

- [GameAnalytics · Progression events](https://docs.gameanalytics.com/event-tracking-and-integrations/sdks-and-collection-api/api/event-types/) mô tả vòng đời bắt đầu, hoàn thành và thất bại của một lượt. Game thêm trạng thái bỏ dở, làm lại và xử lý Lùi sau thất bại.
- [GameAnalytics · Progression metrics](https://docs.gameanalytics.com/events-metrics-and-filtering/metrics/) là căn cứ dùng thắng và thua làm mẫu số tỷ lệ thắng, tách số lượt bắt đầu.
- [MDN · visibilitychange](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event) và [MDN · performance.now](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now) hướng dẫn cách nhận trạng thái ẩn và lấy thời gian đơn điệu để đo thời lượng hoạt động. Tạm dừng trong game được xử lý độc lập để tránh tính trùng.
- Không dùng ngưỡng cảnh báo, giới hạn lưu, phương thức xuất tệp hay mô hình tính độ khó từ các tài liệu trên. Đó là các lựa chọn riêng của dự án.

## Kiểm tra

`npm test` chạy [các bài kiểm tra bộ đếm](../../src/core/__tests__/playtest.test.ts) gồm tạm dừng chồng với ẩn tab, kết quả thua được lùi, loại tự giải, phiên bản và nhập trùng. Với Vite tại localhost:5186 hoặc GAME_URL, chạy `node tools/qa_playtest_stats.mjs` để thử Chrome kích thước 390 × 844 trong phiên trình duyệt riêng. Kịch bản cần chiến dịch đã có màn. Số liệu từ kiểm thử tự động chỉ dùng để kiểm tra chức năng.

Chạy `npm run build` rồi `node tools/qa_playtest_release.mjs` để kiểm tra hai phiên bản đường dẫn phát hành, xác minh bản thường không ghi lượt và bản có tham số thử xuất được JSON.
