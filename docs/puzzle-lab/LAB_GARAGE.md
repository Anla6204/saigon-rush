# Gara và bài hướng dẫn tự động

Cập nhật ngày 16-12-2026. Gara mặc định tắt khi tạo màn. Mỗi gara có từ 1 đến 5 xe.

## Thử trong Puzzle Lab

- **Tạo hàng loạt** → chọn mức Vừa hoặc Khó → ở **Gara từ mức Vừa** chọn **Tăng dần · 1–5 xe** hoặc số cố định từ 1 đến 5 → **Tạo để xem trước**. Ngưỡng áp dụng theo độ khó mục tiêu từ 30. Độ khó đo sau mô phỏng có thể khác mục tiêu. Xem biểu đồ và dòng Hướng dẫn trước khi áp dụng.
- **Tạo màn** → trong bộ tạo tự động chọn **Xe trong gara**. Ví dụ chọn 12 xe và gara 5 xe sẽ có 7 xe trên đường. Có thể kết hợp với phủ bạt.
- **Tạo hoặc sửa màn** → dưới khay xe và vật cản, chọn **Chọn xe vào gara**. Khi đã có gara, nút đổi thành **Chỉnh gara**. Chạm từ 1 đến 5 xe không khóa, không phủ bạt theo thứ tự muốn cho ra. Số xe chọn chính là số xe trong gara. Luôn chừa ít nhất một xe trên đường để bắt đầu lượt chơi. Xe đang chọn sẵn được tính là xe đầu tiên nếu hợp lệ. Chạm xe hoặc ô đã đánh số để bỏ chọn. Nhấn **Chọn vị trí**. Các xe đã chọn tạm rời mặt đường để có thể đặt gara ngay trên ô vừa trống.
- **Đặt trên bản đồ** → chạm ô viền xanh rồi chạm mũi tên cạnh gara. Mũi tên chỉ hiện khi đủ chỗ cho xe dài nhất và đường ra không có vật cản cố định. Xe chắn cửa tạm thời vẫn được phép. Xem trước gara 3D rồi nhấn **Đặt gara**. Dùng **Đổi ô** để đặt vào ô nằm dưới mũi tên. Khi chưa chọn ô, có thể quay lại chọn xe.
- **Chỉnh gara** → **Vị trí và hướng xe ra** để di chuyển hoặc đổi hướng trực tiếp trên bàn. **Thêm, bớt hoặc đổi xe** tạm đưa các xe về đường nếu đủ chỗ, giữ thứ tự đã chọn và vị trí cũ khi còn phù hợp. **Hủy** khôi phục màn trước khi sửa. **Hoàn tác** sau khi đặt sẽ khôi phục cả gara lẫn các xe trong một lần.
- **Kiểm tra** diễn ra khi xác nhận vị trí và hướng. Lab chỉ lưu đúng lựa chọn có lời giải, với giới hạn 30.000 trạng thái và 1,5 giây. Nếu chưa giải được, admin có thể sửa ngay trên bản đồ. Chỉ bộ tạo tự động mới chọn xe, vị trí và hướng thay admin. Bộ tạo thử tối đa 8 bố cục hợp lệ cho một lần tìm gara với ngân sách 6.000 trạng thái và 180 ms mỗi lần giải.
- **Thử màn mẫu** bằng cách nhập [garage.json](../../examples/garage.json) trong cấu hình màn. Chơi thử trực tiếp trong Lab bỏ qua bài học. Muốn thử luồng người chơi, áp dụng màn rồi vào từ menu trên trình duyệt chưa hoàn thành bài gara.

## Số xe khi tạo hàng loạt

| Độ khó mục tiêu | Số xe khi chọn tăng dần |
| --- | --- |
| 15–29 | Không dùng gara |
| 30–41 | 1 |
| 42–54 | 2 |
| 55–64 | 3 |
| 65–74 | 4 |
| 75–100 | 5 |

Bộ sinh kiểm tra lời giải và mô phỏng từng màn. Trong cùng một loạt tăng dần, bộ sinh bỏ phương án làm số xe trong gara giảm khi sắp xếp theo độ khó đo được. Kết quả có thể ít hơn số màn yêu cầu. Khi chọn số cố định, các màn từ mục tiêu 30 dùng đúng số đó. Độ khó vẫn phụ thuộc vào bố cục, màu và ô chờ. Không cộng độ khó chỉ vì số xe trong gara lớn hơn.

## Luật và bài tập

Số trên mái là số xe còn trong gara. Mũi tên chỉ hướng ra. Sau mỗi nước đi thành công, mỗi gara đưa tối đa một xe đầu hàng ra nếu đủ ô trống liên tiếp cho toàn bộ chiều dài xe. Không cần chạm cửa. Khi hết xe, gara vẫn chiếm một ô. Hoàn tác khôi phục cả xe trên đường và hàng xe.

Game đọc dữ liệu màn đích mỗi lần vào màn. Nếu có gara còn xe và người chơi chưa học, bài **Xe trong gara** chạy sau các bài cơ bản, cùng màu khác loại và phủ bạt nếu cần. Người chơi di chuyển taxi chắn cửa, đưa taxi vừa ra đi tiếp rồi ghép chiếc cuối cùng. Chỉ sau khi thắng mới lưu `saigon_rush_tutorial_v1_garage` trên trình duyệt và chuyển sang màn đích. Bài tập không chiếm số màn. Khi admin thay đổi thứ tự, Lab tính lại lần xuất hiện đầu tiên. Người đã học giữ nguyên lịch sử.

## Cơ sở thiết kế và nguồn tham khảo

Đối chiếu ngày 16-12-2026.

- [Car Sort của Mubzilo](https://www.mubzilo.com/en/games/car-sort/) tham khảo cách xếp xe chờ trong gara. Trò tham khảo dùng thao tác chạm. Saigon Rush giữ luật tự ra sau nước đi đã có trong [rules.ts](../../src/core/rules.ts).
- [Bus Parking Out của Mava Games](https://mavagames.com/game/bus-parking-out) tham khảo cách biểu thị hướng di chuyển và số lượng còn chờ. Mô hình, biển số lượng và cửa do dự án dựng trong [Garage.ts](../../src/render/Garage.ts).
- [Game Accessibility Guidelines về hướng dẫn tương tác](https://gameaccessibilityguidelines.com/include-interactive-tutorials/) gợi ý học qua thao tác. [Bài tập](../../src/levels/tutorial.ts) tách riêng ba lần chạm, dùng một màu để tập trung vào cửa gara.

Giới hạn 5 xe do admin yêu cầu. Các ngưỡng tăng số xe và thứ tự bài học là lựa chọn thiết kế của dự án. Cần thử với người chơi thật để đo mức dễ hiểu và điều chỉnh độ khó.

## Kiểm tra

Chạy `npm test` và `npm run build`. [Kiểm thử gara](../../src/core/__tests__/garage.test.ts) kiểm tra cửa bị chắn, xe dài, hoàn tác, nhận diện bài học, thứ tự xe và phát lại lời giải năm màn tự sinh.

Mở Vite ở cổng 5186 hoặc đặt biến GAME_URL, chạy `node tools/qa_garage.mjs`. Phiên Chrome riêng giả lập 390 × 844 dùng màn mẫu thay cho manifest qua Playwright, không ghi vào chiến dịch thật. Ảnh được lưu trong `.harness-game/memory/qa/garage-*.png`. Chưa kiểm tra trên điện thoại thật.
