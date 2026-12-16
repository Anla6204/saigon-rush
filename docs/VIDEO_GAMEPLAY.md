# Saigon Rush · Còn một ô

**[Video gameplay 45 giây](../artifacts/saigon-rush-gameplay-45s.mp4) · 16/12/2026**

Ý tưởng chủ đạo là cho người xem tự chọn xe trước khi thấy kết quả. Mở giữa Phố lồng đèn khi bãi đã có 5/6 xe. Một xe taxi vàng nằm ngay trước chiếc xe phủ bạt. Nếu chọn đúng, một lần chạm vừa dọn bãi vừa mở đường. Đó là khoảnh khắc đáng nhớ nhất trong bản dựng đề xuất.

## Xem lại bản bàn giao

[Video gốc](../artifacts/saigon-rush.mp4) dài 60,30 giây, dọc 720 × 1280, 30 fps. SHA-256 bắt đầu bằng 8659B072. Mỗi mẫu cách nhau ba giây. Các mốc dưới đây là mẫu quan sát, không phải độ dài chính xác của từng cảnh.

| Mốc lấy mẫu | Người xem thấy gì | Quyết định dựng |
|---|---|---|
| 1,5–10,5 giây | Menu rồi các bước tập với vòng chỉ dẫn và nhiều chữ | Bắt đầu ngay tại một quyết định trong màn 5. Dành logo cho đoạn kết. |
| 13,5–28,5 giây | Hai bàn chơi nhỏ, hướng dẫn chen giữa hai màn. Cùng một góc cao và cùng cỡ cảnh | Chọn một lượt ghép dễ đọc. Đổi cỡ cảnh khi chuyển từ nhìn đường sang nhìn xe vào bãi. |
| 31,5 và 34,5 giây | Bảng thắng rồi danh sách chọn màn | Nối hai khu phố bằng hướng xe chạy và âm thanh. |
| 37,5–43,5 giây | Lại vào bài tập | Quay gara và bạt trong màn thật. |
| 46,5–58,5 giây | Bàn khó, rồi bảng thắng | Dành đủ thời gian để nhìn thấy ô trống cuối cùng và tác động của nước đi. |

[Script quay](../tools/record_gameplay.mjs) chạm đều mỗi 810 hoặc 900 ms trong màn chính. Không có khoảng dừng riêng trước nước quyết định. Script thu chung Web Audio rồi chuẩn hóa toàn đoạn. FFmpeg đo bản MP4 ở −15,7 LUFS tích hợp, LRA 6,6 LU và đỉnh thực −1,4 dBTP. Các số này không cho biết tiếng nào đang lấn tiếng nào. Cần nghe thử bản phối mới trên loa điện thoại trước khi duyệt.

## Bài học từ người làm trailer và dựng phim

