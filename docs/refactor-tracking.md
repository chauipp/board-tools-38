# Theo dõi refactor Board Tools — PR #4–#10

File **duy nhất** theo dõi plan, trạng thái PR, review, lỗi, kiểm thử và mọi thao tác của đợt refactor.

Thay cho ba file cũ:
- `docs/refactor-status-report.md`
- `docs/review-pr-4-9.md`
- `docs/superpowers/plans/2026-11-28-refactor-master-plan.md`

Plan và các vòng review 1–2 có thể đọc bằng `git show 15af96e:<path>` trên nhánh `refactor/7.2-docs`. Phần kiểm toán vòng 3 được viết sau commit đó; năm phát hiện của vòng này được giữ ở mục 4.1. Báo cáo trạng thái cũ chưa được Git theo dõi.

## 0. Luật cập nhật file này (bắt buộc cho Claude, Codex và mọi agent)

1. **Trước khi làm bất cứ gì với các PR refactor:** đọc mục 1–4.
2. **Sau mỗi thao tác**, thêm một dòng vào **mục 8 (Nhật ký)** cùng lượt làm việc. Thao tác gồm: review, sửa code, commit, push, merge, retarget, kiểm tay, quyết định của chủ dự án. Đừng để dồn sang lượt sau.
3. **Mỗi dòng nhật ký ghi đủ:**
   - thời gian `YYYY-MM-DD HH:mm`;
   - agent: `Claude`, `Codex` hay `Chủ dự án`;
   - PR liên quan;
   - việc đã làm;
   - SHA/nhánh nếu có;
   - kết quả hoặc bằng chứng.
   Không ghi lý luận dài.
4. **Sửa đúng mục nếu trạng thái đổi:**
   - bảng PR (mục 1);
   - bảng phát hiện (mục 4): thêm dòng mới, hoặc đổi cột Trạng thái;
   - kết quả kiểm (mục 5, 6).
   Không xoá dòng phát hiện đã đóng. Chỉ đổi Trạng thái và ghi SHA sửa.
5. **Phát hiện mới:**
   - đặt mã tiếp theo trong nhóm (`R3-6`, `M-4`…);
   - ghi rõ nguồn (agent nào tìm ra) và bằng chứng (lệnh, test, SHA).
   - Kết luận "đã sửa" phải kèm commit **và** phép kiểm đã chạy.
6. **Thay đổi chưa commit:** ghi rõ "chưa commit" và nằm trên nhánh nào (mục 7).
7. **Không ghi secret,** mật khẩu tài khoản test hay connection string.

---

## 1. Trạng thái PR (đối chiếu #8 trên GitHub ngày 2026-11-29 14:31)

