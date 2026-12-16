# Puzzle Lab cho người thiết kế màn

Ngày 16-12-2026. Tài liệu này thay thế luồng Thư viện, Trong game và Của tôi. Bản công khai và bản thử Wi-Fi cho phép tạo, chơi thử, lưu nháp, nhập và xuất JSON, áp dụng, sửa và xóa màn trong chiến dịch riêng. Các tab cùng hồ sơ trình duyệt và cùng địa chỉ trang dùng chung dữ liệu IndexedDB. Tải lại trang để thấy thay đổi từ tab khác. Chọn **… → Khôi phục chiến dịch gốc** để gỡ chiến dịch riêng và giữ bản nháp. Chỉ bản phát triển trên localhost ghi được tệp chiến dịch gốc. Máy chủ công khai chặn đường dẫn ghi chiến dịch.

## P2 · Thống kê chơi thử

Mở **Thống kê chơi thử** trong Lab để đối chiếu độ khó mô phỏng với lượt chơi chiến dịch hoặc bản thử. [Cách ghi, nhập dữ liệu từ điện thoại và nguồn nghiên cứu](LAB_PLAYTEST.md).

## Từ ý tưởng đến bản chơi được

1. Trong Puzzle Lab, chạm một dòng để chỉnh sửa trên phố 3D hoặc chọn **Tạo màn** để xếp tay. Bấm **Lưu** để chuyển sang hàng chờ.
2. **Tạo hàng loạt** hiển thị giới hạn 50 màn mỗi lần. Nhập 1–50 màn, chọn nhanh khoảng điểm hoặc sửa **Mức đầu** và **Mức cuối**, rồi chọn phủ bạt nếu cần. **Tạo để xem trước** tự chọn xe, màu, kích thước, ô chờ, tên khu phố và số ngẫu nhiên mới. Xe bị chắn mới được phủ bạt. Mốc bắt đầu là 30 điểm mục tiêu. Mức đo có thể khác mục tiêu. Trình tạo từng màn có tùy chọn phủ bạt riêng.
3. Trong **Chờ duyệt**, đánh dấu những màn cần áp dụng. Hệ thống đo cả chiến dịch, thay bản sửa tại đúng mã màn và sắp xếp ổn định theo điểm tăng dần. Màn bằng điểm giữ thứ tự cũ. Vị trí dự kiến hiện ngay bên tên. Nếu hai màn liền kề cách nhau hơn 12 điểm, Lab đề nghị thêm màn đệm. Cảnh báo này không chặn admin.
4. **Áp dụng vào game** xác nhận trước khi ghi, kiểm tra lại trên máy chủ, đánh lại thứ tự và cập nhật danh sách trò chơi. ID của màn cũ được giữ khi đổi thứ tự. Tạo mới dùng ID mới. Một lần áp dụng tối đa 50 thay đổi. Cần build và triển khai lại để phân phối cho máy khác.
5. Biểu tượng thùng rác xóa một màn đã áp dụng. **… → Xóa tất cả màn trong game** dọn chiến dịch. Cả hai đều cần xác nhận. Các thay đổi chưa duyệt vẫn còn trong trình duyệt, bản sửa của màn đã xóa trở thành ứng viên mới. Khi trống, nút chơi bị khóa và Lab vẫn mở được.
6. Menu … có nhập và xuất JSON. Các nhóm cũ từ IndexedDB được đọc thành hàng chờ trên cùng trình duyệt và cổng. Dùng Phân tích trên trình sửa để xem kết quả từng bot.

## Gara

Trong **Tạo hàng loạt**, ở **Gara từ mức Vừa** chọn số xe cố định hoặc **Tăng dần · 1–5 xe**. Khi tạo hoặc sửa một màn, dùng **Phủ bạt xe** và **Chọn xe vào gara** ngay dưới khay xe và vật cản. Phủ bạt áp dụng cho xe đang chọn hoặc xe sắp đặt. Chạm 1–5 xe theo thứ tự ra, giữ ít nhất một xe trên đường → **Chọn vị trí** → chạm ô sáng trên bản đồ → chạm mũi tên hướng xe ra → **Đặt gara**. Để sửa, chạm gara rồi chọn **Vị trí và hướng xe ra**. Xem [luật, màn mẫu và nghiên cứu](LAB_GARAGE.md).

## Hướng dẫn trước màn chơi

