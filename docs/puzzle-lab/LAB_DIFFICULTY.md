# Saigon Rush · Phân tích độ khó P0

> Tài liệu lịch sử trước khi thay chiến dịch. Xem [quy trình hiện tại và điểm phủ bạt](LAB_ADMIN.md). Điểm bộ mới là 15, 21, 39, 55 và 73.

Bản 1, ngày 16-12-2026. Phạm vi gồm đánh giá bản nháp, chỉnh bãi chờ và cân bằng năm màn chính. P0 ở đây là giai đoạn phân tích của Puzzle Lab. Phần sinh hàng loạt và quản lý chương được ghi ở [P1](LAB_PRODUCTION.md).

Bản [giao diện mobile](LAB_MOBILE.md) hiển thị điểm và gợi ý trước. Mở **Xem kết quả mô phỏng** để xem số liệu từng bot.

## Cách sử dụng

Mở Puzzle Lab, chạm một dòng trong [danh sách quản trị](LAB_ADMIN.md). Hai mũi tên quanh tên bản đồ chỉ thay đổi bối cảnh. Có thể phân tích cả màn nhập JSON, tự sinh và tự xếp.

Bấm **Phân tích** trên thanh dưới. Nút **− 1 ô** hoặc **+ 1 ô** đổi sức chứa từ 3 đến 10, rồi chạy lại trên cùng bản nháp. Đóng bảng để thấy xe đầu tiên có viền vàng. Hoàn tác để so sánh hoặc khôi phục bàn cũ. Chơi thử trong Lab không ghi sao vào chiến dịch. Xuất JSON trước khi tải lại trang nếu muốn giữ thay đổi.

## Kết quả trước và sau