| Nguồn | Nguyên tắc và cách áp dụng |
|---|---|
| Derek Lieu · [Simple Game Trailer Templates](https://www.derek-lieu.com/blog/2020/3/1/simple-game-trailer-templates) và [Capture for the Backseats](https://www.derek-lieu.com/blog/2019/11/25/capture-for-the-backseats) | Mở bằng hành động có sức hút, chọn chuyển động đọc được ngay khi hình nhỏ. Cho thấy hai xe vàng trong bãi, một ô trống và taxi vàng trên đường. |
| [GDC · Capturing Great Footage for Game Trailers](https://www.gdcvault.com/play/1025079) và Derek Lieu · [Marketing Camera](https://www.derek-lieu.com/blog/2022/11/19/how-to-make-a-freecam-or-marketing-camera-for-game-trailers) | Chuẩn bị tình huống, điều khiển máy và quay nhiều lần. Dùng cùng chuỗi nước đi để quay toàn cảnh và cận cảnh 3D. |
| Alexander Huls · [Editing Action](https://blog.frame.io/2019/01/31/editing-action-scenes/) | Giữ cho người xem biết vị trí và hướng chuyển động. Taxi vàng đi về trái, giữ hướng đó qua điểm cắt. Khi cần so màu, trở về góc chơi quen thuộc. |
| Adobe · [Match cut](https://www.adobe.com/creativecloud/video/post-production/cuts-in-film/match-cut.html) và [J-cut, L-cut](https://helpx.adobe.com/premiere/desktop/edit-projects/trim-clips/perform-j-cuts-and-l-cuts.html) | Nối cảnh bằng hình dạng, hướng chuyển động hoặc âm thanh vắt qua điểm cắt. Đưa tiếng chợ vào trước hình Chợ Bến Thành. Giữ đuôi tiếng ghép khi đổi phố. |
| Derek Lieu · [Basic Guide to Trailer Sound Editing](https://www.derek-lieu.com/blog/2020/11/24/basic-guide-to-trailer-sound-editing) và [Sound Effects as Trailer Score](https://www.derek-lieu.com/blog/2018/5/22/sound-effects-as-trailer-score) | Mỗi nhịp có một âm thanh chính. Xây tiết tấu từ tiếng xe rời chỗ, vào bãi, rồi tiếng ghép ba. |
| Chris McCaleb trả lời Yuri Baranovsky · [How to Edit With Silence](https://blog.frame.io/2017/05/08/edit-with-silence/) | Tạo tương phản bằng khoảng lặng. Rút nhạc ngay trước khi người chơi chạm chiếc taxi quyết định. |

## Kịch bản đề xuất · 45 giây, 9:16

Các mốc thời gian, góc và mức âm dưới đây là điểm xuất phát để dựng thử. Giữ một bản quay liền mạch riêng nếu cần chứng minh toàn bộ lượt chơi.

| Giây | Hình, máy và điểm cắt | Âm thanh |
|---|---|---|
| 0–3 | Phố lồng đèn, sau nước 5. Khung đầu thấy cả bàn và bãi. Dòng chữ ngắn **Còn 1 ô. Chọn xe nào?** trên phần mái nhà. Giữ yên cho người xem chọn. | Tiếng phố nhỏ, một tiếng cảnh báo. Chừa khoảng trống trước cú chạm. |
| 3–6 | Chạm taxi vàng. Giữ góc chơi đến khi ba xe vàng biến mất và bạt mở. Giữ thêm khoảng nửa giây để người xem thấy xe giao hàng xanh lá. | Tiếng xe, tiếng ghép nổi rõ rồi nhạc mới vào. |
| 6–10 | Cắt sang Hẻm 206. Một cú máy thấp ngang mái taxi xanh ngọc đi qua mặt tiền. Theo xe một đoạn ngắn rồi cắt lên toàn bàn cùng chiều chuyển động. | Động cơ nối qua điểm cắt. Một câu rao xa nếu có bản ghi được phép dùng. |
| 10–16 | Màn 1, giữ khung gameplay thật qua bốn nước đầu. Xe máy vàng xen giữa các taxi. Bãi tự nhóm ba taxi, còn lại xe máy. | Ba điểm nhấn dành cho ba taxi, giảm nhạc ngay lúc ghép. |
| 16–21 | Chợ Bến Thành, từ sau nước 4. Dành một thoáng cho mặt đồng hồ và quầy trái cây, rồi cho xe giao hàng và xe máy vàng vào bãi. Người xem nhận ra khác loại vẫn ghép được. | Tiếng chợ vào sớm 6–8 khung ở 30 fps. Để tiếng ghép ngân sang cảnh tiếp. |
| 21–27 | Trở lại Phố lồng đèn từ đầu màn. Giữ toàn cảnh khi xe thứ ba mở lối gara. Cận cửa gara lúc xe mới ra. Sau nước 5, trở về đúng bố cục mở đầu. | Nhịp xe dồn dần. Nhấn hai lần gara nhả xe, không chèn tiếng quét ở mỗi lần cắt. |
| 27–32 | Chữ **Nếu chọn xe xanh lá…**. Quay nhánh thua thật. Cắt thẳng về cùng khung 5/6 với chữ **Thử lại**. Phát lại taxi vàng ra trái, lần này theo xe từ góc chéo. | Nhạc ngắt 0,3–0,5 giây lúc bãi đầy. Tiếng ghép vàng đưa nhạc trở lại. |
| 32–41 | Tiếp tục nhánh thắng. Giữ góc gameplay qua các bộ xanh ngọc, xanh lá rồi đỏ. Chậm một nhịp trước taxi đỏ cuối. Giữ khung sau khi bãi trống để thấy thắng. | Nhịp ghép tăng dần. Chừa chỗ cho âm thắng thật. |
| 41–45 | Logo Saigon Rush trên nền phố vừa thông đường. Chừa hai giây cuối để đọc tên. | Hạ nhạc và để một tiếng xe xa dần khép cảnh. |

**Phương án ngắn** nếu đoạn lặp làm mất nhịp, bỏ nhánh thua và lần phát lại, nối từ cảnh gara sang đoạn giải cuối. Không dựng hiệu ứng tua ngược dễ khiến người xem hiểu nhầm về tính năng hoàn tác.

## Hướng dẫn quay và dựng

- **Góc chơi** giữ nguyên camera và giao diện chính khi phải ra quyết định. Mục tiêu khoảng ba phần tư thời lượng là gameplay đọc được. Không cắt mất bãi để phóng lớn xe. Ẩn hướng dẫn, menu và dấu chạm phụ trong lượt quay riêng.
- **Cận cảnh 3D** đặt máy trong cảnh thật, thử góc nhìn chếch xuống 25–35° so với mặt đường. Đặt xe ở một phần ba phía sau theo hướng chạy, chừa đường trước đầu xe. Quay thử 1–1,5 giây, dịch máy song song khoảng một thân xe, tăng và giảm tốc nhẹ. Kiểm tra tường, mặt sau nhà và khoảng trống ngoài bàn. Nếu lộ mép mô hình, nâng góc hoặc thu khung.
- **Chuyển cảnh** lấy khung bánh trước qua vạch đường làm mốc đồng bộ hai góc của cùng một lượt. Khi đổi địa điểm, dùng tiếng chợ hoặc nét tương đồng của biển hiệu. Chỉ cắt sau khi thấy kết quả nếu nước đi làm đổi trạng thái bãi.
- **Hiệu ứng** ưu tiên hiệu ứng ghép thật. Nếu thử tắt tiếng mà khó thấy ô cuối, thêm một nhịp viền sáng quanh ô đó trong 6–8 khung hình. Giữ nguyên màu xe. Tránh rung toàn màn hình, nháy trắng và làm mờ chiếc xe người xem đang chọn.
- **Âm thanh** xuất riêng nhạc, môi trường và hiệu ứng từ [AudioManager](../src/audio/AudioManager.ts). Thử hạ nhạc 3–5 dB quanh tiếng ghép rồi trả dần trong 0,3 giây. So với bản cũ ở cùng độ lớn. Kiểm tra loa đơn, tai nghe và chế độ tắt tiếng. Xác nhận quyền dùng nhạc, tiếng rao trước khi công bố.
- **Xuất thử** quay mới ở độ phân giải gốc 1080 × 1920 nếu máy duy trì nhịp khung ổn định. Ưu tiên 30 fps đều. Chỉ dùng 60 fps cho đoạn quay được đủ 60 khung khác nhau mỗi giây. Giữ file cũ để đối chiếu.

## Dữ liệu cho người quay

Đã chạy ba tuyến dưới đây qua GameEngine cục bộ tới trạng thái thắng. Mỗi số n tương ứng mã gen-n trong JSON của màn. [Mã điều khiển các nước đi và góc quay](../tools/trailer-camera.js).

| Màn | Thứ tự xe | Mốc cần quay |
|---|---|---|
| Hẻm buổi sáng | 2, 4, 3, 1, 5, 6 | Nước 4 ghép ba taxi xanh ngọc. |
| Chợ Bến Thành | 2, 5, 3, 1, 6, 4 | Nước 5 và 6 hoàn tất bộ vàng khác loại xe. |
| Phố lồng đèn | 2, 5, 3, 8, 4, 6, 1, 7, 9, 11, 12, 10 | Gara nhả xe ở nước 3 và 5. Sau nước 5 chọn gen-9 sẽ thua do đầy bãi. Chọn gen-6 ghép vàng và mở bạt gen-7. Gen-1 cũng là lựa chọn an toàn. |

## Điều kiện để nghiệm thu bản dựng mới

1. Thử riêng 6 giây đầu ở kích thước điện thoại, tắt tiếng. Người chưa chơi chỉ được ô cuối và giải thích vì sao ba xe biến mất.
2. Xem liền mạch một lượt. Phân biệt rõ nhánh thua và nhánh thắng, nhìn được gara nhả xe và bạt mở. Nếu hiểu nhầm là game tự tua lại, bỏ đoạn so sánh.
3. Soát từng điểm cắt qua hai góc máy, không đổi hướng xe vô cớ, không nhảy vị trí, không lộ mép cảnh. Kiểm tra âm khớp hình trên loa điện thoại.
4. Đưa bản dựng mới cho người dùng duyệt trước khi đánh dấu hoàn tất. Bản 45 giây đã được giải mã đủ 1.350 khung hình.