| PR | Nội dung | Head | Base | Trạng thái | Chặn bởi |
|---|---|---|---|---|---|
| [#4](https://github.com/chauipp/board-tools-38/pull/4) | Phase 0: sửa/tách smoke, `verify`, CI, mojibake | `73fb0ea` | `main` | ✅ **Đã merge** `96b2018` | — |
| [#6](https://github.com/chauipp/board-tools-38/pull/6) | Track D: tách CSS (4.1), API client (5.1) | `61fd73d` | `main` | ✅ **Đã merge** `c780045` | — |
| [#5](https://github.com/chauipp/board-tools-38/pull/5) | Track A: tách server (1.1–1.4) | `f45cec9` | `main` | ✅ **Đã merge** `d19eb75` | — |
| [#7](https://github.com/chauipp/board-tools-38/pull/7) | Track B: tách IdeaMap (2.1–2.9) | `43f8ffa` | `main` | ✅ **Đã merge** `c143cdb` | — (CI `main` xanh, run 46237993709). P-1, P-2 hoãn theo chủ dự án; R5-3, R5-7 sang PR riêng |
| [#8](https://github.com/chauipp/board-tools-38/pull/8) | Track C: tách game-design (3.1, 3.2) | `2d7c509` | `main` | ✅ **Đã merge** `89ae2e7` | — (CI `main` xanh, run 46239957760) |
| [#9](https://github.com/chauipp/board-tools-38/pull/9) | Phase 6–7: `shared/`, ESLint, tài liệu | `c6a76ab` | `main` | ✅ **Đã merge** `c2df206` | — (CI `main` xanh, run 46241912571). P-3, D-1 mở, không chặn |
| [#10](https://github.com/chauipp/board-tools-38/pull/10) | 2.9 tiếp: IdeaMap < 400 dòng | `1b1863d` | `main` (đổi base 2026-11-29 18:52) | ✅ **Đã merge** `7101cd5` | — (CI `main` xanh, run 46260491257). L-1, L-2 mở, không chặn |
| [#12](https://github.com/chauipp/board-tools-38/pull/12) | Undo/Redo nhiều editor | `e137cd8` + commit tracker (push lượt này) | `main` | Chờ CI trên head mới | Codex đồng ý merge sau khi chỉnh test đối chứng, push và CI xanh trên đúng head mới. Test đã chỉnh ở `e137cd8` (Claude). |

Ghi chú:
- **Đã đóng:** [#3](https://github.com/chauipp/board-tools-38/pull/3) `codex/project-refactor`, theo quyết định chủ dự án. Nhánh vẫn giữ.
- **Kết quả chính:** `IdeaMap.jsx` từ 5.905 xuống 395 dòng (trên #10). `server/index.js` từ 782 xuống 41 dòng (đã vào `main`).
- **Cách merge đang dùng:** merge commit, không squash, **không xoá nhánh nguồn**. #7 đã đổi base sang `main`. Repo đang tắt "Automatically delete head branches".

## 2. Thứ tự merge còn lại

1. ~~**#7:**~~ ✅ merge 2026-11-29 14:26 (`c143cdb`, head `43f8ffa`, `--match-head-commit`); CI `main` xanh (run 46237993709). Bỏ patch M-1 chưa commit trong thư mục chính trước khi #10 nhận #7 (mục 7).
2. ~~**#8:**~~ ✅ merge 2026-11-29 14:52 (`89ae2e7`, head `2d7c509`, chủ dự án bấm merge trên GitHub vì lệnh `gh pr merge` của Claude bị bộ kiểm quyền chặn); CI `main` xanh (run 46239957760); cây `main` = `5c95ad8`, trùng cây đã `verify`.
3. ~~**#9:**~~ ✅ merge 2026-11-29 15:17 (`c2df206`, head `c6a76ab`, chủ dự án bấm merge); CI `main` xanh (run 46241912571); cây `main` = cây `c6a76ab`. R5-5 đã giải trong `c6a76ab`.
4. ~~**#10:**~~ ✅ merge 2026-11-29 19:05 (`7101cd5`, head `1b1863d`, chủ dự án bấm merge); CI `main` xanh (run 46260491257); cây `main` = cây `1b1863d`. **Hết chuỗi PR #4–#10.**

Việc còn lại sau chuỗi PR: PR riêng cho R5-3 (Undo) và R5-7; commit tài liệu D-1 (đưa tracker và luật `AGENTS.md` vào repo, xoá hai file cũ); dọn thư mục chính (nhánh `refactor/2.9b-ideamap-compose` cục bộ cũ + patch M-1 lỗi thời); các mã P3 còn mở (M-2, M-3, M-4, P-1, P-2, P-3, L-1, L-2, R4-5 a–c).

Quy trình mỗi lần merge:
1. Kiểm head, CI, mergeable trên GitHub.
2. Gộp thử trong worktree tạm và chạy `npm run verify`.
3. Merge với `--match-head-commit`.
4. Đợi CI trên `main` xanh.
5. Ghi nhật ký.

### 2.1 Bàn giao cho Claude — bắt đầu từ PR #7

> Trạng thái 2026-11-29 13:34 (Claude): R5-2 đã sửa `bd07854`, R5-1 đã sửa `d344c0c`, đều kiểm ở cấp module và kiểm tay hai phiên; R5-3 được chủ dự án chuyển sang PR riêng sau #7. Phần dưới giữ nguyên văn bàn giao của Codex.

Làm trên nhánh nguồn `refactor/2.9-cleanup`. Mốc tái hiện vòng 5 là `d5f3688`; kiểm tra head hiện tại trước khi sửa để giữ các thay đổi mới hơn. Ưu tiên R5-3 → R5-2 → R5-1. Mục 4.1 ghi trình tự sự kiện và payload sai của từng ca.

| Ca | Kết quả bắt buộc sau khi lưu và tải lại |
|---|---|
| R5-3 · hai editor tạo trùng ID, merge rồi Undo/Redo | Undo chỉ còn Peer. Redo có đúng Peer và Mine, mỗi thẻ một ID, giữ cả sửa đổi mới của peer. Kiểm cả payload PUT và nội dung cả hai phiên sau reload. |
| R5-2 · khôi phục snapshot khi PUT cũ đang bay | Sau restore chỉ còn dữ liệu snapshot. Cho phản hồi cũ về muộn ở cả nhánh thành công, 409 và lỗi mạng. Nếu người dùng vừa sửa sau restore, chỉnh sửa mới vẫn lưu đúng; callback cũ không làm phát sinh lần ghi nội dung trước restore. |
| R5-1 · mất phản hồi lúc tạo thẻ | Mô phỏng riêng hai khả năng: server đã ghi nhưng mất ACK, hoặc yêu cầu chưa đến server. Sau cập nhật của peer và retry, mỗi thao tác tạo sinh đúng một thẻ. Thêm đối chứng hai người cố ý tạo hai thẻ giống nội dung: vẫn phải còn hai thẻ. |

Với mỗi ca, thêm test điều khiển được thứ tự sự kiện, xác nhận test bắt được lỗi trên bản trước sửa, rồi sửa và chạy lại. Giữ các test R3/R4. Trên bản gộp với `main`, chạy `npm run verify` và kiểm hai phiên editor trên board thử. Dùng lỗi mạng hoặc phản hồi trễ có kiểm soát cho ca khó tái hiện bằng tay; ghi rõ tầng đã kiểm và kết quả sau reload. Bằng chứng vòng 5 hiện tại mới ở cấp module.

Nếu còn sai, giữ mã lỗi mở, ghi trình tự gây lỗi mới rồi lặp lại sửa → test → kiểm bản gộp. Chỉ đóng từng mã khi có SHA sửa và kết quả đạt đúng tiêu chí. Ghi vào mục 4–6 và nhật ký mục 8; sau đó tiếp tục trình tự review/merge ở mục 2.

## 3. Plan và mức hoàn thành

Mốc mã nguồn dùng để lập plan: `cc60553` trên `main`. Quy ước ghi trong plan gốc:
- refactor không đổi hành vi (ngoại lệ: lỗi B1–B3);
- một task = một PR theo đề xuất ban đầu; thực tế các task đã được gom theo track như bảng mục 1;
- giữ comment "vì sao" khi di chuyển code;
- không đổi class CSS, `title`, `data-*` hay chữ trên UI;
- không thêm dependency, không format hàng loạt;
- di chuyển nguyên văn trước, dọn sau;
- trong `IdeaMap.jsx` chỉ một agent ghi tại một thời điểm;
- plan sai so với code thì dừng và ghi lại.

Cổng kiểm cho mọi PR: `npm run verify` ở gốc repo. PR đụng UI phải kiểm tay trên dev server (client `7155`, server `3345`).

| Phase / task | Nội dung | PR | Trạng thái |
|---|---|---|---|
| 0.1–0.4 | Sửa smoke (B3), tách smoke, `verify` + CI, mojibake (B2) | #4 | ✅ trên `main` |
| 1.1–1.4 | Một nguồn field board, tách `index.js`, `boards.js`, `board-payload.js`; sửa B1 | #5 | ✅ trên `main` |
| 4.1 | Tách `idea-map.css` thành 23 file, build CSS giống từng byte | #6 | ✅ trên `main` |
| 5.1 | `lib/api.js` có `request()`, 27 test | #6 | ⚠️ Còn P-1 |
| 2.1–2.7 | Tách phần stateless, save-queue, history, useBoardStore, camera, drag helper, hook theo miền | #7 | 🟡 Xong code; R3, R4, R5-1, R5-2, R5-4, R5-6, R6-1 đã sửa (tới `43f8ffa`); Codex đã xác nhận R6-1. R5-3 sang PR riêng |
| 2.8 | Tách JSX thành component | #7 | ⚠️ Còn P-2 |
| 2.9 | Dọn cuối, lazy chunk; IdeaMap < 400 dòng | #7 + #10 | 🟢 395 dòng; R4-4 đã đóng, L-2 không chặn merge |
| 3.1–3.2 | Tách `lib/game-design.js`, panel game-design | #8 | 🟡 Đã retarget và kiểm diff |
| 3.3 | i18n panel game-design (~260 chuỗi) | — | ⏸ Để sau merge. Cần chốt: có dịch file xuất Markdown/JSON không; nhãn tiếng Anh xen kẽ giữ hay dịch; có đổi chữ bản `vi` không |
| 6.1 | `shared/` | #9 | Sẵn sàng merge |
| 7.1–7.2 | ESLint, tài liệu | #9 | Sẵn sàng merge |

Ngoài phạm vi plan (cần chủ dự án quyết riêng):
- ảnh base64 trong document board;
- `board:update` phát toàn bộ board;
- chuyển sang Pointer Events;
- chuyển sang TypeScript.

## 4. Phát hiện review và lỗi

Nguồn:
- **Codex** là reviewer của cả 3 vòng review (chủ dự án xác nhận 2026-11-28).
- **Claude** là tác giả các PR refactor.

Từ nay mỗi dòng ghi rõ `Claude` / `Codex` / `Chủ dự án`.

### 4.1 Đang mở

Chi tiết cách sửa nằm trong commit message; bằng chứng test ở mục 5, kiểm tay ở mục 6.

| Mã | PR | Mức | Nguồn | Vấn đề | Tiêu chí đóng | Trạng thái |
|---|---|---|---|---|---|---|
| R12-9 | #12 | P2 | Codex, history thật + realRebaseHarness | Thẻ 1 tên A. Giữ PUT đổi A→B, Undo ngay về A. Peer chỉ dời thẻ 2 tới x=99. Thả PUT: 409, retry, lưu Undo. Sau khi hàng đợi rỗng, bấm Redo. Payload lần lượt B,B,A,A; DB cuối A, cần B. fx.fields của Undo đã đánh dấu bỏ title. | Phân biệt bản PUT đang bay với bản Undo xếp sau khi xét guard và ghi notes; chỉ ghi phần bước không áp được theo đúng nền có các thao tác trước nó. Test PUT đổi tên đang bay: sau Undo là A, Redo hiện và lưu B, thẻ 2 giữ x=99. | Mở **Claude sửa `2db03fb`, chờ Codex xác nhận:** guard nhớ bản nền lúc bấm; một giá trị trên server là "của mình" khi bằng `from`, bản nền đó, hoặc một trạng thái của các bước trước nó (from/to/base); chỉ khác tất cả mới là người kia đã đổi. Cách này thay cho "bản server ảo" của R12-8: chuỗi đó bỏ qua thao tác thường xen giữa các Undo nên có lần khôi phục bản cũ thành bản thứ hai. Test đúng tiêu chí (Redo hiện và lưu B, thẻ 2 giữ x=99) + 1 ca họ hàng (thẻ tạo khi PUT còn chờ rồi Undo, Redo phải dựng lại), cả hai đỏ trên `3ded2b1`. Test R12-8 vẫn xanh. |
| R12-10 | #12 (một phần có từ trước) | P1 | Claude (giả lập có phép kiểm ngữ nghĩa: mỗi máy chỉ đụng thẻ của mình, thẻ của nó trên server phải khớp một mô hình chạy cùng chuỗi thao tác một mình) | (a) Thẻ mình tạo bị cấp lại id ở cú PUT đang bay (409), nhưng bản đồ đổi id không tới lịch sử khi màn hình hiện một bản chờ mới hơn: `rebaseChain` chỉ trả plan của bản cuối. (b) Thẻ tạo rồi xoá trước khi kịp lưu vẫn nằm trong lịch sử dưới id cũ; server cấp id đó cho thẻ người kia (hoặc phép ghép của chính mình cấp nó cho thẻ khác): Undo dời, đổi tên hoặc xoá nhầm thẻ người kia. (c) Phần dựng lại (R12-5) coi "server có id X" là chính thẻ đó cả khi X chưa từng lên server. Tỉ lệ sai ngữ nghĩa trên `3ded2b1`: 2 client 219/1.000, 3 client 219/500, 40 thao tác 144/300. | Undo/Redo không bao giờ đụng thẻ của người khác; test xác định cho (a) và (b). | **Claude sửa `2db03fb`, chờ Codex xác nhận:** `rebaseChain` trả plan gộp cả chuỗi; hàng đợi nhận `localIds`/`onLocalIdsTaken` (store nối vào lịch sử), mỗi lần nhận bản server mới thì dời các id chỉ còn trong lịch sử mà server hoặc phép ghép vừa cấp cho thứ khác, và nâng bộ đếm màn hình; hàng đợi nhớ mọi id từng có trong bản nền (`seen`), phần dựng lại chỉ gộp khi id đó từng lên server. +2 test (`historyHarness`), đỏ trên `3ded2b1`. |
| R12-11 | #12 (có từ trước, đã giảm mạnh) | P2 | Claude (cùng giả lập ngữ nghĩa) | Sau các bản sửa vẫn còn lệch giữa thẻ trên server và mô hình một người: 2 client 10/1.000, 3 client 16/500, 40 thao tác 19/300 (đo trên `2db03fb`). Loại lệch: Undo/Redo không làm gì, làm lại một trường cũ, hoặc dựng lại một thẻ lẽ ra đã bỏ. Giả lập cấu trúc (nhân đôi thẻ, dây treo, hội tụ) vẫn 0. Chưa lần ra nguyên nhân. Giả lập nằm ở scratchpad phiên Claude (`sim5/sim-own.mjs`), chưa đưa vào repo. | Chủ dự án chọn: lần tiếp tới 0 trên #12, hoặc chấp nhận phần còn lại cho #12 và mở việc riêng.  Chặn merge (Codex). Đối chứng hai editor: historyHarness trên [thẻ 1 tên A, thẻ 2 x=0]; holdNextReply(), commit B, đợi server ghi B; commit C, commit D, Undo về C; remoteSave dời riêng thẻ 2 tới x=99, deliver gói đó khi ACK của B còn bị giữ; release và đợi lưu. Hai payload là B,B. Server cuối B/99, đúng phải C/99. Trong adoptHeldAfterSave, khi xét Undo D→C cần nhận biết B đã được chính PUT đang bay ghi. Thêm test kiểm PUT cuối, bản đã lưu và Redo ra D; thêm đối chứng người kia thực sự đổi title. **Claude sửa `4bd4932`, chờ Codex xác nhận:** mỗi guard chụp các bản mình đã gửi TRƯỚC lúc bấm (`guard.sent`), giá trị trong đó tính là của mình (ca Codex: PUT B đã ghi, phản hồi trễ). Giả lập ngữ nghĩa tìm thêm và đã sửa trong cùng commit: guard đang chờ không dời id khi thẻ mình bị cấp lại id (khôi phục nhầm thẻ người kia); Undo/Redo dựng lại id chưa từng lên server mà dưới bộ đếm của bản nền (server có thể đã cấp nó cho người khác rồi người đó xoá) giờ nhận id mới lúc lưu; sau PUT hỏng bị bản chờ mới hơn thay chỗ, `takenScan` không còn bỏ qua id của cú hỏng. Test đúng tiêu chí Codex (PUT cuối và server C, x=99; Redo ra D), đỏ trên `2e8a8ae` (PUT: B,B). Ba sửa thêm chỉ có giả lập kiểm, chưa có test xác định. |
| R12-12 | #12 (có từ trước) | P2 | Claude (giả lập ngữ nghĩa trên `4bd4932`) | Còn lệch hiếm giữa thẻ trên server và mô hình một người: không lỗi mạng 1/3.000 (2 client), 0/1.000 (3 client), 0/300 (5 client), 0/500 (40 thao tác); lỗi mạng 20% + mất ACK: 2 client 4/1.000, 3 client 10/1.000. Gần như toàn bộ là Undo không dựng lại được một thẻ (loại "thiếu"). Giả lập cấu trúc vẫn 0. Chưa lần nguyên nhân. | Chủ dự án chọn: lần tiếp tới 0 trên #12, hoặc chấp nhận cho #12 và mở việc riêng. Chặn merge (Codex). Test xác định với historyHarness: bắt đầu chỉ có thẻ 2 Peer; tạo thẻ 3 Mine rồi đợi lưu; holdNextReply(), Undo để server xoá 3, đợi server ghi; Redo rồi Undo trước khi thả phản hồi. Peer chỉ dời thẻ 2 tới x=99, deliver gói đó, release và đợi hàng đợi rỗng. Bấm Redo. Guard của Undo thứ hai ghi nhầm fx.skip.nodes={3}; màn hình và PUT cuối chỉ có thẻ 2. Phải có thẻ 3 đúng một bản và thẻ 2 ở x=99. Phân biệt sự vắng mặt do Undo trước của mình với việc peer xoá; giữ đối chứng R12-2 khi peer thực sự xoá. **Claude sửa `a218a6f`, chờ Codex xác nhận:** server vắng một thẻ chỉ tính là "người kia đã xoá" khi không trạng thái nào của mình trước bước đó (các bước trước, các bản đã gửi trước khi bấm) cũng vắng nó; R12-2 vẫn giữ. Thêm: mỗi guard chụp `seen` lúc bấm (id chỉ thấy sau đó là của người khác, guardAdds không còn bỏ bản mình dựng lại vì trùng id với thẻ người kia). Test đúng tiêu chí Codex (Redo dựng lại thẻ 3 đúng một lần, x=99 giữ), đỏ trên `4bd4932`. Phần `seen` chỉ có giả lập kiểm. Còn lại: 3 client lỗi mạng 20% + mất ACK 6/1.000 (thiếu thẻ: Undo không dựng lại), chưa lần ra; mọi cấu hình khác 0.  **Codex kiểm lại R12-12 trên a218a6f.** Ca trễ ACK cũ đạt. Với realRebaseHarness và history thật: historyHarness(boardOf([], {nextNodeId:1})); holdNext + failNext; tạo Mine id 1, đợi PUT đi, xoá Mine khi PUT còn bay; peer ghi Peer id 1, nextNodeId=2; thả PUT (lỗi trước ghi), chờ queue xử lý 409 của bản xoá, rồi Undo và chờ lưu. Payload theo tên: [Mine], [], [Peer], [Peer]. Trước Undo, history.past.at(-1).before vẫn là Mine/1, trên server là Peer/1. Đúng phải giữ Peer/1 và dựng lại một Mine dưới ID riêng cả trên màn hình, PUT cuối và sau reload. Ở nhánh 409, takenScan chạy trước noteApplied; ID có trong unknown bị loại khỏi danh sách cần dời dù recentSaveIds sau đó phủ nhận lần ghi. Thêm test xác định cho ca này và đối chứng PUT thực sự đã ghi rồi mất ACK. Chưa đóng R12-12. **Vòng 8 (Claude, `5450314`, chờ Codex xác nhận):** ở nhánh 409 và `rebaseQueued`, `noteApplied` chạy TRƯỚC `takenScan`: cú lỗi chưa rõ kết quả thôi che id của nó khi đã biết nó không được ghi; cú được xác nhận đã ghi thì id của nó được đánh dấu đã công bố (`seen`). +2 test cho cả hai kết quả của PUT tạo thẻ (lỗi trước khi ghi: đỏ trên `a218a6f`; đã ghi mà mất phản hồi: xanh cả trước và sau). Giả lập ngữ nghĩa 3 client lỗi mạng 20% + mất ACK: 6/1.000 → 0/1.000 (seed 49 đạt).  **Review Codex tại 5450314:** hành vi đạt, còn sửa test đối chứng `createDeleteUndo({written:true})`. `holdNext()` giữ trước ghi; peer ghi trước, PUT tạo đầu gặp 409, recentSaveIds không chứa saveId đầu, Mine cuối mang ID 3. Dùng `holdNextReply()` + `loseAckNext()`, xác nhận server đã có Mine/1 và saveId đầu trước remoteSave. Cho peer thêm Peer/2 x=50 vào bản có Mine, thả phản hồi rồi Undo. Assert đúng Mine/1, Peer/2 x=50 trên màn hình, payload cuối và server. Codex đã chạy ca đúng độc lập và đạt. **Vòng 9 (Claude, `e137cd8`):** test "đã ghi nhưng mất phản hồi" dựng lại đúng ca mất ACK (`holdNextReply` + `loseAckNext`): kiểm server có Mine/1 và mã lưu của PUT tạo thẻ trước khi Peer thao tác; sau xoá rồi Undo, server, PUT cuối và màn hình đúng Mine/1, Peer/2 x=50. Test "lỗi trước khi ghi" cũng kiểm đúng id. |
| R12-8 | #12 | P1 | Codex, realRebaseHarness + history, local 4102bc3 | Thẻ 1 được đổi tên qua hai bước A→B→C đã lưu. Peer chỉ dời thẻ 2 đến x=42. Giữ PUT đầu, Undo hai bước trên thẻ 1 trước khi nhận 409, rồi thả PUT. Ba payload lần lượt B,B,C; server cuối C, cần A. guardChanges xét bước B→A trên server C, bỏ qua kết quả C→B của bước liền trước. | Áp các bước theo thứ tự và đúng phạm vi bản gửi/bản chờ. Test hai Undo cùng trường, dời thẻ peer giữ nguyên, PUT cuối và dữ liệu sau tải lại là A; Redo tuần tự phải về B rồi C. | Mở **Claude sửa `aa7d3cf`, chờ Codex xác nhận:** các guard được xét theo thứ tự, mỗi guard trên bản server cộng kết quả các guard trước (`applyStep`); phần dựng lại vẫn so với server thật. Test đúng tiêu chí (PUT cuối lưu A, thẻ 2 peer giữ x=99, Redo hai lần ra B rồi C), đỏ trên `4102bc3` (PUT: B,C,B,B,C). Cùng họ, Claude tìm thêm: guard của PUT Undo mất phản hồi nhưng đã ghi (R5-1) không được bỏ, lần ghép sau ghi nhầm bước là không áp được nên Redo không làm lại; `noteApplied` giờ bỏ guard của mọi cú nó xác nhận. +1 test, đỏ trước khi sửa. |
| R12-6 | #12 | P1 | Codex, vòng 3, realRebaseHarness + history thật | Peer sửa tên thẻ tạo cuối; giữ PUT Undo đầu, bấm Undo liên tiếp rồi thả PUT để gặp 409. 20 bước: server giữ thẻ peer; 21 bước: server trả nodes rỗng. saveNow cắt guards ở 20 trong khi history cho 50 bước. | Giữ điều kiện của mọi bước chưa được server xác nhận, kể cả bước đang retry và các bản xếp hàng. Test 20/21 và tới trần history, kiểm payload retry và board cuối. | Mở **Claude sửa `4102bc3`, chờ Codex xác nhận:** bỏ trần 20 của danh sách guard; mọi bước chưa được server xác nhận đều giữ điều kiện, danh sách tự rút khi PUT chứa chúng thành công. Test ngưỡng 20 và 21 bước (kiểm payload gửi lại và server); ca 21 đỏ trước khi sửa. |
| R12-7 | #12 | P1 | Codex, vòng 3, realRebaseHarness + history thật | Local đổi (title A,x0) thành (B,10); peer trả title về A giữ x10. Undo gặp 409, DB thành (A,0); Redo ghi (B,10), đè tên peer. guardChanges báo skip theo ID cho thêm/xoá, chưa ghi phần trường thực sự được hoàn tác. | Sau Redo phải là (A,10). Theo dõi phần có hiệu lực theo trường và scalar sau rebase; test title/x cùng thẻ, kiểm payload và bản lưu cuối. | Mở **Claude sửa `4102bc3`, chờ Codex xác nhận:** `guardChanges` ghi cả trường mà server không cho áp (peer đã đổi nó) vào `fx.fields`; lịch sử coi trường đó là không đổi ở chiều ngược lại. Test (B,10) → Undo gặp 409 → (A,0) → Redo → (A,10), đỏ trước khi sửa. |
| R12-1 | #12 | P1 | Codex, tái hiện bằng undo và rebaseBoard của PR | Peer sửa thẻ trên server trước khi tab tạo thẻ nhận socket. Tab bấm Undo, PUT nhận 409, rebase lọc thẻ theo id và retry xoá cả thẻ peer vừa sửa. | Giữ điều kiện Undo/Redo khi retry và khi rebase hàng đợi. Thêm test save queue với 409 có chỉnh sửa peer, xác nhận payload retry và kết quả reload giữ thẻ. | Mở lại (P1). Sau khi peer đổi tên thẻ 1 và thêm dây 1→2, Undo tạo thẻ 1 gặp 409: PUT retry giữ cả hai thẻ nhưng xoá dây. Xét điều kiện trước khi pruneOrphans hoặc khôi phục đầy đủ tham chiếu từ server. Test cả payload và board đã lưu. **Vòng 2 (Claude, `993d986`, chờ Codex xác nhận):** phần xét lại guard chuyển vào trong `rebaseBoardDetailed` (tham số `guards`), chạy TRƯỚC `pruneOrphans`, nên dây/`cardIds` của peer gắn vào thẻ được giữ không bị dọn. Test `R12-1 v2` (đổi tên + dây 1→2, kiểm payload gửi lại và server), đỏ trên `8bd4715`. Kiểm tay lần 2 đạt (mục 6). |
| R12-2 | #12 | P1 | Codex, tái hiện bằng history.js | Tạo thẻ, peer xoá, Undo không đổi board, Redo dựng lại thẻ do future giữ nguyên bước tạo ban đầu. | Future/past phải phản ánh phần thực sự đã áp dụng trong mỗi chiều. Test no-op và bước chỉ Undo được một phần. | Mở lại (P1). Peer đã xoá thẻ 1, tab chưa nhận socket bấm Undo, PUT gặp 409. Server vẫn chỉ có thẻ 2 nhưng future còn bước dựng thẻ 1. Redo lưu lại [1,2]. Cập nhật bước đối ứng theo phần thực sự áp được sau rebase, kể cả khi kết quả không đổi. **Vòng 2 (Claude, `993d986`, chờ Codex xác nhận):** rebase trả `notes` những phần của bước mà server không cho áp (peer đã xoá thẻ, peer đã đổi thứ Undo định bỏ…); hàng đợi ghi vào `fx.skip` của bước, lịch sử bỏ qua chúng ở chiều ngược lại. Test `R12-2 v2` qua hàng đợi thật (Undo 409 không đổi gì, Redo không dựng lại), đỏ trên `8bd4715`. Kiểm tay đạt (mục 6). |
| R12-3 | #12 | P1 | Codex, đọc route restore | Restore đọc counter 16; PUT khác nâng lên 17 trước lúc restore ghi; findByIdAndUpdate theo id ghi lại 16. | Giữ max ngay trong lệnh ghi và dùng các counter sau ghi cho HTTP/socket. Test chủ động xen PUT giữa lúc đọc và ghi; kiểm DB và cả hai payload. | Codex xác nhận tại 8bd4715: code dùng $max ở lệnh ghi và trả bộ đếm sau ghi; 21/21 test server board-fields đạt, gồm PUT xen giữa đọc/ghi. Đủ điều kiện đóng R12-3. |
| R12-4 | #12 | P2 | Codex, tái hiện bằng history.js | Không cần peer: xoá phần tử đầu của [1,2], Undo trả [2,1] do list.push. Nét vẽ có thể đổi thứ tự chồng lớp. | Khôi phục thứ tự tương đối của phần tử theo lịch sử, giữ thứ tự của peer. Test xoá rồi Undo trên hai nét chồng nhau. | Mở lại (P2). Undo xoá thẻ 1 từ [1,2] đúng thứ tự ở local nhưng khi peer sửa riêng thẻ 2, Undo gặp 409 và lưu [2,1]. Giữ thứ tự phục hồi trong rebase và test trên payload retry. **Vòng 2 (Claude, `993d986`, chờ Codex xác nhận):** rebase chèn thứ được thêm cạnh hàng xóm của nó trong bản local (`insertNear`, dùng chung với `applyStep`). Test `R12-4 v2` (payload gửi lại sau 409 là [1,2]), đỏ trên `8bd4715`. |
| R12-5 | #12 (có từ `b1add57`) | P2 | Claude (giả lập nhiều client có Undo/Redo, `sim5/sim-undo.mjs` ở scratchpad phiên) | Ba máy cùng xoá/sửa/Undo/Redo dồn dập: hiếm khi một thẻ có hai bản (cùng thẻ, hai id). Ca đã lần ra: một máy sửa thẻ mà máy khác vừa xoá, phép ghép giữ thẻ lại nhưng giờ nó là "thêm mới" so với nền mới nên bị cấp id khác; máy thứ ba Undo việc xoá đó dựng lại id cũ. Tỉ lệ 3 client: `b1add57` 16/1.000, `c586678` 4/1.000; 2 client (kể cả lỗi mạng 20%, mất ACK) 0/300. Không có Undo: 0. | Thẻ được giữ lại vì sửa-thắng-xoá phải giữ id cũ (hoặc chủ dự án chấp nhận hành vi). Giả lập 3 client có Undo 0/1.000. | Codex đề nghị chặn: bản sao khác ID là sai dữ liệu lưu, thuộc phạm vi Undo. Số liệu 4/1.000 do Claude báo; cần test xác định từ chuỗi sự kiện/seed lỗi, kiểm một thực thể và các tham chiếu sau reload. **Claude sửa `993d986`, chờ Codex xác nhận.** Nguyên nhân thật (giả thuyết sửa-thắng-xoá ở trên sai: rebase luôn tôn trọng cú xoá): (1) cú PUT cũ gặp 409 rồi gửi lại lấy luôn guard của các Undo bấm SAU nó, thành công thì xoá guard trong khi nội dung Undo còn ở bản chờ, nên bản chờ gửi đi không có guard và thẻ dựng lại bị cấp id mới (seed 255); (2) thẻ dựng lại đã được sửa tiếp thì guard giữ bản thứ hai khi server cũng đã dựng lại thẻ đó (seed 835). Sửa: lần gửi lại thừa hưởng danh sách guard của lần gửi đầu; bản đã sửa được gộp vào thẻ trên server (`mergeFields`). +2 test hồi quy từ hai chuỗi sự kiện (một thẻ, giữ id, dây trỏ đúng id; gộp phần mình sửa), mỗi test đỏ khi bỏ đúng phần sửa của nó và đỏ trên `8bd4715`. Giả lập 3 client có Undo 0/3.000 (seed 1001–4000), 3 client lỗi mạng 20% + mất ACK 0/1.000, 5 client 0/500. |
| M-2 | — (có sẵn) | P3 | Claude (kiểm tay) | Board trống ghi "Nhấp đúp vào khoảng trống để tạo ý tưởng", nhưng không có code tạo thẻ bằng nháy đúp (`components/board/BoardHints.jsx`). | Sửa gợi ý hoặc thêm tính năng. | Chờ chủ dự án chọn |
| M-3 | — (có sẵn) | P3 | Claude (kiểm tay) | Cửa sổ ~1024px: panel Snapshots rộng 360px trong `edit-dock` rộng 275px nên nút "Khôi phục" bị cắt. Focus ô nhập làm `.viewport` cuộn ngang. | CSS dock/panel không tràn ở 1024px. | Mở. Thêm (Claude, kiểm tay R5-3 2026-11-29 19:31): panel Snapshots đang mở che nút "Nhập vào bản đồ" của ngăn Nhập JSON (`elementFromPoint` ra `gd-panel snapshot-panel`), bấm chuột không tới nút. |
| P-1 | #6/#7 | P3 | Codex (review vòng 3) | Task 5.1 chưa chuyển `uploadPdfFile` (`lib/useNodeMedia.js`) vào `api.js`. | Chuyển, hoặc chủ dự án chấp nhận hoãn. | Mở |
| P-2 | #7 | P3 | Codex (review vòng 3) | Task 2.8 chưa đo React Profiler. | Đo trên board ≥100 thẻ (kéo 1 thẻ không render lại mọi thẻ), hoặc chủ dự án chấp nhận hoãn. | Mở |
| L-1 | #10 | P3 | Claude | Cảnh báo `exhaustive-deps` tăng từ 36 lên 41 (deps không đổi). | Xem riêng từng cảnh báo. | Mở, không chặn merge |
| R4-5 | #7 | P3 | Claude (review vòng 4, subagent; **chưa tái hiện**, mới đọc code) | (a) `useLiveSync.js:253–255` dọn overlay theo gói mà `deferRemote` mới chỉ giữ lại: thẻ người kia đang kéo có thể giật về chỗ cũ tới khi PUT xong. (b) `BoardCanvas.jsx:138` đặt `key` theo id: thẻ đang sửa bị đổi id thì remount, mất chữ đang gõ. (c) Hết lượt thử lại mà không có `board:update` hay thao tác mới thì bản nháp gác không tự gửi lại (theo thiết kế R3-5, chỉ có banner). (d) Đã tách sang R5-3 sau khi tái hiện mất thẻ của người khác. | Tái hiện từng ca rồi quyết. | (a–c) còn mở, không chặn merge; (d) đã tách thành R5-3, không chặn merge #7 (chủ dự án 2026-11-29 13:03) |
| R5-3 | #7 | P1 | Codex (vòng 5, tái hiện R4-5d) | Local và peer cùng tạo thẻ 1. Sau rebase có 1:Peer và 2:Mine. Undo thao tác tạo Mine lấy snapshot lịch sử rỗng; useBoardStore.js:217 gửi **nodes=[] với mốc mới nhất**, xóa cả Peer. | Undo chỉ rút thay đổi local và bảo toàn thẻ peer sau reload; kiểm cả redo và trường hợp ID đã đổi. | Đã sửa, **PR riêng chưa merge** (Claude, nhánh `fix/r5-3-undo-keeps-peer-changes`, `2a26742`): mỗi bước lịch sử là cặp `{ before, after }` của chính mình; `after` được chốt bằng bản local đúng lúc có thứ khác chen vào (`board:update`, kết quả ghép sau 409, bước kế tiếp, lúc bấm hoàn tác). Undo áp `after → before`, Redo áp `before → after` lên bản hiện tại (`applyStep` trong `rebase.js`) theo luật đã chốt; lịch sử đổi id theo khi thẻ bị cấp lại id (`remapHistory`). +19 test `history.test.js` (viết lại theo dạng cặp, 12 ca R5-3/R5-7b). Kiểm tay hai editor đạt (mục 6). Chờ Codex xác nhận. |
| R5-5 | #9, #10 (khi nhận #7) | P2 | Claude (tự rà 2026-11-29 13:34) | `d344c0c` sửa `server/board-fields.js`, nhưng #9 đã dời file này sang `shared/board-fields.js`. `git merge-tree` #7 + #9 và #7 + #10 đều xung đột ở file đó (trước `d344c0c`, #9 gộp `main` sạch). Giải sai là mất `recentSaveIds` khỏi GET/409 và R5-1 quay lại. | Mang `recentSaveIdsOf`, `saveIdOf`, `MAX_RECENT_SAVE_IDS` và khoá `recentSaveIds` của `boardPayload` sang `shared/board-fields.js`; chạy 3 test server R5-1 + `verify` trên bản gộp. | Đã xác nhận trên #9 `c6a76ab`; kiểm lại khi #10 nhận nền mới |
| R5-7 | #7 (giới hạn đã biết của R4-1/R5-1) | P3 | Claude (tự rà 2026-11-29 13:34; mới suy từ code, chưa viết test) | (a) Server chỉ nhớ 20 mã lưu gần nhất: client mất phản hồi rồi mất kết nối đủ lâu để hơn 20 lần lưu khác trôi qua sẽ không còn thấy mã của mình và lại nhân đôi thẻ. (b) Luật R4-1 "id dưới bộ đếm của server là đã dùng" dựa vào bộ đếm không lùi, nhưng Undo, restore snapshot và Nhập JSON ghi lại bộ đếm cũ (nhỏ hơn); sau đó id của thẻ đã xoá có thể được cấp lại. | (a) chấp nhận hoặc tăng số mã; (b) xử lý cùng R5-3: Undo/restore không được hạ bộ đếm. | (b) đã sửa cùng R5-3 (`2a26742`, chưa merge): Undo giữ bộ đếm hiện tại; restore giữ bộ đếm của board khi snapshot thấp hơn (server); Nhập JSON giữ bộ đếm của board (`keepCounters`). +1 test server, +1 test client; kiểm tay đạt (mục 6). (a) còn mở, không chặn merge. |
| M-4 | — (có sẵn từ `main`) | P3 | Claude (kiểm tay R5-2) | `IdeaCard.jsx`: ô sửa khởi tạo bằng state cục bộ của lần sửa trước, rồi mới nạp giá trị thẻ trong `useEffect([editing])`. Khung hình đầu hiện tên cũ; công cụ tự động gõ và Enter nhanh hơn một khung hình nên đã lưu "tên trước restore + chữ gõ" (`Ý tưởng mớiSau restore v2`). Chờ ~300 ms thì ô hiện đúng tên. Người dùng thật khó gặp. | Khởi tạo form trước lần vẽ đầu (ví dụ `key` theo phiên sửa hoặc `useLayoutEffect`); test. | Mở, không chặn merge |
| L-2 | #10 | P3 | Claude (review vòng 4) | Bảy hook mới (`useBoardRefs`, `useBoardUiState`, `useWorkspaceInspectors`, `useBoardDerived`, `useBoardImportExport`, `useBoardItemHandlers`, `useEdgeLayerHandlers`) khai `depsRef` + `bind` không ai gọi; `useBoardImportExport` nhận `theme` không dùng. `IdeaMap.jsx` còn import thừa từ task 2.8 (`TreePanel`, `MiniMap`, `ColorMenu`, `FrameBox`, `IdeaCard`, `ToolRail`, `ToolOptions`, `InkLayer`). | Xoá code chết. | Mở, không chặn merge |
| P-3 | #9 | P3 | Claude (review vòng 4, subagent) | README: mục Shared ghi cả ba file "client and server both import them" nhưng client không import `shared/board-fields.js`; hướng dẫn smoke ghi `scenarios/<name>.jsx` nhưng `source-checks` không có file đó (khai trong `client/smoke-run.mjs:25`). | Sửa hai câu trong README. | Mở, không chặn merge |
| D-1 | #9 (tài liệu) | P3 | Claude (đối chiếu #9, 2026-11-29 15:03) | Tracker này là "nguồn duy nhất" và ghi rằng nó thay `docs/review-pr-4-9.md` cùng master plan, nhưng chính nó chưa từng được commit (chỉ nằm chưa track trong thư mục chính, cùng bản sửa `AGENTS.md`). Merge #9 lại đưa hai file cũ đó vào `main`. | Một commit tài liệu riêng: thêm tracker và luật trong `AGENTS.md`, xoá hai file cũ; chủ dự án chọn lúc làm. | Đã sửa `d6201a6` (Claude), PR #11 merge `71d96d5` (chủ dự án bấm); CI pass (run 46261022023); Codex review bốn file. |

### 4.2 Đã đóng

| Mã | PR | Vấn đề | Sửa (commit) | Kiểm chứng |
|---|---|---|---|---|
| R4-4 | #10 | Sai tham số callback cập nhật board khi nhận #7 | `b3115c1`, `1b1863d` | Codex xác nhận chữ ký và lời gọi 4 tham số khớp nhau, client không còn editingIdRef. Verify độc lập đạt, gồm concurrent-nudge. Claude kiểm tay hai phiên (mục 6). |
| R6-1 | #7 | Mất ACK sau ghi rồi peer restore; editor tự gửi lại thẻ đã bị loại khỏi snapshot | `43f8ffa` (Claude): trả metadata xác nhận PUT hiện hành trong event và phản hồi restore; giữ metadata ngoài nội dung snapshot | Codex chạy router, queue và MongoDB local thật. Đã ghi: tổng 1 PUT, reload 0 thẻ. Chưa ghi: tổng 2 lần thử, reload đúng 1 thẻ. Test trong repo kiểm thêm sửa tiếp sau restore. |
| R3-1 | #7 | `save-queue.js`: bản chờ dùng nền trước PUT đang bay. Socket của người khác về trước phản hồi HTTP thì thẻ local bị coi là tạo trùng id; PUT cuối có **3 thẻ thay vì 2**. | `e5512cb` · P1 | Đã sửa `e5512cb` (Claude): giữ gói socket về lúc PUT đang bay, xử sau khi PUT có kết quả. Codex chạy lại test trên d5f3688: đạt cho ca đã mô tả. |
| R3-2 | #7 (có sẵn từ `main`) | `rebase.js`: sau 409, item thay đổi bị thay nguyên object. Server đổi x và status, local chỉ đổi tên → x và status lùi về bản cũ. | `846b225` · P1 | Đã sửa `846b225` (Claude): ghép theo trường cấp một; cùng sửa một trường thì người lưu sau thắng. Codex chạy lại test trên d5f3688: đạt cho ca đã mô tả. |
| R3-3 | #7/#10 (có sẵn) | Form sửa thẻ gửi lại cả 4 trường; chỉ đổi tên vẫn ghi đè `statusId`/`tagId` người khác vừa đổi, kể cả không có 409. | `09f7754` · P1 | Đã sửa `09f7754` (Claude): form chỉ gửi trường đã đổi; bỏ ghim thẻ đang sửa. Kiểm tay đạt cả ba ca. Codex chạy lại test trên d5f3688: đạt cho ca đã mô tả. |
| R3-4 | #7 | `rebase.js`: Game Flow chép nguyên; thẻ local đổi id 1→2 thì Player Loop vẫn trỏ `cardIds=["1"]` (thẻ người khác). | `468d328` · P2 | Đã sửa `468d328` (Claude): dời mọi `cardIds` của mình; so phần cấp bảng theo nội dung; cắt tham chiếu mồ côi. Hai người cùng sửa Game Flow thì người lưu sau thắng cả khối. Chưa kiểm tay. Codex chạy lại test trên d5f3688: đạt cho ca đã mô tả. |
| R3-5 | #7 (có sẵn) | `save-queue.js`: ghép thất bại hoặc hết lượt retry thì gọi `save(next, undefined)`, ghi cả board không điều kiện phiên bản. | `3ccd610` · P1 | Đã sửa `3ccd610` (Claude): bỏ đường ghi không mốc; gác bản nháp, đắp lại ở `board:update` kế tiếp; báo bằng banner lỗi lưu có sẵn. Chưa kiểm tay. Codex chạy lại test trên d5f3688: đạt cho ca đã mô tả. |
| M-1 | #7 (có sẵn từ `main`) | Đang mở ô sửa thẻ mà người khác nhích thẻ đó → lưu tên ghi toạ độ cũ đè lên. | `09f7754` · P1 | Đã sửa cùng R3-3 ở `09f7754`; kiểm tay đạt. Bản ghim 4 trường cũ (chưa commit, trên #10) không đủ, sẽ bỏ. |
| R4-1 | #7 (có sẵn, tái hiện cả ở `601545e`) | `save-queue.js` `requeueOnto` (dòng 109–121, gọi ở 286/307): sau 409 có trùng id, bản đang bay và bản chờ được ghép lên server **độc lập**, nên đánh số lại khác nhau. Mình tạo A (id 1, PUT#1 đang bay) rồi tạo B (id 2, chờ); người kia đã lưu X (id 1). Kết quả `PUT#2: 1:X 2:A`, `PUT#3: 1:X 3:A 2:B`: id 2 đã công bố là A rồi lại trao cho B; người kia đổi tên thẻ 2 thì rơi vào B. Biến thể: tạo A rồi xoá lúc PUT đang bay → màn hình `nextNodeId 2` trong khi id 2 đang bay. | `d5f3688` · P1 | Đã sửa `d5f3688` (Claude): bản chờ được ghép lần lượt, thừa hưởng bản đồ đổi id của cú đang bay (kể cả id nó giữ nguyên) và của bản trước; bộ đếm không lùi dưới id thừa hưởng; id dưới bộ đếm server (kể cả id đã xoá) không được tái dùng. +6 test đỏ→xanh. Kiểm tay đạt (mục 6). |
| R4-2 | #7 (có sẵn) | `save-queue.js` nhánh `failed` (dòng 260–266): PUT lỗi không phải 409 (500, mất mạng) không gác bản nháp. `board:update` đến **sau** đó thay luôn màn hình: thẻ chưa lưu biến mất, không được gửi lại (`màn hình: 1:s1`, kỳ vọng `1:s1 2:MINE`). Cùng gói đến **trong lúc** PUT bay thì giữ được (`adoptHeldAfterFailure`). | `d5f3688` · P1 | Đã sửa `d5f3688` (Claude): PUT lỗi không phải 409 thì gác bản nháp như R3-5, đắp lại và lưu ở `board:update` kế tiếp. +2 test đỏ→xanh. Kiểm tay đạt (mục 6). |
| R4-3 | #7 | `rebase.js` `rewriteRefs` (dòng 199–235) không dời `treeLayoutLock.groupMembers` (`{ [groupId]: [nodeIds] }`, ghi ở `locked-tree.js:152–154`). Thẻ mình đổi id 2→3 thì khung khoá vẫn giữ `[2]` (thẻ người kia). Khoá (group id) cũng chưa dời. | `d5f3688` · P2 | Đã sửa `d5f3688` (Claude): `rewriteRefs` dời `treeLayoutLock` (`groupMembers` cả khoá lẫn giá trị, `siblingOrder`, `branchDirections`). +2 test đỏ→xanh. Kiểm tay đạt (mục 6). |
| R5-1 | #7 | PUT thêm thẻ 1 đã ghi nhưng mất phản hồi. Nhánh failed (save-queue.js:283) gác bản nháp như thể server chưa ghi. Khi nhận board có thẻ 1 và thẻ 2 của peer, PUT tự thử lại chứa 1:mine, 2:peer, **3:mine**. | `d344c0c` · P1 | Đã sửa `d344c0c` (Claude), trên nhánh #7 sau khi gộp `main` (`fe30101`); CI xanh (run 46233547788). Codex xác nhận ca gốc trên d45a45f (mục 5). Server: PUT nhận `saveId`, ghi mã cùng lệnh với nội dung (`$push`, giữ 20 mã), trả `recentSaveIds` trong GET, 409 và broadcast; PUT trùng mã trả 200 không ghi. Client: mỗi PUT một mã; lỗi chưa rõ kết quả (mạng, 5xx) nhớ mã, board kế tiếp có mã thì coi như đã lưu; 429 tự gửi lại; 400/403/404/413 giữ bản nháp, báo lỗi, không tự gửi lại. +3 test server, +11 test client (đỏ trước khi sửa). Kiểm tay đạt (mục 6). Hướng do chủ dự án chốt 13:03. |
| R5-2 | #7 | Restore thành công khi PUT cũ còn bay. discardQueued (save-queue.js:354) không vô hiệu callback đang bay. Khi PUT cũ trả 409 mang snapshot, queue tự gửi lại nội dung trước restore: snapshot [8] thành [8,9:mine]. | `bd07854` · P1 | Đã sửa `bd07854` (Claude); CI #7 xanh (run 46230914023). Codex xác nhận ca gốc trên d45a45f (mục 5): `discardQueued` mở thế hệ mới cho hàng đợi; phản hồi của PUT thế hệ cũ (thành công, 409, lỗi mạng) bị bỏ qua hẳn; cờ đang lưu được thả để chỉnh sửa sau restore gửi ngay với mốc mới. +6 test (`save-queue.test.js`, 3 kết cục × có/không sửa sau restore), 6 đỏ trên `d5f3688` → xanh. Kiểm tay đạt (mục 6). |
| R5-4 | #7 (từ `601545e`, `main` không có) | `board:update` ghép bản chờ lên bản người kia (`rebaseQueued`) có thể cấp lại id cho thẻ mình vừa tạo, nhưng `useBoardStore.applyRemoteBoard` không gọi `onIdsRemapped` như nhánh 409. Ô sửa thẻ (và vùng chọn) ở lại id cũ, giờ là thẻ người kia: thấy ô sửa nhảy sang thẻ 8 mới của owner. | `d344c0c` · P2 | Đã sửa `d344c0c` (Claude), cùng commit với R5-1; Codex xác nhận ca gốc trên d45a45f (mục 5): `rebaseQueued(server, onPlan)`, store gọi `onIdsRemapped`. +1 test đỏ→xanh; kiểm tay đạt (mục 6). |
| R5-6 | #7 (`d344c0c`) | `recentSaveIds` không phải nội dung nhưng lọt vào hai chỗ: (a) snapshot mới (`snapshotPayload` dùng `boardPayload`), (b) file "Xuất JSON"/"Tải JSON" (client xuất nguyên object board, vốn đã kèm `updatedAt`). Không gây sai dữ liệu: restore và import đều bỏ qua field này, PUT không gửi nó. | `d45a45f` · P3 | Đã sửa `d45a45f` (Claude); CI xanh (run 46234440399); Codex xác nhận ca gốc trên d45a45f (mục 5). `snapshotPayload` bỏ `recentSaveIds`; hai nút xuất dùng chung `lib/board-export.js` (`boardExport`), bỏ `recentSaveIds`. +1 test server, +2 test client, đỏ trước khi sửa. Kiểm tay: "Xuất JSON" không còn trường này (mục 6). |
| R1-1 | #7 | Cú lưu xếp hàng sau 409 gửi bản dựng trước lúc ghép với mốc mới, xoá thẻ vừa ghép | `6f92f20` | Test đỏ trên code cũ; test với `rebaseBoard` thật |
| R1-2 | #7 | Retry huỷ timer debounce, mất cú nhích | `6f92f20` | Test đồng hồ giả |
| R1-3 | #9 | Vite `fs.allow: [".."]` phục vụ cả repo (lộ `server/uploads/pdf`) | `792893f`: `[".", "../shared"]` | Dò `/@fs/`: 200→403. Kiểm tay 2026-11-28: `server/package.json` 403, `client/` và `shared/` 200 |
| R1-4 | #5 | `nextStatusId` của board game-design cũ trùng "Archived" | `d347bec` | Test bộ đếm; đọc → thêm status |
| R1-5 | #8/#9 | Nút thêm Game Flow vượt trần 20/30 | `9c8220a` (trên #9, vì cần `shared/`) | Smoke `game-design-panels` |
| R1-6 | #9 | Cổng env mẫu 3001 ≠ proxy 3345 | `6c24c6a` | Grep; đăng nhập qua proxy đã kiểm ở vòng 2 |
| R2-1 | #5 | Kiểm mốc rồi ghi ở hai lệnh riêng | `f45cec9`: `findOneAndUpdate` có điều kiện `updatedAt`; mốc luôn tăng | Test model giả; **15/15 cặp PUT đồng thời trên MongoDB thật cho đúng một 200 + một 409** (Codex, review vòng 3) |
| R2-2 | #7 | Ánh xạ id không xuyên qua các bản chờ | `601545e` | Test với `rebaseBoard` thật |
| R2-3 | #7 | Rút bản chờ khỏi hàng đợi huỷ timer của thao tác mới | `601545e` | Test cả nhánh thành công và nhánh 409 |
| R2-4 | #5 | Restore snapshot cũ giữ bộ đếm 9 | `f45cec9` | Test route restore; kiểm tay 2026-11-28: restore rồi thêm status → id 10 |
| R2-5 | #7 | `board:update` về giữa lúc debounce: bản cũ gửi với mốc mới, xoá thay đổi người khác (ca A lùi x=0 trong end-to-end vòng 2) | `601545e` (`rebaseQueued`) | Smoke `concurrent-nudge` đỏ trên code cũ; kiểm tay 2 tài khoản 2026-11-28 đạt |

Giới hạn đã biết, không coi là lỗi:
- Hai người dời **cùng một** thẻ: người lưu sau thắng. Đây là luật cũ của `rebaseBoard`.
- Thao tác đang kéo chuột dở không nằm trong hàng đợi lưu.

## 5. Kiểm thử tự động

#9 `c6a76ab`: lint, 859 test client, build, 6 smoke và 223 test server đạt, gồm cả 3 test server R5-1. CI run `46240447463` đạt.

Codex chạy `npm run verify` trên cây gộp #8 `2d7c509` với `main` `c143cdb` (tree `5c95ad8`): exit 0, build đạt, 857 test client, 6 smoke, 222 test server.

Codex chạy độc lập trên head #7 `43f8ffa` ngày 2026-11-29 14:01: `npm run verify` exit 0, 857 test client, build đạt, 6 smoke, 222 test server.

Codex chạy lại `npm run verify` trên head #7 `d45a45f`: exit 0, 854 test client, build đạt, 6 smoke và 220 test server.

Vòng 6 · `d45a45f`: Codex chạy 19 test client chọn theo R5-1/2/4 và metadata, tất cả đạt. Thử R6-1 bằng router Express, queue/rebase thật và MongoDB local riêng: middleware cấp vai owner/editor, bắt payload tại broadcast và điều khiển mất ACK. Ngay sau restore: GET có 0 thẻ, 1 mã lưu; event thiếu trường mã lưu. Sau retry: tổng 2 PUT, GET có lại thẻ `mine`. Phép thử ở tầng tích hợp, chưa chạy lại UI bằng hai trình duyệt.

Codex chạy lại trên bản gộp thử `0ccfd87` ngày 2026-11-29 03:40: `npm run verify` exit 0, 834 test client, 6 smoke, 216 test server. R5-1…R5-3 được thử riêng trên head #7.

| Thời điểm | Cây | Kết quả |
|---|---|---|
| Commit gốc `cc60553` | `main` | client 726, server 155, build pass, smoke mặc định **fail** (B3) |
| Vòng 2 | `refactor/7.2-docs` | lint 0/36, client 807, build, 6 smoke, server 217 |
| 2026-11-28 | #10 `0cd1d94` | lint 0 lỗi / 41 cảnh báo, client 810, build, 6 smoke, server 217 |
| 2026-11-28 19:41 | #10 `0cd1d94` + bản sửa M-1 (chưa commit) | Codex chạy lại `npm run verify`: 811 test client, build đạt, 6 smoke đạt, 217 test server; lint 0 lỗi / 41 cảnh báo. |
| 2026-11-28 | Gộp thử #4+#6+#5 (trước khi merge) | Claude ghi nhận client 753, server 216, build đạt. Runner tại merge commit `d19eb75` khai báo **5** smoke. Kịch bản thứ sáu `concurrent-nudge` nằm trên #7. |
| 2026-11-28 | CI `main` sau merge `96b2018`, `c780045`, `d19eb75` | ✅ cả ba xanh |
| 2026-11-28 19:40 | Codex · cây #10 có patch M-1 · thử riêng R3-1 bằng queue và rebase thật | Cho socket mang board có thẻ 1 và 2 đến trước phản hồi PUT đầu. PUT cuối chứa `1@x=0, 2@x=20, 3@x=10`. Kỳ vọng `1@x=10, 2@x=20`. Tái hiện ở cấp module; R3-1 vẫn mở. |
| 2026-11-28 19:59 | Claude · #7 `601545e` + R3-1 | +3 test `save-queue.test.js` (socket trước/sau HTTP × `saveNow`/debounce, 409, lỗi mạng), đỏ đúng `1@0, 2@20, 3@10` trên code cũ. `verify` exit 0: client 781, server 155. |
| 2026-11-28 20:38 | Claude · #7 `e5512cb` + R3-5 | Sửa 3 test cũ khẳng định hành vi ghi đè, +2 test với `rebaseBoard` thật; 5 đỏ → 22/22. `verify` exit 0: client 783. |
| 2026-11-28 20:49 | Claude · #7 `3ccd610` + R3-2 | +4 test `rebase.test.js`; 4 đỏ → 27/27. `verify` exit 0: client 787. |
| 2026-11-28 22:05 | Claude · #7 `846b225` + R3-3/M-1 | +7 test `card-edit.test.js`, thay 3 test ghim thẻ trong `useLiveSync.test.js` bằng 1; 3 test chính đỏ trên `846b225` và trên bản M-1. `verify` exit 0: client 793. |
| 2026-11-29 02:16 | Claude · #7 `09f7754` + R3-4 | +4 test `rebase.test.js`; 4 đỏ → 31/31. `verify` exit 0: client 797, server 155. |
| 2026-11-29 02:46 | Claude · gộp thử #7 + `main` (`08897e6`) | `verify` exit 0: client 824, build, 6 smoke, server 216. |
| 2026-11-29 03:05 | Claude · #10 `0cd1d94` + bản M-1 cũ (chưa commit) | `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 811, build, 6 smoke, server 217. |
| 2026-11-29 03:05 | Claude (subagent) · #8 `2d7c509` · #9 `15af96e` | #8: client 732, build, smoke đạt; 73/73 khai báo của `lib/game-design.js` cũ có mặt nguyên văn trong `lib/game-design/`, 65 export khớp. #9: client 807, build, 6 smoke, server 217; lint 0/36; `/@fs/` tới `shared/` 200, tới `server/` 403. |
| 2026-11-29 03:10 | Claude (subagent) · #7 `468d328` · giả lập 2–5 client trên `save-queue.js` + `rebase.js` thật, server giả có PUT theo mốc | Bộ test sẵn có 92/92. Module trước vòng 3 (`601545e`): 215/400 lượt sai. Module mới, id không trùng: 0/~5.000. Id trùng, không thao tác lúc PUT bay: 0/4.900. Id trùng, thao tác bình thường: 76/6.000 (R4-1). 10% PUT lỗi không phải 409: 82/400 (R4-2). |
| 2026-11-29 03:11 | Claude · #7 `468d328` · chạy lại test tái hiện của subagent | 4 đỏ (R4-1 hai ca, R4-2, R4-3), 1 ca đối chứng xanh. File nằm ở scratchpad của phiên (`pr7/repro.test.mjs`, `pr7/sim.mjs`), **chưa đưa vào repo**. |
| 2026-11-29 03:29 | Claude · #7 `468d328` + bản sửa R4-1…R4-3 (chưa commit, worktree `r3-1`) | +10 test (`save-queue.test.js` 4, `rebase.test.js` 6), 10 đỏ trên `468d328` → xanh; 5 ca tái hiện của subagent xanh. Giả lập nhiều client (đã sửa để truyền bản đồ thừa hưởng; mạng lành lại trước lượt dọn cuối), seed 1–3000/1–1500 và 3001–5000: 0 lượt sai ở mọi cấu hình (2/3/5 client, id trùng và không trùng, lỗi mạng 10–20%). Cùng giả lập trên `468d328`: lỗi mạng 10% 327/1.500 (2 client), 577/1.500 (3 client); 5 client 185/1.500. `verify` exit 0: client 807, build, 6 smoke, server 155. |

| 2026-11-29 12:49 | Claude · #7 `d5f3688` + bản sửa R5-2 (chưa commit, worktree `r3-1`) | +6 test R5-2, 6 đỏ trên `d5f3688` → xanh; ca tái hiện R5-2 ở scratchpad xanh (R5-1, R5-3 vẫn đỏ, chưa sửa). Giả lập nhiều client 6 cấu hình × 1.500 lượt: 0 sai. `verify` exit 0: client 813, build, 6 smoke, server 155. |
| 2026-11-29 13:17 | Claude · nhánh cục bộ `r5-1/save-ids` (`bd07854` + `main`, chưa commit) + bản sửa R5-1, R5-4 | Server +3 test (`board-fields.test.js`, sửa 3 hợp đồng tập key để thêm `recentSaveIds`); client +11 test R5-1 (`save-queue.test.js` 10, `api.test.js` 1) + 1 test R5-4, đều đỏ trước khi sửa. Giả lập thêm chế độ "đã ghi nhưng mất phản hồi": trên `bd07854` 277/1.500, 348/1.500, 870/1.500 lượt sai (nhân đôi thẻ 234–1.259); trên bản sửa 0 ở 9 cấu hình × 2.000 seed mới (gồm lỗi mạng 10–30%, 2–5 client). Một lượt sai giữa chừng chỉ ra lỗi trong chính bản sửa (coi nhầm cú hiện tại là đã lưu khi chỉ cú trước vào), đã sửa và có test riêng. `verify` exit 0: client 852, build, 6 smoke, server 219. |
| 2026-11-29 13:27 | Claude · #7 `d344c0c` (= `bd07854` + gộp `main` `fe30101` + R5-1/R5-4) | `verify` exit 0: client 852, build, 6 smoke, server 219. Cây sau gộp trùng bản gộp thử `8f6e95f` (0 dòng khác); bản sửa áp lên trùng bản đã kiểm tay (0 dòng khác). CI `verify` #7 pass (run 46233547788). |
| 2026-11-29 13:38 | Claude · #7 `d344c0c` + bản sửa R5-6 (chưa commit, worktree `r3-1`) | +1 test server (tạo snapshot không chụp `recentSaveIds`), +2 test client (`board-export.test.js`); 3 đỏ trước khi sửa → xanh. `verify` exit 0: client 854, build, 6 smoke, server 220. |
| 2026-11-29 13:50 | Claude · #7 `d45a45f` + bản sửa R6-1 (chưa commit, worktree `r3-1`) | +2 test server R6-1 (restore và PUT phát mã đọc lại sau khi ghi; restore không ghi đè danh sách mã), đỏ trên `d45a45f`; +3 test client, ca chính đỏ khi gói restore thiếu `recentSaveIds` (2 PUT `S,MINE`). `verify` exit 0: client 857, build, 6 smoke, server 222. |
| 2026-11-29 14:27 | CI `main` sau merge #7 `c143cdb` | ✅ xanh (run 46237993709). Cây `main` trùng cây `43f8ffa` (đã `verify` ở mục trên: client 857, 6 smoke, server 222). |
| 2026-11-29 14:55 | CI `main` sau merge #8 `89ae2e7` | ✅ xanh (run 46239957760). Cây `main` `5c95ad8` trùng cây gộp đã `verify` (Codex, mục trên). |
| 2026-11-29 15:20 | CI `main` sau merge #9 `c2df206` | ✅ xanh (run 46241912571). Cây `main` trùng cây `c6a76ab` (Codex `verify`: client 859, 6 smoke, server 223). |
| 2026-11-29 18:54 | Claude · #10 `1b1863d` (= `0cd1d94` + gộp `main` `c2df206` + bỏ `editingIdRef`) | `verify` exit 0: lint 0 lỗi / 41 cảnh báo (L-1 không đổi), client 862, build, 6 smoke, server 223. CI #10 trên base `main` pass (run 46259331971). |
| 2026-11-29 19:07 | CI `main` sau merge #10 `7101cd5` | ✅ xanh (run 46260491257). Cây `main` trùng cây `1b1863d` (đã `verify`: client 862, 6 smoke, server 223). `IdeaMap.jsx` trên `main`: 395 dòng. |
| 2026-11-29 19:31 | Claude · nhánh `fix/r5-3-undo-keeps-peer-changes` `2a26742` (từ `main` `71d96d5`) | `history.test.js` viết lại: 19 test (7 ý cũ giữ nguyên theo dạng cặp + 12 ca R5-3/R5-7b), đỏ trên `main` (thiếu `seal`/`remapHistory`; ca R5-3 dựa trên ghi đè cả board); +1 test `keepCounters` (client), +1 test restore giữ bộ đếm (server, đỏ trước khi sửa). `verify` exit 0: lint 0 lỗi / 41 cảnh báo (không đổi), client 874, build, 6 smoke, server 224. Giả lập nhiều client 2 cấu hình × 1.000 lượt: 0 sai. |
| 2026-11-29 20:05 | Claude · #12 `c586678` (R12-1…R12-4) | +4 test `history.test.js`, +6 test `save-queue.test.js`, +1 test server, sửa 3 test restore cũ; các test mới đỏ trước khi sửa (R12-1 kiểm bằng cách tắt guard: 5 đỏ). `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 884, build, 6 smoke, server 225. Giả lập cũ (không Undo) 2 client 300 lượt, cả lỗi mạng 20%: 0 sai. Giả lập mới có Undo/Redo: 2 client 0/300, lỗi mạng 20% + mất ACK 0/300, 3 client 4/1.000 (R12-5; `b1add57`: 16/1.000). |
| 2026-11-29 20:22 | Claude · #12 `993d986` (vòng 2: R12-1/2/4/5) | +5 test `save-queue.test.js` (3 ca Codex vòng 2, 2 ca R12-5), cả 5 đỏ trên `8bd4715`. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 889, build, smoke, server 225. Giả lập có Undo/Redo: 2 client 0/300, 3 client 0/3.000, 3 client lỗi mạng 20% + mất ACK 0/1.000, 5 client 0/500; giả lập cũ 3 client 0/1.000, có lỗi mạng 0/500. |
| 2026-11-29 20:33 | Claude · #12 `4102bc3` (R12-6, R12-7) | +3 test `save-queue.test.js` (Undo 20 và 21 bước; Redo sau Undo chỉ lùi vị trí); ca 21 bước và R12-7 đỏ trước khi sửa, ca 20 bước xanh cả trước lẫn sau. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 892, build, smoke, server 225. Giả lập có Undo/Redo: 3 client 0/2.000, 3 client lỗi mạng 20% + mất ACK 0/1.000, 5 client 0/500, 2 client 40 thao tác 0/500; giả lập cũ 3 client 0/1.000. Giả lập chỉ kiểm cấu trúc (trùng thẻ, dây treo, hội tụ), không bắt được loại lỗi R12-6/7. |
| 2026-11-29 20:41 | Claude · #12 `aa7d3cf` (R12-8) | +2 test `save-queue.test.js` (R12-8 theo tiêu chí Codex; Undo mất phản hồi đã ghi rồi Redo), cả hai đỏ trước khi sửa. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 894, build, smoke, server 225. Giả lập có Undo/Redo: 3 client 0/2.000, 3 client lỗi mạng 20% + mất ACK 0/1.000, 5 client 0/500; giả lập cũ 3 client lỗi mạng + mất ACK 0/1.000 (giả lập chỉ kiểm cấu trúc). |
| 2026-11-29 21:07 | Claude · #12 `2db03fb` (R12-9, R12-10) | +4 test `save-queue.test.js` (R12-9 theo tiêu chí Codex, 1 ca họ hàng, 2 ca R12-10), cả 4 đỏ trên `3ded2b1`. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 898, build, smoke, server 225. Giả lập cấu trúc có Undo/Redo: 3 client 0/2.000, 3 client lỗi mạng 20% + mất ACK 0/1.000, 5 client 0/500; giả lập cũ 3 client lỗi mạng 0/1.000. Giả lập ngữ nghĩa mới, `3ded2b1` → `2db03fb`: 2 client 219 → 10/1.000, 3 client 219 → 16/500, 40 thao tác 144 → 19/300. |
| 2026-11-29 21:21 | Claude · #12 `4bd4932` (R12-11) | +1 test `save-queue.test.js` (tiêu chí Codex), đỏ trên `2e8a8ae`. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 899, build, smoke, server 225. Giả lập ngữ nghĩa: 2 client × 16 thao tác seed 1–1.000: 0 (Codex trên `2e8a8ae`: 7); seed 1.001–4.000: 1; 3 client 0/1.000; 5 client 0/300; 40 thao tác 0/500; lỗi mạng 20% + mất ACK: 2 client 4/1.000, 3 client 10/1.000. Giả lập cấu trúc: 3 client 0/2.000, 3 client lỗi mạng + mất ACK 0/1.000; giả lập cũ 0/1.000. |
| 2026-11-29 21:36 | Claude · #12 `a218a6f` (R12-12) | +1 test `save-queue.test.js` (tiêu chí Codex), đỏ trên `4bd4932`. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 900, build, smoke, server 225. Giả lập ngữ nghĩa: 2 client seed 1–1.000 0, seed 1.001–4.000 0 (seed 1584 đạt); 3 client 0/1.000; 5 client 0/300; 40 thao tác 0/500; lỗi mạng 20% + mất ACK: 2 client 0/1.000, 3 client 6/1.000. Giả lập cấu trúc: 3 client 0/2.000, 3 client lỗi mạng + mất ACK 0/1.000, 5 client 0/500; giả lập cũ 0/1.000. |
| 2026-11-29 21:44 | Claude · #12 `5450314` (R12-12 vòng 8) | +2 test `save-queue.test.js` (PUT tạo thẻ lỗi trước khi ghi / đã ghi mà mất phản hồi); ca lỗi trước khi ghi đỏ trên `a218a6f`. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 902, build, smoke, server 225. Giả lập ngữ nghĩa, tất cả 0: 2 client seed 1–4.000; 3 client 0/1.000; 5 client 0/300; 40 thao tác 0/500; lỗi mạng 20% (không mất ACK) 0/1.000; lỗi mạng 20% + mất ACK: 2 client 0/1.000, 3 client 0/3.000 (seed 1–3.000), 5 client 0/400, 40 thao tác 0/500; lỗi mạng 30% + mất ACK 2 client 0/1.000. Giả lập cấu trúc: 3 client 0/2.000, 3 client lỗi mạng + mất ACK 0/1.000; giả lập cũ 0/1.000. |
| 2026-11-29 21:55 | Claude · #12 `e137cd8` (chỉnh test R12-12) | Hai test R12-12 v2 xanh (ca mất ACK dựng bằng `holdNextReply` + `loseAckNext`). `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 902, build, 6 smoke, server 225. |
Mọi lần `verify` trên đều có build và 6 smoke đạt. Smoke in stack trace `Element is not defined` ở `isBoardBackground`; lỗi có từ trước, smoke vẫn pass.

Lệnh hay dùng:
- `npm run verify` (gốc repo);
- `cd client && node --test src/lib/save-queue.test.js src/lib/rebase.test.js src/lib/useLiveSync.test.js`;
- `cd client && npx vite build -c smoke.vite.config.js && SMOKE_ONLY=concurrent-nudge node smoke-run.mjs`.

## 6. Kiểm tay

**Cách dựng (2026-11-28, Claude):**
- Tài khoản: hai tài khoản mật khẩu test là `tester-owner` và `tester-editor` (email `tester-editor@password.local`, được mời làm editor). Mật khẩu chỉ lưu ở scratchpad của phiên, không trong repo.
- Server: script bọc trỏ tới database riêng `board-tools-manual-test` trên cụm Atlas; không sửa `server/.env`. Cấu hình `server-manual-test`, `server-r3-test` và `client-r3` nằm trong `.claude/launch.json`.
- Hai phiên song song: owner dùng `localhost:7155`, editor dùng `[::1]:7155` để có cookie riêng.
- Browser pane không hỗ trợ `window.prompt()` (dùng khi tạo board), nên phải giả lập trong trang.

**Kết quả trên #10 `0cd1d94`** (ca có dấu * chạy kèm bản sửa M-1 chưa commit):

| Ca | Kết quả |
|---|---|
| `/@fs/<repo>/server/package.json` | ✅ 403 |
| Hai người nhích hai thẻ gần như đồng thời → tải lại | ✅ cả hai còn |
| Hai người cùng tạo thẻ mới | ✅ đủ thẻ, id không trùng |
| Hai người kéo hai thẻ (lệch ~1–2 giây, công cụ không kéo song song được) | ✅ cả hai còn |
| Undo/redo sau khi nhích phím mũi tên | ✅ 3 cú nhích = 1 bước; server lưu đúng |
| Khôi phục snapshot game-design → thêm status | ✅ id 10, không trùng "Archived" |
| Mở panel Game Flow (chưa thử lưu) | ✅ mở được, không lỗi console |
| Sửa tên thẻ trong khi người kia nhích nó | ❌ trên head: mất cú nhích (M-1) · ✅* sau bản sửa |

**Kết quả trên #7 `468d328` và bản gộp thử #7 + `main` (`08897e6`)** (Claude, 2026-11-29 02:46; cùng 2 tài khoản test và DB riêng. Bản gộp nằm trong worktree tạm `.claude/worktrees/r3-trial`, chưa push. Xung đột duy nhất là import CSS trong `IdeaMap.jsx`, giải theo mục 2):

| Ca | Kết quả |
|---|---|
| R3-3: editor mở ô sửa thẻ 1; owner đổi trạng thái và nhích thẻ đó; editor lưu tên | ✅ server và cả hai màn hình giữ tên mới, trạng thái "Đã chọn", y=285 (#7) |
| R3-3: editor mở ô sửa thẻ 2; owner đổi trạng thái; editor bấm Huỷ rồi nhích thẻ khác | ✅ thẻ 2 giữ trạng thái "Gác lại" (#7) |
| R3-3: tải lại hai tab sau hai ca trên | ✅ đúng tên, trạng thái, vị trí (#7) |
| Hai người nhích xen kẽ hai thẻ, các PUT cách nhau ~10–150 ms | ❌ trên #7 riêng: hai PUT cùng `baseUpdatedAt` đều 200, cú nhích của editor mất. Nguyên nhân: nhánh #7 chưa có bản sửa R2-1 của #5 (kiểm mốc rồi ghi ở hai lệnh). Không phải lỗi của #7 · ✅ trên bản gộp: PUT sau nhận 409, ghép lại, 200; server giữ cả hai cú nhích; màn hình owner nhận bản mới |
| Hai người cùng tạo thẻ (cùng id 5), rồi đặt tên trong ô sửa đang mở | ✅ trên bản gộp: thẻ editor bị 409 và đổi id thành 6; ô sửa đi theo id mới; server có "Owner tao" (5) và "Editor tao" (6); tải lại hai tab vẫn đúng |

**Kết quả trên bản gộp thử #7 `d5f3688` + `main`** (Claude, 2026-11-29 03:37; worktree tạm `.claude/worktrees/r3-trial`, merge `0ccfd87`, chưa push; cùng 2 tài khoản test, DB riêng, board mới "R4 kiểm tay"). Để có khe "PUT đang bay", tab editor được cài tạm một lớp bọc `fetch` giữ PUT 8–25 giây hoặc giả lỗi mạng; tải lại tab là gỡ, không sửa code app:

| Ca | Kết quả |
|---|---|
| R4-1: editor tạo A (PUT giữ 8 giây); owner tạo X cùng id 1; editor tạo thêm B | ✅ PUT 409 → retry công bố A là id 2 → PUT sau giữ A id 2, B id 3. Server và hai màn hình: X=1, A=2, B=3 |
| R4-1: owner đổi tên thẻ 2 | ✅ tên mới nằm trên A (đúng vị trí A) ở server và màn hình editor; B không đổi |
| R4-2: editor tạo thẻ 4, PUT giả lỗi mạng; owner nhích thẻ 1 | ✅ banner "Không lưu được lên server."; `board:update` về → editor tự gửi lại (200), server có thẻ 4 và cú nhích (x 599→602), banner tắt |
| R4-3: Root nối tới Khung; editor tạo thẻ trong khung (PUT giữ 25 giây); owner tạo thẻ cùng id 2; editor bật "Khóa bố cục tự động" | ✅ thẻ editor đổi id 2→3; `treeLayoutLock.groupMembers` = `{"1":[3]}` (thẻ editor), không phải thẻ 2 của owner; hai màn hình khớp server |
| Console | Chỉ hai lỗi 409 dự kiến |

**R5-2 trên bản gộp thử `0ccfd87` + bản sửa R5-2 chưa commit** (Claude, 2026-11-29 12:49; worktree tạm `r3-trial`, cùng 2 tài khoản và DB riêng, board "R4 kiểm tay", snapshot "R5-2 mốc" = Root, 2, 3). Tab editor cài tạm lớp bọc `fetch` giữ một PUT 15–40 giây và giả `window.confirm`; tải lại tab là gỡ:

| Ca | Kết quả |
|---|---|
| Editor tạo thẻ 4 (PUT giữ 15 giây), khôi phục snapshot bằng UI khi PUT còn bay | ✅ PUT cũ về 409, **không có PUT nào sau đó**; server đúng snapshot (Root, 2, 3), không banner lỗi; tải lại hai tab vẫn đúng |
| Như trên, PUT cũ giữ 40 giây; sau restore editor sửa tên thẻ 2 ngay | ✅ PUT mới đi ngay (không chờ PUT cũ), mang mốc của bản restore, 200; PUT cũ về 409 sau đó và bị bỏ qua; server có tên mới, không có thẻ 4 |
| Phụ | Tìm thêm M-4 (P3, có sẵn): ô sửa thẻ hiện tên cũ ở khung hình đầu sau restore |

Chưa kiểm tay nhánh "PUT cũ thành công/lỗi mạng sau restore" (đã có test module).

**R5-1 và R5-4 trên nhánh cục bộ `r5-1/save-ids`** (Claude, 2026-11-29 13:17; server thử nghiệm khởi động lại với code mới trên DB riêng, cùng 2 tài khoản, board "R4 kiểm tay"). Tab editor cài tạm lớp bọc `fetch` có ba chế độ: "ghi rồi mất phản hồi", "chưa tới server", "trả 400"; tải lại tab là gỡ:

| Ca | Kết quả |
|---|---|
| R5-1 A: editor tạo thẻ 4, server ghi nhưng phản hồi mất; owner tạo thẻ 5 | ✅ MongoDB lưu mã của cú đó trong `recentSaveIds`; khi `board:update` về, editor không gửi lại (1 PUT), server chỉ một thẻ 4, banner tắt; tải lại hai tab đều 5 thẻ |
| R5-1 B: editor tạo thẻ 6, PUT chưa tới server; owner tạo thẻ cùng id 6 | ✅ editor tự gửi lại khi `board:update` về; thẻ editor thành id 7; server có hai thẻ riêng; banner tắt |
| R5-1 C: editor tạo thẻ 8, PUT trả 400; owner tạo thẻ | ✅ không tự gửi lại, thẻ nháp còn trên màn hình, banner còn; thao tác kế tiếp của editor gửi luôn thẻ nháp (thành id 9) |
| R5-4: như ca C nhưng ô sửa thẻ mới của editor để mở; owner tạo thẻ trùng id | ❌ trước sửa: ô sửa nhảy sang thẻ của owner · ✅ sau sửa: ô sửa ở lại thẻ của editor (id 12); lưu tên thì rơi đúng thẻ 12, thẻ 11 của owner không đổi |

**R5-6** (Claude, 2026-11-29 13:38; bản sửa áp tay vào `r3-trial`, client nạp lại qua Vite): GET board trả 9 mã lưu, còn nội dung "Xuất JSON" không có `recentSaveIds`, vẫn đủ 12 thẻ và `view`. Phần snapshot chỉ kiểm bằng test server.

**R6-1** (Claude, 2026-11-29 13:50; bản sửa server áp vào `r3-trial`, server thử nghiệm khởi động lại; MongoDB thật, DB riêng, 2 tài khoản): owner chụp snapshot "R6-1 mốc" (12 thẻ); editor tạo thẻ 13, server ghi nhưng phản hồi bị chặn (mã `5c1db444` có trong DB); owner khôi phục snapshot. ✅ Phản hồi restore mang `5c1db444`; editor không gửi PUT thừa (1 PUT), server và màn hình editor 12 thẻ, banner tắt; tải lại hai tab vẫn 12 thẻ, thẻ 13 không quay lại. Hai đối chứng (PUT thực sự chưa ghi; sửa tiếp sau restore) mới kiểm bằng test client.

**#10 trên `1b1863d`** (Claude, 2026-11-29 18:54; worktree `r3-trial` dời sang head #10, cài lại dependency theo lockfile, hai dev server khởi động lại; DB riêng, 2 tài khoản):

| Ca | Kết quả |
|---|---|
| Board tải trên code mới (không còn `editingIdRef`), console hai tab | ✅ 12 thẻ, không lỗi |
| R3-3/M-1 qua ô sửa (`useBoardItemHandlers`): editor mở ô sửa thẻ 5, owner nhích thẻ 5, editor lưu tên | ✅ server: thẻ 5 x=730 (cú nhích) và tên mới |
| Bánh xe + Ctrl (`useViewportGestures`) | ✅ 100% → 240% → 57% |
| Mở ô tìm (focus tự động) | ✅ ô tìm nhận focus |
| Bấm vào dây (`useEdgeLayerHandlers`) | ✅ dây được chọn |
| Panel Snapshots (`useBoardSync`) | ✅ tải đủ danh sách |

**R5-3 và R5-7(b) trên nhánh `fix/r5-3-undo-keeps-peer-changes`** (Claude, 2026-11-29 19:31; bản sửa áp tay vào `r3-trial`, server thử nghiệm khởi động lại; DB riêng, 2 tài khoản, board "R4 kiểm tay"). Tab editor cài tạm lớp bọc `fetch` giữ một PUT 8 giây:

| Ca | Kết quả |
|---|---|
| Editor tạo thẻ (PUT giữ), owner tạo thẻ cùng id 13 và lưu trước | ✅ PUT editor 409, thẻ editor thành id 14; server 13 (owner) + 14 (editor) |
| Owner sửa tên thẻ 13 ("…Peer sua"), tạo thêm thẻ 15 | ✅ editor thấy cả hai |
| Editor bấm Undo | ✅ PUT chỉ bỏ thẻ 14; thẻ 13 giữ tên owner sửa, thẻ 15 còn; `nextNodeId` giữ 16 |
| Editor bấm Redo | ✅ thẻ 14 quay lại đúng id 14; thẻ 13, 15 của owner còn nguyên; bộ đếm 16 |
| Tải lại hai tab | ✅ cả hai 15 thẻ, chỉnh sửa của owner còn; server khớp |
| Restore "R6-1 mốc" (bộ đếm trong snapshot 13) | ✅ nội dung về 12 thẻ, `nextNodeId` giữ 16 (phản hồi và DB) |
| Nhập JSON với `nextNodeId` 2 | ✅ PUT gửi 16, nội dung nhập được áp, server giữ 16 |
| Phụ | Nút "Nhập vào bản đồ" bị panel Snapshots che (ghi vào M-3) |

Trước bản sửa, ngay trên board này `nextNodeId` đã bị lần restore ở ca R6-1 hạ về 13 trong khi id 13 từng được cấp: chính là R5-7(b).

**R12-1 · #12 `c586678` (2026-11-29 20:00, Claude):** owner `localhost`, editor `[::1]`, board "R4 kiểm tay"; hook `fetch` trong tab owner giữ PUT kế tiếp 15 giây.

| Bước | Kết quả |
|---|---|
| Owner tạo thẻ 18 (lưu xong), kéo thẻ 18 (PUT bị giữ) | ✅ |
| Editor đổi tên thẻ 18 qua API (200) | ✅ owner chưa thấy tên mới (gói bị giữ vì PUT đang bay) |
| Owner bấm Undo hai lần (bỏ kéo, bỏ tạo thẻ) | ✅ thẻ 18 biến khỏi màn hình owner |
| PUT kéo được thả | ✅ 409 → gửi lại 200 → PUT của Undo 200 mang `18:Editor sửa thẻ 18` |
| Kết quả | ✅ server và hai màn hình còn thẻ 18 tên editor đặt, toạ độ đã lùi về trước lúc kéo. Trên `b1add57` PUT của Undo gửi bản không có thẻ 18 |

R12-2, R12-4: chỉ kiểm bằng test module. R12-3: chỉ kiểm bằng test route (cuộc đua đọc/ghi khó dựng tay).

**Vòng 2 · #12 `993d986` (2026-11-29 20:18, Claude):** cùng cách dựng, PUT kéo thẻ giữ 15 giây.

| Ca | Kết quả |
|---|---|
| R12-1: owner tạo thẻ 19, kéo (giữ PUT); editor đổi tên thẻ 19 và nối dây 3: 19→1; owner Undo hai lần khi chưa thấy | ✅ 409 → gửi lại → PUT Undo mang dây `3:19>1`; server còn thẻ 19 tên editor và dây 3 |
| R12-2: owner tạo thẻ 20, kéo (giữ PUT); editor xoá thẻ 20; owner Undo hai lần, rồi Redo hai lần | ✅ sau Undo server không có thẻ 20; sau mỗi lần Redo server vẫn không có thẻ 20 (16 thẻ) |


**Chưa kiểm:**
- R3-4 (Game Flow trỏ thẻ bị đổi id) và R3-5 (hết lượt thử lại): mới có test cấp module;
- lưu Game Flow, Balance, chi tiết thẻ rồi tải lại;
- nét vẽ, hình, chữ, tẩy;
- nối dây, menu dây;
- kéo badge/màu; ảnh, PDF;
- xếp cây, khoá cây;
- trình chiếu, ghim màn hình, minimap, phím tắt;
- xuất/nhập JSON, PNG, nhập nhanh;
- React Profiler (P-2).

## 7. Thay đổi chưa commit (thư mục chính, trên `main` `71d96d5`)

| File | Nội dung | Tác giả |
|---|---|---|
| `.claude/launch.json` | Cấu hình dev server trên máy local, thuộc thư mục Git bỏ qua; không có trong PR | Claude |
| `.codex/`, `fs-probe-harmless.txt` | Chưa track, ngoài phạm vi refactor; giữ nguyên | — |

Đã dọn (2026-11-29 19:17, Claude): patch M-1 cũ trong `useLiveSync.js` và test (bản ghim 4 trường, đã bị `09f7754` thay; lưu bản sao ở scratchpad của phiên) đã bỏ; `AGENTS.md` và hai file tài liệu cũ trả về như nhánh rồi nhận bản của `main` khi chuyển nhánh; thư mục chính chuyển từ nhánh cục bộ `refactor/2.9b-ideamap-compose` (`0cd1d94`) về `main`, fast-forward tới `71d96d5`. `conversation/` còn nguyên.

Worktree:
- `.claude/worktrees/r3-1`: nhánh `refactor/2.9-cleanup` (#7, đã merge), sạch.
- `.claude/worktrees/r3-trial`: detached tại `1b1863d` (head #10, đã merge), sạch; dev server thử nghiệm `server-r3-test`/`client-r3` chạy trên worktree này.
- `.claude/worktrees/d1`: nhánh `docs/d1-refactor-tracking` (#11, đã merge), sạch.
- `.claude/worktrees/r5-3`: nhánh `fix/r5-3-undo-keeps-peer-changes` (R5-3, R5-7b), đã commit; `client/node_modules`, `server/node_modules` là symlink tới `r3-trial`, không commit.
- `.claude/worktrees/r3-trial`: đang mang bản sửa R5-3 áp tay (chưa commit, trùng `2a26742`) để dev server thử nghiệm chạy code mới.
## 8. Nhật ký

Mỗi thao tác một dòng; thêm vào **cuối** danh sách.

| Thời gian | Agent | PR | Việc | Kết quả / bằng chứng |
|---|---|---|---|---|
| 2026-11-28 | Claude | — | Lập master plan refactor từ `cc60553` | Plan (nay tóm trong mục 3) |
| 2026-11-28 | Claude | #4–#10 | Triển khai các task 0.x–7.x, mở 7 PR xếp chồng | CI `verify` xanh cả 7 |
| 2026-11-28 | Codex | #4–#9 | Review vòng 1: 6 phát hiện (R1-1…R1-6) | — |
| 2026-11-28 | Claude | #5, #7, #9 | Sửa R1-1…R1-6 | `6f92f20`, `d347bec`, `792893f`, `9c8220a`, `6c24c6a` |
| 2026-11-28 | Codex | #5, #7 | Re-review end-to-end trên MongoDB local: 4 phát hiện (R2-1…R2-4) | Ca A lùi x=0 |
| 2026-11-28 | Claude | #5, #7 | Sửa R2-1…R2-4; tự tìm thêm và sửa R2-5; thêm smoke `concurrent-nudge` | `f45cec9`, `601545e` |
| 2026-11-28 | Claude | #10 | Gom IdeaMap vào 10 hook, IdeaMap 395 dòng | head `0cd1d94` |
| 2026-11-28 | Claude | #10 | `npm run verify` trên #10 | pass: 810 client, 217 server, 6 smoke |
| 2026-11-28 | Claude | #10 | Dựng dev server và kiểm tay 2 tài khoản trên DB riêng | Mục 6; tìm ra M-1, M-2, M-3 |
| 2026-11-28 | Claude | #10 | Sửa M-1 (chưa commit) + test; kiểm lại 2 tài khoản | verify pass, 811 client |
| 2026-11-28 | Codex | #4–#10 | Review vòng 3: R3-1…R3-5, P-1, P-2; 15/15 PUT đồng thời trên MongoDB thật cho #5 | Đề nghị giữ #7 |
| 2026-11-28 | Claude | #4, #5, #6 | Gộp thử #4+#6+#5, verify pass; merge #4 → `main`, retarget #5/#6 → `main`, merge #6, #5 | `96b2018`, `c780045`, `d19eb75`; CI `main` xanh |
| 2026-11-28 17:21 | Claude | — | Gộp 3 file báo cáo/review/plan thành file này; thêm luật vào `AGENTS.md`; xoá 3 file cũ | Chưa commit |
| 2026-11-28 19:38 | Claude | — | Đổi nguồn review "Reviewer" thành Codex theo xác nhận của chủ dự án | Chưa commit |
| 2026-11-28 19:40 | Codex | #4–#10 | Đối chiếu từng PR và workflow CI trên GitHub | #4/#6/#5 đã merge vào main đúng SHA ở mục 1; cả ba workflow push thành công. #7–#10 còn mở, head và base khớp bảng, CI hiện tại xanh. |
| 2026-11-28 19:40 | Codex | #7 | Kiểm lại R3-1 trên cây tích hợp `0cd1d94` có patch M-1 | Socket đến trước HTTP vẫn làm nhân đôi thẻ (mục 5); tiếp tục giữ #7. |
| 2026-11-28 19:40 | Codex | #4–#10 | Đối chiếu tracker với Git và runner; sửa mục dẫn nguồn, plan, kiểm thử và file local | `15af96e` lưu review đến vòng 2; `d19eb75` có 5 smoke. Chỉ cập nhật tài liệu. |
| 2026-11-28 19:41 | Codex | #10 | Chạy verify độc lập trên working tree `0cd1d94` + M-1 | Exit 0, chi tiết ở mục 5. R3-1 vẫn tái hiện ngoài bộ test. |
| 2026-11-28 19:51 | Chủ dự án | #7 | Quyết định bắt đầu sửa R3-1 | — |
| 2026-11-28 19:59 | Claude | #7 | Sửa R3-1 trong worktree `.claude/worktrees/r3-1` (`refactor/2.9-cleanup`), thêm test đỏ→xanh | `verify` exit 0 (mục 5). Chưa commit, chưa push, chưa kiểm tay. |
| 2026-11-28 20:10 | Chủ dự án | #7 | Yêu cầu commit và push bản sửa R3-1 | — |
| 2026-11-28 20:10 | Claude | #7 | Commit + push bản sửa R3-1 lên `refactor/2.9-cleanup` | `601545e..e5512cb`; CI `verify` #7 pass (run 46148143505), mergeable |
| 2026-11-28 20:38 | Chủ dự án | #7 | Yêu cầu sửa R3-5 | — |
| 2026-11-28 20:38 | Claude | #7 | Sửa R3-5 trong worktree `.claude/worktrees/r3-1`, test đỏ→xanh | `verify` exit 0 (mục 5). Chưa commit, chưa push, chưa kiểm tay. |
| 2026-11-28 20:46 | Chủ dự án | #7 | Yêu cầu commit và push bản sửa R3-5 | — |
| 2026-11-28 20:46 | Claude | #7 | Commit + push bản sửa R3-5 lên `refactor/2.9-cleanup` | `e5512cb..3ccd610`; CI `verify` #7 pass (run 46151128795), mergeable |
| 2026-11-28 20:49 | Chủ dự án | #7 | Yêu cầu sửa R3-2 | — |
| 2026-11-28 20:49 | Claude | #7 | Sửa R3-2 trong worktree `.claude/worktrees/r3-1`, test đỏ→xanh | `verify` exit 0 (mục 5). Chưa commit, chưa push, chưa kiểm tay. |
| 2026-11-28 21:35 | Chủ dự án | #7 | Yêu cầu commit và push bản sửa R3-2 | — |
| 2026-11-28 21:35 | Claude | #7 | Commit + push bản sửa R3-2 lên `refactor/2.9-cleanup` | `3ccd610..846b225`; CI `verify` #7 pass (run 46155271812), mergeable |
| 2026-11-28 22:05 | Chủ dự án | #7 | Yêu cầu sửa R3-3 + M-1 | — |
| 2026-11-28 22:05 | Claude | #7 | Chuyển M-1 sang nhánh #7, thấy chưa đủ; sửa chung R3-3 + M-1 trong worktree `.claude/worktrees/r3-1`, test đỏ→xanh | `verify` exit 0 (mục 5). Chưa commit, chưa push, chưa kiểm tay. |
| 2026-11-29 02:11 | Chủ dự án | #7 | Yêu cầu commit và push bản sửa R3-3 + M-1 | — |
| 2026-11-29 02:11 | Claude | #7 | Commit + push bản sửa R3-3 + M-1 lên `refactor/2.9-cleanup` | `846b225..09f7754`; CI `verify` #7 pass (run 46179685595), mergeable |
| 2026-11-29 02:16 | Chủ dự án | #7 | Yêu cầu sửa R3-4 | — |
| 2026-11-29 02:16 | Claude | #7 | Sửa R3-4 trong worktree `.claude/worktrees/r3-1`, test đỏ→xanh | `verify` exit 0 (mục 5). Chưa commit, chưa push. |
| 2026-11-29 02:23 | Chủ dự án | #7 | Yêu cầu commit và push bản sửa R3-4 | — |
| 2026-11-29 02:23 | Claude | #7 | Commit + push bản sửa R3-4 lên `refactor/2.9-cleanup` | `09f7754..468d328`; CI `verify` #7 pass (run 46180776111), mergeable |
| 2026-11-29 02:46 | Chủ dự án | #7 | Yêu cầu Claude tự kiểm tay bằng 2 tài khoản | — |
| 2026-11-29 02:46 | Claude | #7 | Kiểm tay 2 tài khoản trên #7 `468d328` và trên bản gộp thử #7 + `main` (`08897e6`, worktree tạm, chưa push) | R3-3/M-1, 409 và trùng id đều đạt trên bản gộp (mục 6). Trên #7 riêng, PUT đồng thời mất cập nhật vì #7 chưa có R2-1; hết khi #7 retarget sang `main`. `verify` bản gộp exit 0 (824 client, 216 server). |
| 2026-11-29 02:50 | Chủ dự án | — | Yêu cầu gộp nội dung trùng trong file này | — |
| 2026-11-29 02:50 | Claude | — | Gộp nội dung trùng ở mục 1–7: bảng PR và plan trỏ tới mã phát hiện thay vì chép lại; mục 4.1 thêm cột Trạng thái, rút phần mô tả bản sửa; mục 5 xếp theo thời gian, bỏ số liệu lặp; mục 6 gộp hai danh sách chưa kiểm; mục 7 bỏ SHA lặp và ghi chú M-1 cũ | 31.077 → ~27.000 byte. Giữ đủ mọi mã phát hiện; nhật ký (mục 8) không đổi |
| 2026-11-29 03:11 | Chủ dự án | #7–#10 | Yêu cầu review các PR còn lại | — |
| 2026-11-29 03:11 | Claude | #10 | Review vòng 4: đọc toàn bộ diff `15af96e...0cd1d94` (20 file); đối chiếu 12 lời `bind` cũ với `bindAll`, thứ tự effect, `useInk`/`useFollow` gộp vào hook | Không có lỗi hành vi. Thêm R4-4, L-2. `verify` exit 0 (mục 5) |
| 2026-11-29 03:11 | Claude | #7 | Review vòng 4 (subagent độc lập) 5 commit `601545e..468d328`, có giả lập nhiều client; Claude chạy lại test tái hiện | R3-1…R3-5 đúng, không hồi quy. Thêm R4-1, R4-2 (P1), R4-3 (P2), R4-5 (P3, chưa tái hiện); cả ba lỗi đầu có từ trước vòng 3 |
| 2026-11-29 03:11 | Claude | #8, #9 | Review vòng 4 (subagent độc lập): so nguyên văn phần tách, hằng `shared/`, ESLint, trần 20/30, giả lập retarget | Không có P1/P2. Thêm P-3. `merge-tree`: #9 → `main` sạch; #8 → `main` chỉ xung đột `IdeaMap.jsx` do base 2.1 chưa vào `main`, hết sau #7; #9 thiếu 5 commit vòng 3 của #7 |
| 2026-11-29 03:13 | Chủ dự án | #7 | Yêu cầu sửa R4-1, R4-2, R4-3 | — |
| 2026-11-29 03:29 | Claude | #7 | Sửa R4-1, R4-2, R4-3 trong worktree `.claude/worktrees/r3-1` (`refactor/2.9-cleanup`); giả lập tìm thêm hai nhánh của R4-1 (tái dùng id đã xoá, id cú đang bay giữ nguyên) và sửa luôn | `verify` exit 0 (mục 5). Chưa commit, chưa push, chưa kiểm tay. |
| 2026-11-29 03:31 | Chủ dự án | #7 | Yêu cầu commit và push bản sửa R4-1…R4-3 | — |
| 2026-11-29 03:32 | Claude | #7 | Commit + push bản sửa R4-1…R4-3 lên `refactor/2.9-cleanup` | `468d328..d5f3688`; CI `verify` #7 pass (run 46186720288), mergeable |
| 2026-11-29 03:33 | Chủ dự án | #7 | Yêu cầu Claude tự mở browser pane và kiểm tay bằng tài khoản test | — |
| 2026-11-29 03:37 | Claude | #7 | Gộp `d5f3688` vào worktree tạm `r3-trial` (`0ccfd87`, chưa push); kiểm tay R4-1, R4-2, R4-3 bằng 2 tài khoản trên DB riêng | Cả bốn ca đạt (mục 6) |
| 2026-11-29 03:39 | Codex | #7–#10 | Đối chiếu GitHub và chạy lại test client trên #7 | Bốn head khớp mục 1, CI xanh; d5f3688 đạt 807/807 test client, gồm các ca R3/R4. |
| 2026-11-29 03:39 | Codex | #7 | Thử mất phản hồi sau ghi, restore khi PUT còn bay, undo sau đổi ID bằng queue/rebase/history thật, transport điều khiển được | R5-1…R5-3 đều tái hiện trên d5f3688. Chưa chạy lại ba ca bằng hai tài khoản trên trình duyệt. |
| 2026-11-29 03:40 | Codex | #7 | Verify độc lập trên bản gộp với main | `0ccfd87`: exit 0, xem mục 5. |
| 2026-11-29 12:33 | Codex | #7 | Bổ sung bàn giao cho Claude theo yêu cầu chủ dự án | Mục 2.1 ghi nhánh, thứ tự sửa, đối chứng, kết quả sau reload và điều kiện đóng R5-1…R5-3. |
| 2026-11-29 12:39 | Chủ dự án | #7 | Yêu cầu Claude kiểm phần bàn giao (mục 2.1) | — |
| 2026-11-29 12:41 | Claude | #7 | Đối chiếu mục 2.1 với GitHub và code; tái hiện R5-1…R5-3 bằng queue/rebase/history thật trên `d5f3688` | Nhánh, head, số dòng và cả ba lỗi đều đúng (4/4 ca đỏ). Bổ sung: R5-3 rộng hơn mô tả (ghi ở mục 4.1); R5-1 phát sinh từ bản sửa R4-2; R5-1 và R5-3 cần chủ dự án chốt hướng sửa trước khi làm. Chưa sửa code. |
| 2026-11-29 12:43 | Chủ dự án | #7 | Yêu cầu sửa R5-2 trước | — |
| 2026-11-29 12:49 | Claude | #7 | Sửa R5-2 trong worktree `r3-1`, test đỏ→xanh, giả lập, `verify`; kiểm tay trên bản gộp thử bằng 2 tài khoản | `verify` exit 0 (mục 5); kiểm tay đạt (mục 6); thêm M-4 (P3). Chưa commit, chưa push. |
| 2026-11-29 12:51 | Chủ dự án | #7 | Yêu cầu commit và push bản sửa R5-2; commit `bd07854` được tạo và push lúc 12:51 (tác giả MChauip, có dòng Co-Authored-By) | `d5f3688..bd07854` |
| 2026-11-29 12:56 | Claude | #7 | Đối chiếu `bd07854` với bản sửa R5-2 trong worktree `r3-1`; kiểm CI và trạng thái PR | Cùng 2 file (+88/−1), worktree sạch; CI `verify` #7 pass (run 46230914023), mergeable. Không commit thêm |
| 2026-11-29 13:03 | Chủ dự án | #7 | Chốt theo đề xuất của Claude: R5-3 sửa ở PR riêng sau #7 (không chặn merge), luật Undo "chỉ rút lại thứ còn như mình để lại"; R5-1 sửa trong #7 bằng `saveId` (client + server); chỉ tự gửi lại khi lỗi chưa rõ kết quả | — |
| 2026-11-29 13:17 | Claude | #7 | Sửa R5-1 (client + server) theo hướng đã chốt trên nhánh cục bộ `r5-1/save-ids`; tìm và sửa R5-4 khi kiểm tay; giả lập, `verify`, kiểm tay 2 tài khoản | `verify` exit 0 (mục 5); kiểm tay đạt (mục 6). Chưa commit, chưa push; cần chủ dự án quyết cách đưa lên #7 |
| 2026-11-29 13:19 | Chủ dự án | #7 | Chọn "làm theo đề xuất": gộp `main` vào nhánh #7, commit, push, đổi base sang `main` | — |
| 2026-11-29 13:27 | Claude | #7 | Gộp `origin/main` vào `refactor/2.9-cleanup` (xung đột duy nhất là import CSS `IdeaMap.jsx`, giải như `08897e6`); commit R5-1 + R5-4; `verify`; push; `gh pr edit 7 --base main` | `fe30101`, `d344c0c`; `bd07854..d344c0c`; diff #7 so với `main`: 80 file, chỉ client của #7, `smoke-run.mjs` và 4 file server R5; CI pass (run 46233547788), MERGEABLE/CLEAN |
| 2026-11-29 13:34 | Chủ dự án | #7 | Yêu cầu Claude tự đánh giá lại các phần đã làm | — |
| 2026-11-29 13:34 | Claude | #7–#10 | Tự rà code `d5f3688`, `bd07854`, `d344c0c` và tracker; `merge-tree` #8/#9/#10 với head mới của #7 | Thêm R5-5 (xung đột mới `board-fields.js` cho #9/#10), R5-6, R5-7; sửa mục 2 (bước 3, 4), mục 2.1, mục 3. Ghi chú: 9 cấu hình × 2.000 seed ở mục 5 chạy trước thay đổi R5-4 (sau đó chạy lại 2 cấu hình × 1.000). Không sửa code |
| 2026-11-29 13:36 | Chủ dự án | #7 | Yêu cầu sửa R5-6 | — |
| 2026-11-29 13:38 | Claude | #7 | Sửa R5-6 trong worktree `r3-1`, test đỏ→xanh, `verify`; kiểm "Xuất JSON" trên trình duyệt | `verify` exit 0 (mục 5); kiểm tay đạt (mục 6). Chưa commit, chưa push |
| 2026-11-29 13:39 | Chủ dự án | #7 | Yêu cầu commit và push bản sửa R5-6 | — |
| 2026-11-29 13:41 | Claude | #7 | Commit + push bản sửa R5-6 lên `refactor/2.9-cleanup` | `d344c0c..d45a45f`; CI `verify` #7 pass (run 46234440399); base `main`, MERGEABLE/CLEAN |
| 2026-11-29 13:43 | Codex | #7 | Review R5 và thử mất ACK kết hợp restore từ peer | `d45a45f`, CI SUCCESS. Các ca R5 gốc đạt; R6-1 tái hiện trên MongoDB local, giữ #7. |
| 2026-11-29 13:43 | Codex | #7 | Hoàn thành verify độc lập | `d45a45f`: exit 0; số liệu mục 5. |
| 2026-11-29 13:44 | Chủ dự án | #7 | Chỉ Claude tới R6-1 trong tracker | — |
| 2026-11-29 13:50 | Claude | #7 | Sửa R6-1 trong worktree `r3-1` (server), test đỏ→xanh, `verify`; kiểm tay 2 tài khoản trên MongoDB thật | `verify` exit 0 (mục 5); kiểm tay đạt (mục 6). Chưa commit, chưa push |
| 2026-11-29 13:51 | Chủ dự án | #7 | Yêu cầu commit và push bản sửa R6-1 | — |
| 2026-11-29 13:53 | Claude | #7 | Commit + push bản sửa R6-1 lên `refactor/2.9-cleanup`; `merge-tree` lại với #8/#9/#10 | `d45a45f..43f8ffa`; CI `verify` #7 pass (run 46235415880); base `main`, MERGEABLE/CLEAN. Xung đột với #9/#10 không đổi (R5-5 `server/board-fields.js`, R4-4 `IdeaMap.jsx`); #8 không xung đột |
| 2026-11-29 14:00 | Codex | #7 | Xác nhận GitHub và chạy lại ca R6-1 cùng đối chứng bằng hai vai owner/editor trên Express và MongoDB local riêng | `43f8ffa`: đúng mã trong broadcast; GET sau restore cho kết quả mục 4.2. Đóng R6-1. PR vẫn mở. |
| 2026-11-29 14:01 | Codex | #7 | Hoàn thành verify trên đúng head | `43f8ffa`: exit 0, kết quả mục 5. Sẵn sàng merge. |
| 2026-11-29 14:03 | Claude | #7 | Đối chiếu báo cáo sẵn sàng merge của Codex với GitHub và tracker | `43f8ffa` OPEN, base `main`, MERGEABLE/CLEAN, CI pass (run 46235415880); `main` (`d19eb75`) đã nằm trong head nên bản gộp = chính head, `verify` đã chạy trên đúng cây này. Không còn mã P1/P2 chặn #7. Sửa dòng R4-5 (d) cho khớp quyết định R5-3. Chưa merge, chờ chủ dự án |
| 2026-11-29 14:23 | Codex | #7 | Đối chiếu GitHub; chuyển các ca đã xác nhận sang mục 4.2 | `43f8ffa`, OPEN/CLEAN, CI SUCCESS. Đề nghị merge và hoãn P-1/P-2; R5-3 giữ mở cho PR sau. |
| 2026-11-29 14:24 | Chủ dự án | #7 | Yêu cầu merge #7; chấp nhận hoãn P-1, P-2 | — |
| 2026-11-29 14:27 | Claude | #7 | Kiểm lại head/CI/mergeable, merge #7 vào `main` bằng merge commit với `--match-head-commit 43f8ffa`, không xoá nhánh nguồn; đợi CI `main`; `merge-tree` #8/#9/#10 với `main` mới | `c143cdb`; CI `main` pass (run 46237993709). #8 gộp `main` sạch; #9 xung đột `server/board-fields.js` (R5-5); #10 xung đột `IdeaMap.jsx` (R4-4) và `server/board-fields.js` (R5-5) |
| 2026-11-29 14:31 | Codex | #8 | Đổi base sang main và đối chiếu diff trước/sau | Base c143cdb, head 2d7c509, CLEAN. Cùng merge base c84964e, 58 file trong client dành cho game-design và panel snapshot. Cây gộp sạch 5c95ad8. CI đang hiển thị run 46116952038 từ trước retarget. |
| 2026-11-29 14:33 | Codex | #8 | Verify trên cây gộp với main | Tree `5c95ad8`, exit 0, số liệu ở mục 5. PR vẫn mở. |
| 2026-11-29 14:36 | Claude | #8 | Đối chiếu báo cáo retarget #8 với GitHub | Khớp: OPEN, base `main`, head `2d7c509`, MERGEABLE/CLEAN, 58 file (+2459/−1566), tất cả trong `client/src/components` (38) và `client/src/lib` (20), đều thuộc game-design/panel. CI trên PR vẫn là run 46116952038 (2026-11-28, base cũ): workflow chỉ chạy khi `pull_request` opened/synchronize/reopened, đổi base không kích hoạt. Chưa có CI trên base `main` |
| 2026-11-29 14:37 | Codex | #8 | Đóng rồi mở lại PR để kích hoạt CI sau retarget | Head `2d7c509`, base `main`; GitHub khởi chạy run `46238838388`. |
| 2026-11-29 14:39 | Codex | #8 | Theo dõi CI sau khi mở lại đến khi hoàn tất | Run `46238838388` đạt, job `verify` thành công. PR đang mở và sẵn sàng merge. |
| 2026-11-29 14:40 | Claude | #8 | Đối chiếu CI mới và trạng thái #8 | Run 46238838388: sự kiện `pull_request`, head `2d7c509`, success (07:37 UTC). PR OPEN, base `main` (`c143cdb`), MERGEABLE/CLEAN. Đủ điều kiện merge theo mục 2; chưa merge, chờ chủ dự án |
| 2026-11-29 14:44 | Codex | #8 | Xác nhận điều kiện merge | GitHub trả về cây gộp `5c95ad8`, trùng cây đã verify. Base `c143cdb`, head `2d7c509`, CLEAN, job `verify` của run `46238838388` đạt. |
| 2026-11-29 14:44 | Chủ dự án | #8 | Đồng ý merge #8 tại head `2d7c509` | — |
| 2026-11-29 14:45 | Claude | #8 | Kiểm lại ngay trước merge (OPEN, base `main` `c143cdb`, head `2d7c509`, MERGEABLE/CLEAN); chạy `gh pr merge 8 --merge --match-head-commit 2d7c509…` | Lệnh bị bộ phân loại quyền của Claude Code chặn, không chạy. PR vẫn OPEN, `main` vẫn `c143cdb`. Chưa merge |
| 2026-11-29 14:52 | Chủ dự án | #8 | Tự merge #8 trên GitHub (merge commit, giữ nhánh) | `89ae2e7` |
| 2026-11-29 14:55 | Claude | #8 | Xác nhận merge #8; đợi CI `main`; `merge-tree` #9/#10 với `main` mới | `89ae2e7` (cha `c143cdb` + `2d7c509`), nhánh nguồn còn; CI `main` pass (run 46239957760). #9 xung đột `server/board-fields.js` (R5-5); #10 xung đột `IdeaMap.jsx` (R4-4) và `server/board-fields.js` (R5-5) |
| 2026-11-29 15:01 | Codex | #9 | Gộp main, giải R5-5, đổi base và kiểm CI | Shared khớp nội dung module trên main; server re-export. PR OPEN, MERGEABLE/CLEAN tại `c6a76ab`. |
| 2026-11-29 15:03 | Claude | #9 | Đối chiếu báo cáo sẵn sàng merge của Codex; review cách giải R5-5; chạy test mã lưu trên head `c6a76ab` | OPEN, base `main`, MERGEABLE/CLEAN, CI pass (run 46240447463, chạy sau commit gộp). `server/board-fields.js` thành `export *` từ `shared/board-fields.js`; `recentSaveIdsOf`, `saveIdOf`, `MAX_RECENT_SAVE_IDS` và khoá `recentSaveIds` của `boardPayload` có trong `shared/`; `shared/` vẫn không import gì. R5-6 (`snapshotPayload`, `boardExport`) và R6-1 (`new: true` ở PUT và restore) còn nguyên. Server `board-fields.test.js` 19/19 (gồm 3 test R5-1, R5-6, 2 test R6-1); client 113/113 (`save-queue`, `board-export`, `api`, `rebase`). Thêm D-1. Merge phải do chủ dự án bấm (lệnh `gh pr merge` của Claude bị chặn) |
| 2026-11-29 15:17 | Chủ dự án | #9 | Tự merge #9 trên GitHub (merge commit, giữ nhánh) | `c2df206` |
| 2026-11-29 15:20 | Claude | #9, #10 | Xác nhận merge #9; đợi CI `main`; kiểm #10 | `c2df206` (cha `89ae2e7` + `c6a76ab`), nhánh nguồn còn, cây trùng `c6a76ab`; CI `main` pass (run 46241912571). #10: base `refactor/7.2-docs`, CONFLICTING; `merge-tree` với `main` chỉ còn `IdeaMap.jsx` (R4-4) |
| 2026-11-29 18:40 | Chủ dự án | #10 | Yêu cầu làm #10 | — |
| 2026-11-29 18:54 | Claude | #10 | Dọn worktree `r3-trial` (phần chưa commit đều đã có trên `main`), dời sang head #10, gộp `origin/main`, giải R4-4; bỏ `editingIdRef`; `verify`; kiểm tay 2 phiên; `gh pr edit 10 --base main`; push | `b3115c1`, `1b1863d`; `0cd1d94..1b1863d`; diff #10 so với `main`: 21 file (+1000/−783); CI pass (run 46259331971), MERGEABLE/CLEAN |
| 2026-11-29 19:03 | Codex | #10 | Review head `1b1863d`, đóng R4-4 | Base `c2df206` là tổ tiên head; tree `7fc14e0`. Verify độc lập: lint 0 lỗi / 41 cảnh báo, 862 client, build, 6 smoke, 223 server. CI 46259331971 đạt, PR OPEN/CLEAN. |
| 2026-11-29 19:05 | Chủ dự án | #10 | Tự merge #10 trên GitHub | `7101cd5` |
| 2026-11-29 19:07 | Claude | #10 | Xác nhận merge #10; đợi CI `main` | `7101cd5` (cha `c2df206` + `1b1863d`), cây trùng `1b1863d`, nhánh nguồn còn; CI `main` pass (run 46260491257). Không còn PR refactor nào mở |
| 2026-11-29 19:10 | Chủ dự án | — | Chốt thứ tự: D-1 trước, rồi dọn thư mục chính (bỏ patch M-1, về `main`), rồi R5-3 cùng R5-7(b), cuối cùng R5-7(a) và các P3 | — |
| 2026-11-29 19:11 | Claude | D-1 | Tạo nhánh `docs/d1-refactor-tracking` từ `main` `7101cd5` trong worktree riêng; commit tracker này, luật trong `AGENTS.md`, xoá hai file cũ | Bản chụp tracker trong commit dừng ở dòng này; các dòng sau ghi ở bản làm việc trong thư mục chính tới khi D-1 vào `main` |
| 2026-11-29 19:14 | Claude | D-1 | Commit, push nhánh `docs/d1-refactor-tracking`, mở PR #11 | `d6201a6`, đúng 4 file (+455/−593); CI pass (run 46261022023), MERGEABLE/CLEAN. Merge do chủ dự án bấm |
| 2026-11-29 19:14 | Codex | #11 / D-1 | Review bốn file, đối chiếu head và CI | `d6201a6` trên base `7101cd5`, diff đúng phạm vi, luật Undo và R5-7 còn trong tracker. Run 46261022023 đạt. PR OPEN, MERGEABLE/CLEAN. |
| 2026-11-29 19:16 | Chủ dự án | #11 | Tự merge #11 trên GitHub | `71d96d5` |
| 2026-11-29 19:17 | Claude | — | Dọn thư mục chính: cất bản tracker làm việc và patch M-1 ra scratchpad; bỏ patch M-1 (`useLiveSync.js` + test); trả `AGENTS.md`, hai file cũ về như nhánh; chuyển từ `refactor/2.9b-ideamap-compose` (`0cd1d94`) về `main`, fast-forward tới `71d96d5`; chép lại hai dòng nhật ký mới | Thư mục chính ở `main`; chỉ còn chưa commit: các dòng nhật ký của tracker (mục 7), `.codex/`, `fs-probe-harmless.txt`, `conversation/` mới |
| 2026-11-29 19:20 | Chủ dự án | R5-3 | Yêu cầu làm R5-3 (cùng R5-7b) | — |
| 2026-11-29 19:31 | Claude | R5-3 | Nhánh `fix/r5-3-undo-keeps-peer-changes` từ `main`; viết test đỏ; sửa `history.js`, `rebase.js` (`applyStep`, `remapBoard`, `keepCounters`, tách `pruneOrphans`), `useBoardStore.js`, `useBoardImportExport.js`, route restore; `verify`; kiểm tay hai editor; commit | `2a26742`; `verify` exit 0 (mục 5); kiểm tay đạt (mục 6). Mở PR riêng, merge do chủ dự án bấm |
| 2026-11-29 19:36 | Codex | #12 | Review head b1add57 | CI 46262786829 xanh; 57 test history/rebase đạt. Ba phép thử bổ sung tái hiện R12-1, R12-2, R12-4 ở cấp module; R12-3 xác định từ đường ghi DB. Yêu cầu sửa trước merge. |
| 2026-11-29 20:09 | Claude | #12 | Sửa R12-1…R12-4 (test đỏ trước, rồi `history.js`, `rebase.js` `applyStep`/`guardStep`/`guardAdds`, `save-queue.js` guard, `useBoardStore.js`, route restore `$max`); viết giả lập có Undo/Redo, tìm ra và sửa thêm ca hai người cùng Undo một việc xoá; `verify`; kiểm tay R12-1 hai tài khoản; commit, push | `c586678` + commit tracker; `verify` exit 0 (mục 5); kiểm tay đạt (mục 6). Thêm R12-5 (P2, có từ `b1add57`). Chờ Codex review lại |
| 2026-11-29 20:14 | Claude | #12 | Theo yêu cầu chủ dự án, push `c586678` và `e843aeb` lên `fix/r5-3-undo-keeps-peer-changes` | `b1add57..e843aeb`; chờ CI và Codex review lại |
| 2026-11-29 20:14 | Codex | #12 | Kiểm lại head 8bd4715 | CI 46266171115 đạt; 113 test history/rebase/save-queue + 21 test board-fields đạt. Ba ca bổ sung bằng realRebaseHarness tái hiện R12-1/2/4 sau PUT 409. Xác nhận R12-3. Đề nghị sửa R12-5. |
| 2026-11-29 20:23 | Claude | #12 | Sửa vòng 2: R12-1 (guard trong rebase trước `pruneOrphans`), R12-2 (`fx.skip`), R12-4 (`insertNear` trong rebase), R12-5 (lần gửi lại giữ guard của lần gửi đầu; gộp bản đã sửa); test đỏ trước; giả lập; `verify`; kiểm tay R12-1, R12-2; commit | `993d986` + commit tracker, chưa push; `verify` exit 0 (mục 5); kiểm tay đạt (mục 6). Giữ nguyên các dòng review của Codex |
| 2026-11-29 20:25 | Claude | #12 | Theo yêu cầu chủ dự án, push `993d986` và `b23f8d8` lên `fix/r5-3-undo-keeps-peer-changes` | `8bd4715..b23f8d8`; chờ CI và Codex review lại |
| 2026-11-29 20:29 | Codex | #12 | Review vòng 3 trên head GitHub d3de6d7, code 993d986 | 118/118 test history/rebase/save-queue đạt, gồm 5 ca mới. CI đạt. Tái hiện R12-6/7 trong hàng đợi thật với server giả lập. Chưa chạy lại giả lập diện rộng hoặc sidebar hai tài khoản. |
| 2026-11-29 20:33 | Claude | #12 | Sửa R12-6 (bỏ trần 20 của guard) và R12-7 (`fx.fields` theo trường); test đỏ trước; `verify`; giả lập; commit | `4102bc3` + commit tracker, chưa push. Không kiểm tay: R12-7 cần một bước lịch sử đổi cả tên lẫn vị trí, R12-6 cần 21 lần Undo; cả hai có test qua hàng đợi thật. Giữ nguyên các dòng review của Codex |
| 2026-11-29 20:34 | Codex | #12 | Review local 09ca93c, code 4102bc3 | 121/121 test history/rebase/save-queue đạt. Kiểm thêm 50 Undo giữ thẻ 50 tên Peer. R12-7 đạt A,x=10. Tái hiện R12-8. GitHub còn ở d3de6d7 (CI 46267415449). |
| 2026-11-29 20:41 | Claude | #12 | Sửa R12-8 (xét guard theo thứ tự trên bản server ảo) và ca họ hàng (bỏ guard của cú mất phản hồi đã ghi); test đỏ trước; `verify`; giả lập; commit | `aa7d3cf` + commit tracker, chưa push. Không kiểm tay. Giữ nguyên các dòng review của Codex |
| 2026-11-29 20:42 | Codex | #12 | Xác nhận hai test mới R12-8; phát hiện R12-9 | Local 3ded2b1 (code aa7d3cf), 123/123 test history/rebase/save-queue đạt. Ca PUT đổi tên đang bay + Undo + peer sửa thẻ khác + Redo tái hiện bằng server giả lập. GitHub vẫn ở d3de6d7. |
| 2026-11-29 21:07 | Claude | #12 | Sửa R12-9 (guard nhớ bản nền lúc bấm, so với mọi trạng thái của mình); viết giả lập ngữ nghĩa, tìm và sửa R12-10 (plan gộp, id chỉ còn trong lịch sử, `seen`); thêm R12-11 (phần lệch còn lại); test đỏ trước; `verify`; commit | `2db03fb` + commit tracker, chưa push. Không kiểm tay. Giữ nguyên các dòng review của Codex |
| 2026-11-29 21:09 | Claude | #12 | Theo yêu cầu chủ dự án, push `aa7d3cf`, `3ded2b1`, `2db03fb`, `1a5073d` lên `fix/r5-3-undo-keeps-peer-changes` | `d3de6d7..1a5073d`; chờ CI và Codex review lại. R12-11 vẫn mở |
| 2026-11-29 21:11 | Codex | #12 | Kiểm trên head 2e8a8ae | CI 46271238420 đạt; 127/127 test history/rebase/save-queue đạt. Chạy lại sim-own (2 máy, 16 thao tác/máy, seed 1..1000): 7 lượt lệch, gồm seed 669 tên v12 thay vì v14. Ca rút gọn độc lập R12-11 ở mục 4.1. |
| 2026-11-29 21:21 | Claude | #12 | Sửa R12-11 (`guard.sent`) cùng ba lỗi giả lập tìm thêm (dời guard theo id, id mới cho thứ dựng lại chưa từng lên server, `takenScan` sau PUT hỏng); thêm R12-12; test đỏ trước; `verify`; giả lập; commit | `4bd4932` + commit tracker, chưa push. Không kiểm tay. Giữ nguyên các dòng review của Codex |
| 2026-11-29 21:28 | Codex | #12 | Review local 5f2e144/code 4bd4932 | 128/128 test history/rebase/save-queue đạt. Sim-own 2 máy × 16 thao tác: 0/1.000 seed đầu, 1/3.000 seed tiếp (1584); lỗi mạng 20% và mất ACK: 4/1.000, seed 553, 604, 634, 659 đều thiếu thẻ. Xác nhận ca trễ ACK của R12-11. Ca R12-12 xác định ở mục 4.1, tái hiện bằng queue và history thật với server giả. |
| 2026-11-29 21:36 | Claude | #12 | Sửa R12-12 (vắng thẻ do chính mình bỏ không ghi vào `fx.skip`) và `seen` theo từng guard; test đỏ trước; `verify`; giả lập; commit | `a218a6f` + commit tracker, chưa push. Không kiểm tay. Còn 6/1.000 ở 3 client lỗi mạng + mất ACK. Giữ nguyên các dòng review của Codex |
| 2026-11-29 21:39 | Codex | #12 | Review local a218a6f | 129/129 test history/rebase/save-queue đạt. Tái hiện 6/1000 với 3 máy, failRate=0.2, lostAck=true (seed 49,116,150,253,472,866). Seed 49 khi Undo: lịch sử giữ C1-n12/7 nhưng board có C0-n14/7; rút được ca hai editor một PUT hỏng, ghi ngay dưới R12-12. |
| 2026-11-29 21:44 | Claude | #12 | Sửa R12-12 vòng 8 (`noteApplied` trước `takenScan`, đánh dấu id của cú được xác nhận); test cho cả hai kết quả PUT tạo thẻ; `verify`; giả lập; commit | `5450314` + commit tracker, chưa push. Không kiểm tay. Giữ nguyên các dòng review của Codex |
| 2026-11-29 21:50 | Codex | #12 | Review 5450314 | Verify độc lập exit 0: 902 client, 6 smoke, 225 server, lint 0 lỗi/41 cảnh báo. Sim-own 3 máy, failRate=0.2, lostAck=true seed 1..3000: 0 lệch. Phát hiện test mất ACK thực tế không ghi PUT đầu, đã kiểm lại bằng holdNextReply. GitHub chưa có bản sửa. |
| 2026-11-29 21:55 | Claude | #12 | Chỉnh test mất phản hồi của R12-12 theo review vòng 9 của Codex; `verify`; commit; push | `e137cd8` + commit tracker; push lên `fix/r5-3-undo-keeps-peer-changes`, chờ CI trên head mới. Giữ nguyên các dòng review của Codex. Merge do chủ dự án bấm |