Trong Lab, dòng **Hướng dẫn** đánh dấu lần đầu xuất hiện của từng tình huống theo thứ tự dự kiến sau khi áp dụng các mục đang chọn. Khi thay đổi danh sách, Lab tính lại vị trí. Admin chơi thử trực tiếp trong Lab không đi qua bài tập và không làm thay đổi lịch sử học. Không cần tạo thêm bản ghi trong danh sách màn.

Khi người chơi bấm Chơi, Chọn màn hoặc sang màn kế, game đọc dữ liệu màn đích. Bài cơ bản dùng 6 xe, 2 màu và 4 ô chờ. Bài cùng màu khác loại được kích hoạt khi có ít nhất hai kiểu xe cùng màu, kể cả hàng xe trong gara. Bài mở bạt yêu cầu có xe còn bị che sau khi engine xử lý lối ra ban đầu. Nếu nhiều bài cùng cần thiết, thứ tự là cơ bản, cùng màu khác loại, mở bạt rồi xe trong gara. Bài gara xuất hiện khi có ít nhất một xe đang chờ trong gara.

Mỗi bài là một bàn tập riêng dùng bối cảnh màn đích. Chạm xe có vòng sáng theo hướng dẫn để thắng. Nhấn nhầm không tốn lượt. Có thể tạm dừng, tập lại hoặc về menu. Chỉ khi thắng, trình duyệt mới lưu từng bài trong localStorage với khóa saigon_rush_tutorial_v1_ kèm basic, mixed, covered hoặc garage. Mất dữ liệu trình duyệt sẽ phải học lại. Bài tập không có sao, không chiếm số màn. Khi đã học đủ, game tự mở màn đã chọn. Trong chiến dịch 50 màn kiểm tra ngày 16-12-2026, ba vị trí đầu tiên là 1, 2 và 13. Đây là kết quả của tập dữ liệu đó.

Thiết kế dựa trên yêu cầu người chơi và luật trong src/core/rules.ts. Xem src/levels/tutorial.ts, src/core/__tests__/tutorial.test.ts và tools/qa_tutorial.mjs. Bài thử gara dùng màn riêng qua tools/qa_garage.mjs.

## Tạo đợt tiếp theo

Số thứ tự màn và điểm độ khó độc lập. Lab gợi ý điểm đầu cao hơn điểm cao nhất đang có trong game và hàng chờ 1 điểm, riêng sau 15 là 17 để giữ bài làm quen. Giới hạn từ 15 đến 100. Điểm cuối tự gợi ý theo số màn, khoảng 10 điểm mỗi bước sau hai màn làm quen. Ví dụ 5 màn đầu có khoảng gợi ý 15–47, 8 màn đầu có khoảng 15–72. Khi tạo tiếp, mức trần gợi ý là giá trị lớn hơn giữa 72 và điểm đầu cộng 20, tối đa 100. Tạo một màn sau phần làm quen được chừa thêm tối đa 5 điểm để tìm lời giải. Khi đã đạt 100, chọn lại khoảng để thêm màn trung gian. Nếu đã nhập tay hoặc bấm chọn nhanh, thay đổi số màn không ghi đè lựa chọn đó. Khi dải rộng, Lab gợi ý số màn để tăng đều.

Chọn nhanh Dễ → Khó đặt 15–72, Dễ đặt 15–29, Vừa đặt 30–54, Khó đặt 55–100. Chỉ nhận màn có điểm mô phỏng trong khoảng, kể cả hai đầu. Khoảng hẹp có thể trả ít màn hơn yêu cầu. Lab báo số thực tạo. Nhập sai sẽ có thông báo tiếng Việt ngay trong bảng. Xóa khỏi hàng chờ, xóa khỏi game và áp dụng dùng hộp xác nhận của Lab. Hủy hoặc Escape giữ nguyên dữ liệu và lựa chọn.

## Biểu đồ và màn đệm

Khi có ít nhất 2 màn hợp lệ, mở **Biểu đồ độ khó** và chạm hoặc kéo trên đường biểu diễn để đọc từng điểm. Có thể dùng phím mũi tên. Trục ngang là thứ tự chơi, trục dọc là điểm mô phỏng từ 0 đến 100. Đoạn đỏ tăng trên 12 điểm. Khi chọn bản sửa hoặc màn mới, biểu đồ chuyển sang thứ tự dự kiến sau khi áp dụng. Bỏ chọn để đối chiếu với bản đang chơi. Với tối đa 25 màn, chấm xanh nhạt đánh dấu màn chờ duyệt. Danh sách dài dùng đường liên tục, trượt xem trạng thái từng màn.