Bản gốc lấy từ commit [d1de302](https://github.com/Anla6204/saigon-rush/commit/d1de3022a31398fd54c745d2dc59a7f079f77128). Hai phiên bản dùng cùng mã phân tích và cùng hạt giống. Đỉnh bãi gồm xe vừa vào trước khi ghép. Các tỷ lệ là số lượt bot thắng chia tổng số lượt của chính bot đó.

| Màn | Ô chờ | Điểm Lab, 200 lượt/bot | Điểm đối chứng, 1.000 lượt/bot | Ngẫu nhiên, 1.000 lượt | Ưu tiên màu, 1.000 lượt | Nhìn 2 nước, 1.000 lượt |
|---|---|---|---|---|---|---|
| 1 | 4 → 4 | 28 → 13 | 28 → 13 | 35,8% → 59% | 74,7% → 100% | 100% → 100% |
| 2 | 7 → 5 | 8 → 35 | 8 → 35 | 100% → 25,6% | 100% → 71,4% | 100% → 100% |
| 3 | 7 → 6 | 27 → 47 | 28 → 46 | 37,7% → 11,1% | 76,7% → 53,8% | 100% → 100% |
| 4 | 7 → 7 | 76 → 53 | 76 → 54 | 1,4% → 2,1% | 11,8% → 38,7% | 50,2% → 100% |
| 5 | 7 → 7 | 96 → 70 | 96 → 69 | 0% → 0,3% | 0% → 16% | 0% → 100% |

### Lý do điều chỉnh

- **Màn 1** chuyển đuôi taxi `l1-c2` từ (2,0) sang (3,0), quay về tây. Xe vẫn chiếm cùng hai ô. Xe máy vàng mở đường cho hai taxi, giúp người mới nhận ra thứ tự. Chọn hai xe mỗi màu vẫn có thể thua.
- **Màn 2** đổi màu `l2-a3 ↔ l2-e2`. Khi mỗi màu còn tối đa hai xe sau ghép, ba màu chỉ giữ được sáu xe. Bãi bảy ô không thể tràn. Bãi năm ô tạo áp lực nhưng vẫn dư một ô so với đỉnh của lời giải.
- **Màn 3** đổi màu `l3-a1 ↔ l3-o3`, dùng sáu ô để người chơi tập nhìn trước thứ tự ghép.
- **Màn 4** đổi màu `l4-o3 ↔ l4-r2` để mở thêm cơ hội ghép trong màn giới thiệu xe buýt và xe phủ bạt. Một phương án khác đổi c3 và o2 cho điểm 44 ở 200 lượt, thấp hơn màn 3, nên không chọn.
- **Màn 5** đổi màu `l5-a3 ↔ l5-e3`. Giữ bảy ô, sáu màu và ba xe phủ bạt, tạo đường thắng cho bot biết ưu tiên màu. Tên ID là định danh ổn định. Màu thật nằm ở trường `color`.

Các đỉnh bãi lần lượt là 3/4, 4/5, 5/6, 5/7, 6/7. Có 4, 5, 5, 7, 10 xe ra ngay và 1, 2, 2, 3, 4 lớp chắn. Số xe ra ngay lớn vẫn có thể khiến người chơi khó chọn đúng thứ tự.

## Phương pháp và giới hạn

[Phân tích](../../src/core/difficulty.ts) gọi [Solver](../../src/core/solver.ts) và chạy lại lời giải bằng [luật chung](../../src/core/rules.ts). Giới hạn Solver là 60.000 trạng thái hoặc 3,5 giây. Nếu không có lời giải hoặc hết ngân sách tìm kiếm, bảng ghi riêng từng trường hợp và không chấm điểm. Yêu cầu được chuyển qua [Worker](../../src/solver/solverWorker.ts). [Lab](../../src/lab/PuzzleLabModal.ts) bỏ kết quả cũ nếu bàn thay đổi hoặc người dùng đóng Lab.

1. **Ngẫu nhiên** chọn đều trong số xe có thể ra.
2. **Ưu tiên màu** chọn màu có nhiều xe nhất trong bãi trong số nước hợp lệ.
3. **Nhìn 2 nước** đánh giá lần ra hiện tại và cơ hội ghép lượt kế. Điểm chọn xe bằng 4 lần số xe trùng màu đang chờ, cộng 3 lần số xe trùng màu tốt nhất ở nước sau, cộng tối đa 1 theo số lối ra. Trừ 30 nếu còn một ô và chưa thấy cách ghép ngay. Nước thắng được 100, thua được −100. Không đọc màu xe còn phủ bạt khi tính lượt kế.

Cả ba bot không dùng lời giải, gợi ý hay hoàn tác. Khi hòa điểm, bot chọn ngẫu nhiên bằng bộ sinh LCG 32 bit, hạt giống 813 khởi tạo lại cho từng bot và màn. Cùng dữ liệu, thứ tự xe và mã sẽ cho cùng kết quả nếu Solver hoàn thành. 200 lượt đầu nằm trong 1.000 lượt đối chứng. Đây là kiểm tra độ ổn định theo cỡ mẫu, không phải hai mẫu độc lập. Phép thăm dò ban đầu từng dùng chuỗi ngẫu nhiên nối tiếp nên con số có thể chênh nhẹ.

**Công thức do dự án đề xuất**, chưa được hiệu chỉnh từ người chơi. Gọi R, G, P là tỷ lệ thua từng bot trong khoảng 0–1. D là số lớp chắn, H là đỉnh bãi của lời giải và C là số ô chờ.

```text
Điểm = round(15R + 45G + 20P + 10 × min(D/5, 1) + 10 × (H−2)/(C−2))
```

Dưới 30 là Dễ, 30–54 là Vừa, 55–74 là Khó, từ 75 là Rất khó. Nhãn tự sinh là mục tiêu khi xếp xe, điểm phân tích là kết quả đo sau khi xếp. Bảng cảnh báo nếu C lớn hơn hai lần số màu, nếu G trên 80% hoặc dưới 10%. Cảnh báo sức chứa được ưu tiên. Mỗi lớp được đo bằng cách bỏ đồng thời tất cả xe đang thông đường cho đến nhóm cuối, bỏ qua sức chứa và xe đang đợi trong gara. Chỉ số nguy hiểm đếm các lựa chọn làm thua ngay tại từng trạng thái dọc một lời giải, không bao quát mọi nhánh thua về sau.

Mục tiêu lần này là cho điểm tăng và tỷ lệ thắng của bot cơ bản giảm qua năm màn. Bot nhìn trước đạt 100% trên cả năm bản mới nên không còn phân biệt được chúng. Điểm chưa phản ánh khả năng quan sát, thời gian suy nghĩ, mức quen luật hoặc cảm giác vui. Màn 5 vẫn khó với bot cơ bản. Cần đo số lần chơi lại, tỷ lệ thắng lượt đầu và gợi ý của người thật trước khi quyết định cân bằng tiếp.

## Nguồn và phần áp dụng

Đối chiếu ngày 16-12-2026. Các nguồn dưới đây là tài liệu tham khảo thiết kế. Mã, trọng số, ngưỡng và số đo của Saigon Rush do dự án xây dựng.

| Nguồn | Điều rút ra và phạm vi áp dụng |
|---|---|
| [John Davies, King, phỏng vấn trên PocketGamer.biz](https://www.pocketgamer.biz/crafting-candy-crushs-difficulty-blockers-level-design-ai-and-the-complexity-staircase/) | Dùng bot trước phát hành, giới thiệu vật cản dần và kiểm tra lại bằng người thật. King có xen màn nhẹ. Năm màn nhập môn ở đây chọn đường tăng dần theo yêu cầu. |
| [Human-Like Playtesting with Deep Learning, IEEE CIG 2018](https://ieeexplore.ieee.org/abstract/document/8490442/) | Phân biệt hành vi người chơi với tìm lời giải. P0 dùng ba quy tắc đơn giản, chưa huấn luyện mô hình hành vi. |
| [RizgarOzan, Match-3 Lab](https://github.com/RizgarOzan/match3-lab) | Tham khảo cách so sánh bot ngẫu nhiên và tham lam trên cùng luật, hạt giống cố định và kiểm tra lặp lại. |
| [Michael Fogleman, Solving Rush Hour](https://www.michaelfogleman.com/rush/) | Tham khảo sàng lọc bằng Solver. Saigon Rush đưa mỗi xe ra đúng một lần nên số bước chủ yếu phản ánh số xe. P0 dùng thêm lớp chắn và áp lực bãi. Chống trùng hàng loạt để sau. |
| [Yeray Pachon, kinh nghiệm thiết kế tại Popcore](https://yipidev.com/Projects-yeray-pachon) | Bối cảnh về duyệt bố cục, màn đặc biệt và thử nghiệm cân bằng. Đây là portfolio cá nhân, không phải tài liệu công khai về thuật toán nội bộ của Parking Jam. |

## Chạy lại

Sau khi cài phụ thuộc bằng `npm ci`, chạy các lệnh sau từ thư mục gốc. So sánh trước và sau cần có commit gốc trong lịch sử Git.

```powershell
npm test
npm run solve-levels
npm run build
$env:BALANCE_BASELINE='1'
npm run test -- src/core/__tests__/difficulty.test.ts
Remove-Item Env:BALANCE_BASELINE
# Khi Vite đang chạy ở http://localhost:5186
node tools/qa_difficulty.mjs
node tools/qa_lab.mjs
node tools/qa_playtest.mjs
```

Đặt biến môi trường GAME_URL nếu máy chủ Lab chạy cổng khác. Ảnh kiểm tra cục bộ lưu trong `.harness-game/memory/qa/balance-2.png` và `balance-5.png`. Thư mục Harness được loại khỏi Git, nên toàn bộ phương pháp, nguồn và bảng đối chứng được lưu trong tài liệu này.