Bấm **Tạo thử … màn đệm** để tìm màn nằm giữa các cặp tăng nhanh. Lab giữ nguyên các lựa chọn trước và đưa màn tìm được vào hàng chờ. Nếu cần, bỏ chọn, xóa hoặc thử lại. Mốc 12 là cảnh báo, không chặn admin. Bấm **Áp dụng** mới ghi game. Mỗi lượt áp dụng vẫn giới hạn 50 thay đổi.

Thử ngày 16-12-2026 với dãy 15, 17, 39, 49, 66. Hai vị trí gợi ý là 28 và 58. Với năm mã ngẫu nhiên 42, 813, 55, 176 và 1256, cả năm lần tìm được hai màn có lời giải. Bước lớn nhất giảm từ 22 xuống 11–12 điểm. Đây là mô phỏng, chưa đo trên người chơi. Kịch bản [kiểm tra trình duyệt](../../tools/qa_curve.mjs) cần một chiến dịch có đoạn tăng nhanh, thử trên bộ 5 màn và nhập thêm 50 màn mẫu trong phiên tách biệt.

## Phân bổ điểm trong một lần tạo hàng loạt

Bộ sinh ưu tiên màn gần điểm mục tiêu và ít trùng điểm đã đo trong chính đợt này. Từ lần thứ năm cùng điểm, ưu tiên mạnh phương án khác. Nếu hết lượt tìm, vẫn có thể giữ màn trùng điểm để đủ số lượng. Khi chỉ tạo màn Dễ, sau hai màn làm quen, bộ sinh thử 9 hoặc 12 xe, 3 hoặc 4 màu, 4–6 ô chờ và nhiều cách chắn đường. Các phương án Dễ có lời giải đã đo được dùng lại cho vị trí khác sau khi kiểm tra trùng bố cục. Điểm hiển thị vẫn do mô phỏng tính.

Mốc 4 tính theo điểm số cụ thể như 21, không tính theo nhãn Dễ, Vừa, Khó. Mốc này chỉ hướng dẫn tạo hàng loạt. Không sửa màn cũ, không giới hạn chọn, nhập, chỉnh sửa hay áp dụng. Căn cứ là phản hồi về các màn 21 điểm liên tiếp và chạy thử bộ sinh nội bộ, không dùng nguồn bên ngoài cho thay đổi này.

## Hai màn làm quen và xóa trong hàng chờ

Khi bắt đầu một chiến dịch bằng **Dễ** hoặc **Dễ → Khó**, hai màn đầu giữ 6 xe, 2 màu, mỗi màu 3 xe và 4 ô chờ. Không có vật cản hay xe phủ bạt. Màn 15 điểm có một loại xe cho mỗi màu. Màn 17 điểm đổi một xe máy thành xe giao hàng cùng màu, cùng chiều dài. Nhóm màu còn lại giữ nguyên loại xe. Bố cục được sinh độc lập. Bộ sinh chỉ nhận màn có điểm đo đúng mục tiêu. Nếu chỉ tạo một màn đầu, lần tạo tiếp theo nhận biết màn đồng nhất trong game hoặc hàng chờ và chuyển sang màn trộn kiểu xe. Các màn đã có vẫn được giữ.

Trong **Chờ duyệt**, chọn từng mục hoặc **Chọn tất cả**, sau đó bấm **Xóa N mục** ở cạnh nút áp dụng và xác nhận. Chỉ các mục được đánh dấu bị xóa khỏi IndexedDB. Thùng rác ở phần Trong game vẫn là thao tác riêng. Kiểm tra bằng `node tools/qa_library.mjs` và `node tools/qa_lab_admin.mjs`.

## Điểm đo

[Phân tích P0](LAB_DIFFICULTY.md) và [thuật toán sinh](LAB_PRODUCTION.md) mô tả cách đánh giá. [Worker](../../src/lab/scoreWorker.ts) chạy lại mô phỏng khi mở danh sách. Mỗi chính sách chơi 200 lượt. Điểm là tổng tỷ lệ thua ngẫu nhiên × 15, ưu tiên màu × 45, nhìn trước × 20, cộng tối đa 10 điểm cho lớp chắn và 10 điểm cho áp lực bãi. Mỗi xe vẫn bị che khi bắt đầu cộng 2 điểm, tối đa 6 điểm. Bàn có 6 xe, 2 màu và 4 ô chờ được cộng 2 điểm khi cùng màu có nhiều kiểu xe. Bot dựa trên màu và đường đi, nên đây là phần bù cho việc phân biệt hình dáng do dự án quy định. Tổng làm tròn và giới hạn 100. Đây là quy ước thiết kế về thông tin bị ẩn. Dễ dưới 30, Vừa từ 30, Khó từ 55 và Rất khó từ 75. Điểm trên mỗi dòng là điểm đo, đích là đầu vào bộ sinh. Hết giờ, vô nghiệm hoặc dữ liệu sai đều chặn áp dụng. Chưa có dữ liệu người chơi để hiệu chỉnh điểm hoặc khẳng định tỷ lệ thắng thật.

## Ghi và phục hồi

[Plugin Vite](../../tools/campaignPlugin.ts) chỉ xử lý ghi qua HTTP POST từ đúng origin trên loopback. Đây là công cụ cho máy phát triển tin cậy, chưa có phân quyền tài khoản hoặc quản trị từ xa. Phía máy chủ kiểm tra danh sách hiện tại, cấu trúc, trùng bố cục và lời giải. Chỉ thay manifest sau khi ghi các tệp có tên theo hàm băm. Bản manifest trước khi ghi nằm tại `.harness-game/memory/campaign-backups/`. Khôi phục các tệp lab-*.json tương ứng từ cùng thư mục nếu chúng đã được chuyển khỏi public/levels, sau đó sao chép bản thích hợp về `public/levels/manifest.json` rồi tải lại trang khi cần phục hồi. Giữ các tệp JSON cũ nếu muốn phục hồi. Không tự đồng bộ dữ liệu chờ giữa trình duyệt hoặc máy.

## Nghiên cứu đối chiếu

- [Unity Manual – Scenes in Build](https://docs.unity3d.com/es/current/Manual/BuildSettings.html) mô tả một danh sách cảnh có thứ tự và thao tác chọn cảnh đưa vào bản dựng. Lab dùng thứ tự trong manifest và chọn thay đổi để áp dụng.
- [Unity Remote Config – environments](https://docs.unity.com/en-us/remote-config/how-does-remote-config-work) phân biệt môi trường thử với môi trường phát hành. Lab tách dữ liệu đang soạn khỏi chiến dịch của dự án. Dự án dùng JSON và Vite cục bộ.
- [Human-Like Playtesting with Deep Learning, CIG 2018](https://ieeexplore.ieee.org/abstract/document/8490442/) nghiên cứu dự đoán độ khó dựa trên dữ liệu Candy Crush Saga và Candy Crush Soda Saga. Lab chỉ dùng bot theo luật. Không có bằng chứng cho thấy điểm Lab được hiệu chỉnh như nghiên cứu này.
- [Difficulty Modelling in Mobile Puzzle Games, 2024](https://onlinelibrary.wiley.com/doi/10.1155/2024/5592373) nghiên cứu kết hợp mô phỏng và dữ liệu chơi thực tế. Áp dụng việc tách mục tiêu sinh khỏi kết quả đo. Trọng số và ngưỡng do dự án đặt, không phải thông số của King.

## Kiểm chứng

Đợt thử trước ngày cập nhật hai màn làm quen đã sao lưu năm màn gốc tại `.harness-game/memory/campaign-backups/original-five`. Thay toàn bộ bằng năm màn tự sinh, chọn đợt có đủ năm màn, màn đầu 6 xe và 4 ô, không giảm điểm và có bạt ở ba màn cuối. Mã đợt được ghi nội bộ ở `.harness-game/memory/qa/campaign-curve.json`. Điểm 15, 21, 39, 55, 73. Khoảng tăng lớn nhất 18 điểm. Bản cũ giữ riêng trong fixtures để kiểm thử hồi quy.

`node tools/qa_lab_admin.mjs` thử xóa từng màn, xóa hết, tải lại khi trống, tạo và áp dụng lại, sửa màn, chơi thử trên bản sao. `node tools/qa_difficulty.mjs` đối chiếu điểm bằng giao diện. `npm test` kiểm tra sắp xếp khi thêm màn dễ sau màn khó, thứ tự sau khi xóa, phủ bạt, giải và phát lại từng màn bằng engine.
