# Theo dõi refactor Board Tools — PR #4–#15

File **duy nhất** theo dõi plan, trạng thái PR, review, lỗi, kiểm thử và mọi thao tác của đợt refactor.

Thay cho ba file cũ:
- `docs/refactor-status-report.md`
- `docs/review-pr-4-9.md`
- `docs/superpowers/plans/2026-11-28-refactor-master-plan.md`

Plan và các vòng review 1–2 có thể đọc bằng `git show 15af96e:<path>` trên nhánh `refactor/7.2-docs`. Phần kiểm toán vòng 3 được viết sau commit đó; năm phát hiện của vòng này được giữ ở mục 4.2. Báo cáo trạng thái cũ chưa được Git theo dõi.

## Hiện trạng (cập nhật 2026-12-07 08:45, Claude)

- **`main`:** `a0b5c93` (merge #39, CI xanh run 47082166754). Chuỗi #25–#30 đã merge hết; mục 3.1 (M-2, task 3.3, bốn đề xuất lớn, dọn máy) xong về code. #31–#38 cũng đã merge nhưng **chưa được ghi** vào bảng PR mục 1 và mục 2.
- **⚠️ Nhóm 2–4 chưa vào `main`:** #40, #41, #42 đã merge (2026-12-03 17:03–17:04, `sansanhatecode`) nhưng vào **nhánh base của chúng** (`fix/code-review-quick-wins`, `fix/code-review-group-2`, `fix/code-review-group-3`), không phải `main`, vì base chưa được đổi sau khi #39 merge. `main` mới có nhóm 1. Cách đưa vào: [#43](https://github.com/chauipp/board-tools-38/pull/43) (nhánh nhóm 5, chứa nhóm 2–5) vào `main`.
- **PR đang mở:** [#43](https://github.com/chauipp/board-tools-38/pull/43): nhóm 2–5 vào `main`, nhánh `fix/code-review-group-5` (tách từ `35acc5f`), code nhóm 5 `99a1601`. Không xung đột với `main`. Trước deploy: chạy thử `node scripts/pdf-usage.mjs` trên DB thật. Chưa kiểm tay nhóm 2–4.
- **PR đang mở (2):** [#44](https://github.com/chauipp/board-tools-38/pull/44): nhóm 6 (CQ-9, 25, 26, 27, 28, 29, 31, 32, 33, 34), nhánh `fix/code-review-group-6`, code `933463f`. Base là `fix/code-review-group-5` (#43). ⚠️ **Sau khi #43 merge phải đổi base của #44 sang `main` rồi mới merge**, để không lặp lại chuyện #40–#42. Chưa kiểm tay.
- **PR đang mở (3):** [#45](https://github.com/chauipp/board-tools-38/pull/45): nhóm 7 (CQ-17, 18, 21, 36, 39, 40), nhánh `fix/code-review-group-7`, code `991e562`. Base là `fix/code-review-group-6` (#44). ⚠️ **Thứ tự merge: #43, rồi #44 (sau khi đổi base sang `main`), rồi đổi base của #45 sang `main` rồi mới merge.** Chưa kiểm tay.
- **PR đang mở (4):** [#46](https://github.com/chauipp/board-tools-38/pull/46): nhóm 8 (CQ-15, 23, 37, 38 phần còn lại, 41), nhánh `fix/code-review-group-8`, code `508f7c7`. Base là `fix/code-review-group-7` (#45). Chủ dự án yêu cầu merge cả chuỗi #43 → #44 → #45 → #46 vào `main` (mỗi PR đổi base sang `main` trước khi merge). Chưa kiểm tay.
- **Phát hiện còn mở:** CQ-44–55 (mức thấp) ở mục 4.3 chưa sửa. M-2, R28-1, R29-1, R29-2, R30-1 đã đóng.
- **Trước khi deploy:** chạy `npm run migrate:images` (chạy thử, rồi `-- --go`) trên bản sao DB+R2 (#29). Chưa làm.
- **Chưa kiểm tay:** Pointer Events trên máy cảm ứng/bút (#28), ảnh (#29), diff với hai tài khoản (#30).

Khối này phải sửa mỗi khi một dòng trên đổi (luật 4).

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
   - khối Hiện trạng (đầu file) và ngày cập nhật của nó;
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

## 1. Trạng thái PR

| PR | Nội dung | Head | Base | Trạng thái | Chặn bởi |
|---|---|---|---|---|---|
| [#4](https://github.com/chauipp/board-tools-38/pull/4) | Phase 0: sửa/tách smoke, `verify`, CI, mojibake | `73fb0ea` | `main` | ✅ **Đã merge** `96b2018` | — |
| [#6](https://github.com/chauipp/board-tools-38/pull/6) | Track D: tách CSS (4.1), API client (5.1) | `61fd73d` | `main` | ✅ **Đã merge** `c780045` | — |
| [#5](https://github.com/chauipp/board-tools-38/pull/5) | Track A: tách server (1.1–1.4) | `f45cec9` | `main` | ✅ **Đã merge** `d19eb75` | — |
| [#7](https://github.com/chauipp/board-tools-38/pull/7) | Track B: tách IdeaMap (2.1–2.9) | `43f8ffa` | `main` | ✅ **Đã merge** `c143cdb` | — (CI `main` xanh, run 46237993709). P-1, P-2 hoãn theo chủ dự án; R5-3 và R5-7(b) đã vào #12; R5-7(a) còn mở lúc merge. Sau đó: P-1 đóng ở #14, R5-7(a) ở #15, P-2 ở #19 |
| [#8](https://github.com/chauipp/board-tools-38/pull/8) | Track C: tách game-design (3.1, 3.2) | `2d7c509` | `main` | ✅ **Đã merge** `89ae2e7` | — (CI `main` xanh, run 46239957760) |
| [#9](https://github.com/chauipp/board-tools-38/pull/9) | Phase 6–7: `shared/`, ESLint, tài liệu | `c6a76ab` | `main` | ✅ **Đã merge** `c2df206` | — (CI `main` xanh, run 46241912571). P-3 còn mở lúc merge (đóng ở #14); D-1 đã đóng ở #11 |
| [#10](https://github.com/chauipp/board-tools-38/pull/10) | 2.9 tiếp: IdeaMap < 400 dòng | `1b1863d` | `main` (đổi base 2026-11-29 18:52) | ✅ **Đã merge** `7101cd5` | — (CI `main` xanh, run 46260491257). L-1, L-2 mở lúc merge, không chặn. Sau đó: L-2 đóng ở #14, L-1 sửa ở #21 |
| [#11](https://github.com/chauipp/board-tools-38/pull/11) | D-1: hợp nhất tài liệu theo dõi | `d6201a6` | `main` | ✅ **Đã merge** `71d96d5` | — (CI `main` xanh, run 46261409416) |
| [#12](https://github.com/chauipp/board-tools-38/pull/12) | Undo/Redo nhiều editor | `e35364d` | `main` | ✅ **Đã merge** `48b4f6c` | — (CI `main` xanh, run 46275699524). R12-1…R12-12, R5-3, R5-7(b) đóng |
| [#13](https://github.com/chauipp/board-tools-38/pull/13) | Tài liệu: đóng các phát hiện đã sửa bởi #11/#12, dọn tracker | `f40ed7c` | `main` | ✅ **Đã merge** `2fc5416` | — (CI `main` xanh, run 46278466012) |
| [#14](https://github.com/chauipp/board-tools-38/pull/14) | Sửa P3 nhỏ: P-3, L-2, P-1, M-3, M-4 | `6820586` | `main` | ✅ **Đã merge** `70481dc` | — (CI `main` xanh, run 46280854601). P-3, L-2, P-1, M-3, M-4 đóng |
| [#15](https://github.com/chauipp/board-tools-38/pull/15) | Đồng bộ R5-7(a), R4-5 (a–c) | `5c84a9a` | `main` | ✅ **Đã merge** `5ca16d0` | — (CI `main` xanh, run 46324116718). R5-7(a), R4-5 (a–c), R15-1, R15-2, R15-3 đóng; R15-4 mở lúc merge, không chặn (đóng ở #17) |
| [#16](https://github.com/chauipp/board-tools-38/pull/16) | Tài liệu: ghi nhận merge #15 | `f13aa3b` | `main` | ✅ **Đã merge** `c6554ca` | — (CI `main` xanh, run 46326950358) |
| [#17](https://github.com/chauipp/board-tools-38/pull/17) | Sửa R15-4 | `4a73226` (code `bc1906e`) | `main` | ✅ **Đã merge** `06b6658` | — (CI `main` xanh, run 46326968176). R15-4 đóng |
| [#18](https://github.com/chauipp/board-tools-38/pull/18) | Tài liệu: ghi nhận merge #16, #17 | `4f2cd7a` | `main` | ✅ **Đã merge** `6457dae` | — (CI `main` xanh, run 46328841645) |
| [#19](https://github.com/chauipp/board-tools-38/pull/19) | Sửa P-2: kéo một thẻ không dựng lại mọi thẻ | `6027809` (code `5276bf0`) | `main` | ✅ **Đã merge** `aba74d3` | — (CI `main` xanh, run 46329097911). P-2 đóng |
| [#20](https://github.com/chauipp/board-tools-38/pull/20) | Tài liệu: ghi nhận merge #18, #19 | `a933b4b` | `main` | ✅ **Đã merge** `3465f0d` | — (CI `main` xanh, run 46329714708) |
| [#21](https://github.com/chauipp/board-tools-38/pull/21) | Sửa L-1: 41 cảnh báo `exhaustive-deps`, kèm R21-1…R21-4 | `165cff8` | `main` | ✅ **Đã merge** `bcee037` | — L-1, R21-1…R21-4 đóng; R21-5, M-5 mở lúc merge, không chặn (PR riêng) |
| [#22](https://github.com/chauipp/board-tools-38/pull/22) | Sửa M-5: 32 chuỗi Lingui thiếu, bước kiểm catalog trong `verify` | `82d16db` | `main` | ✅ **Đã merge** `c242924` | — M-5 đóng |
| [#23](https://github.com/chauipp/board-tools-38/pull/23) | Sửa R21-5: panel Game flow, Balance giữ phần đang sửa | `3252722` | `main` | ✅ **Đã merge** `59a5d6e` | — R21-5 đóng (CI head #83 xanh) |
| [#24](https://github.com/chauipp/board-tools-38/pull/24) | Tài liệu: ghi nhận merge #23, đóng R21-5 | `f4d38c7` | `main` | ✅ **Đã merge** `d56049b` | — (CI head #85) |
| [#25](https://github.com/chauipp/board-tools-38/pull/25) | Sửa M-2: gợi ý board trống chỉ tới nút Thêm ý tưởng (N) | `56d115a` | `main` | ✅ **Đã merge** `462c812` | — |
| [#26](https://github.com/chauipp/board-tools-38/pull/26) | Task 3.3: i18n panel game-design | `6b28bbd` | `main` | ✅ **Đã merge** `af01fac` | — |
| [#27](https://github.com/chauipp/board-tools-38/pull/27) | TypeScript bước 1: `tsc` kiểm file `// @ts-check` trong `verify` | `1eed05e` | `main` | ✅ **Đã merge** `7e77e7c` | — |
| [#28](https://github.com/chauipp/board-tools-38/pull/28) | Pointer Events cho cử chỉ board | `75b8a4e` | `main` | ✅ **Đã merge** `b57ffb1` | — (CI head #99) |
| [#29](https://github.com/chauipp/board-tools-38/pull/29) | Ảnh thẻ ra kho file, migrate base64 | `bca9df6` | `main` | ✅ **Đã merge** `029aa39` | — (CI head #101). Chưa chạy migrate trên bản sao DB+R2: phải làm trước khi deploy |
| [#30](https://github.com/chauipp/board-tools-38/pull/30) | `board:update` gửi diff | `7165c74` | `main` | ✅ **Đã merge** `e966f58` | — (CI head #103). Chưa kiểm tay hai tài khoản |
| #31–#38 | Tài liệu #25–#30, sửa lỗi UI (nhóm A–E, Reports, error boundary dock) | — | `main` | ✅ Đã merge (`0c03083` … `16883ff`) | **Chưa ghi chi tiết** vào bảng này và mục 2 |
| [#39](https://github.com/chauipp/board-tools-38/pull/39) | Rà soát chất lượng code, nhóm 1 (CQ-1, 2, 3, 4, 5, 7, 19, 22, 24, 30) | `8c632c2` + commit tracker | `main` | ✅ **Đã merge** `a0b5c93` | — (CI `main` xanh, run 47082166754). Chưa kiểm tay |
| [#40](https://github.com/chauipp/board-tools-38/pull/40) | Rà soát chất lượng code, nhóm 2 (CQ-6, 8, 10, 20) | `1a15833` + commit tracker | `fix/code-review-quick-wins` (#39) | ✅ Đã merge `5ccd114` **vào `fix/code-review-quick-wins`, không vào `main`** | Base chưa đổi sang `main` trước khi merge; code chưa có trên `main` (xem Hiện trạng) |
| [#41](https://github.com/chauipp/board-tools-38/pull/41) | Rà soát chất lượng code, nhóm 3 (CQ-35, 42, 43) | `17db33b` + commit tracker | `fix/code-review-group-2` (#40) | ✅ Đã merge `0dab1c3` **vào `fix/code-review-group-2`, không vào `main`** | Base chưa đổi sang `main` trước khi merge; code chưa có trên `main` (xem Hiện trạng) |
| [#42](https://github.com/chauipp/board-tools-38/pull/42) | Rà soát chất lượng code, nhóm 4 (CQ-11, 12, 14, 16) | `4c703a3` + commit tracker | `fix/code-review-group-3` (#41) | ✅ Đã merge `ef3a62a` **vào `fix/code-review-group-3`, không vào `main`** | Base chưa đổi sang `main` trước khi merge; code chưa có trên `main` (xem Hiện trạng) |
| [#43](https://github.com/chauipp/board-tools-38/pull/43) | Rà soát chất lượng code, nhóm 2–5 vào `main` (nhóm 5: CQ-13) | `99a1601` + commit tracker | `main` | 🔄 Mở | Mang theo nhóm 2–4 (#40–#42 đã merge vào nhánh base, không vào `main`); chưa kiểm tay |
| [#44](https://github.com/chauipp/board-tools-38/pull/44) | Rà soát chất lượng code, nhóm 6 (CQ-9, 25, 26, 27, 28, 29, 31, 32, 33, 34) | `933463f` + commit tracker | `fix/code-review-group-5` (#43) | 🔄 Mở | #43 merge trước, rồi **đổi base sang `main`** trước khi merge; chưa kiểm tay |
| [#45](https://github.com/chauipp/board-tools-38/pull/45) | Rà soát chất lượng code, nhóm 7 (CQ-17, 18, 21, 36, 39, 40) | `991e562` + commit tracker | `fix/code-review-group-6` (#44) | 🔄 Mở | #43 rồi #44 merge trước, rồi **đổi base sang `main`** trước khi merge; chưa kiểm tay |
| [#46](https://github.com/chauipp/board-tools-38/pull/46) | Rà soát chất lượng code, nhóm 8 (CQ-15, 23, 37, 38, 41) | `508f7c7` + commit tracker | `fix/code-review-group-7` (#45) | 🔄 Mở | #43, #44, #45 merge trước, rồi **đổi base sang `main`** trước khi merge; chưa kiểm tay |

Ghi chú:
- **Đã đóng:** [#3](https://github.com/chauipp/board-tools-38/pull/3) `codex/project-refactor`, theo quyết định chủ dự án. Nhánh vẫn giữ.
- **Kết quả chính:** `IdeaMap.jsx` từ 5.905 xuống 395 dòng (trên `main` từ #10). `server/index.js` từ 782 xuống 41 dòng (đã vào `main`).
- **Cách merge đang dùng:** merge commit, không squash, **không xoá nhánh nguồn**. #7 đã đổi base sang `main`. Repo đang tắt "Automatically delete head branches".

## 2. Lịch sử merge

Mọi merge đều là merge commit và mang tên tài khoản GitHub của chủ dự án. Người thực hiện, theo nhật ký mục 8: #4–#7 Claude chạy `gh pr merge`; #8–#11, #13–#20 chủ dự án bấm trên GitHub (lệnh `gh pr merge` của Claude bị bộ kiểm quyền chặn từ #8); #12 Codex. Giờ theo múi +07.

| PR | Merge | Head | CI `main` sau merge | Ghi chú |
|---|---|---|---|---|
| #4, #6, #5 | 2026-11-28 · `96b2018`, `c780045`, `d19eb75` | `73fb0ea`, `61fd73d`, `f45cec9` | ✅ cả ba | |
| #7 | 2026-11-29 14:26 · `c143cdb` | `43f8ffa` | ✅ 46237993709 | `--match-head-commit` |
| #8 | 2026-11-29 14:52 · `89ae2e7` | `2d7c509` | ✅ 46239957760 | Cây `main` `5c95ad8` trùng cây đã `verify` |
| #9 | 2026-11-29 15:17 · `c2df206` | `c6a76ab` | ✅ 46241912571 | R5-5 giải trong `c6a76ab` |
| #10 | 2026-11-29 19:05 · `7101cd5` | `1b1863d` | ✅ 46260491257 | Hết chuỗi #4–#10 |
| #11 | 2026-11-29 19:16 · `71d96d5` | `d6201a6` | ✅ 46261409416 | D-1 |
| #12 | 2026-11-29 21:57 · `48b4f6c` | `e35364d` | ✅ 46275699524 | Cây merge `d296e52` trùng head PR (Codex) |
| #13 | 2026-11-29 22:26 · `2fc5416` | `f40ed7c` | ✅ 46278466012 | Chỉ tài liệu |
| #14 | 2026-11-29 22:52 · `70481dc` | `6820586` | ✅ 46280854601 | CI head 46280705886 |
| #15 | 2026-11-30 06:35 · `5ca16d0` | `5c84a9a` | ✅ 46324116718 | CI head 46323643767; Codex xác nhận R15-1/2/3 trước merge |
| #16 | 2026-11-30 07:06 · `c6554ca` | `f13aa3b` | ✅ 46326950358 | Chỉ tài liệu |
| #17 | 2026-11-30 07:07 · `06b6658` | `4a73226` | ✅ 46326968176 | CI head 46326220733; Codex xác nhận R15-4 trước merge |
| #18 | 2026-11-30 07:25 · `6457dae` | `4f2cd7a` | ✅ 46328841645 | Chỉ tài liệu |
| #19 | 2026-11-30 07:28 · `aba74d3` | `6027809` | ✅ 46329097911 | CI head 46328568574; Codex xác nhận P-2 trước merge |
| #20 | 2026-11-30 07:34 · `3465f0d` | `a933b4b` | ✅ 46329714708 | Chỉ tài liệu |
| #21 | 2026-11-30 (trước 10:30) · `bcee037` | `165cff8` | ✅ CI #80 | Chủ dự án bấm; kiểm tay 6 ca trên build `165cff8` trước merge |
| #22 | 2026-11-30 (trước 10:52) · `c242924` | `82d16db` | ✅ CI #82 | Chủ dự án bấm |
| #23 | 2026-11-30 (trước 11:04) · `59a5d6e` | `3252722` | ✅ CI #84 | Chủ dự án bấm; CI head #83 xanh; chưa kiểm tay |
| #24 | 2026-11-30 (trước 11:11) · `d56049b` | `f4d38c7` | CI #86 đang chạy lúc ghi | Chỉ tài liệu; chủ dự án bấm |
| #39 | 2026-12-03 17:03 · `a0b5c93` | `e9c37ac` | ✅ 47082166754 | Chủ dự án bấm (`sansanhatecode`) |
| #40 | 2026-12-03 17:03 · `5ccd114` | `ab2e0d8` | — | Vào `fix/code-review-quick-wins`, **không vào `main`** |
| #41 | 2026-12-03 17:03 · `0dab1c3` | `d7eb7e7` | — | Vào `fix/code-review-group-2`, **không vào `main`** |
| #42 | 2026-12-03 17:04 · `ef3a62a` | `35acc5f` | — | Vào `fix/code-review-group-3`, **không vào `main`** |

Quy trình mỗi lần merge:
1. Kiểm head, CI, mergeable trên GitHub.
2. Gộp thử trong worktree tạm và chạy `npm run verify`.
3. Merge bằng merge commit, đúng head đã kiểm.
4. Đợi CI trên `main` xanh.
5. Ghi nhật ký.

Bàn giao của Codex cho #7 (R5-1, R5-2, R5-3 kèm tiêu chí đóng) đã xong hết: R5-1 `d344c0c`, R5-2 `bd07854`, R5-3 qua #12. Nguyên văn: `git show e35364d:docs/refactor-tracking.md`, mục 2.1.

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
| 5.1 | `lib/api.js` có `request()`, 27 test | #6 | ✅ (P-1 đóng ở #14) |
| 2.1–2.7 | Tách phần stateless, save-queue, history, useBoardStore, camera, drag helper, hook theo miền | #7 (+ #12 cho Undo/Redo) | ✅ Trên `main` |
| 2.8 | Tách JSX thành component | #7 | ✅ (P-2 đóng qua #19) |
| 2.9 | Dọn cuối, lazy chunk; IdeaMap < 400 dòng | #7 + #10 | ✅ Trên `main`, 391 dòng (đối chiếu #21). L-2 đóng ở #14 |
| 3.1–3.2 | Tách `lib/game-design.js`, panel game-design | #8 | ✅ Trên `main` tại `89ae2e7` |
| 3.3 | i18n panel game-design (~260 chuỗi) | — | 🔄 Làm `6b28bbd` (nhánh `feat/3.3-i18n-game-design`, chưa push): 377 chuỗi, en dịch đủ; chữ `vi` và file xuất không đổi (quyết định chủ dự án 11:15) |
| 6.1 | `shared/` | #9 | ✅ Trên `main` tại `c2df206` |
| 7.1–7.2 | ESLint, tài liệu | #9 | ✅ Trên `main` tại `c2df206` |

Ngoài phạm vi plan (cần chủ dự án quyết riêng):
- ảnh base64 trong document board;
- `board:update` phát toàn bộ board;
- chuyển sang Pointer Events;
- chuyển sang TypeScript.

### 3.1 Việc còn lại sau chuỗi refactor (ghi 2026-11-30 07:47, Claude, theo yêu cầu chủ dự án)

Khi #21 merge, mọi task trong plan đều ✅ trừ 3.3, và mọi phát hiện review đều đóng trừ M-2. Không còn PR nào được lên kế hoạch. Các việc dưới đây chỉ thành PR khi chủ dự án quyết; chưa ai bắt đầu việc nào.

**A. Chờ chủ dự án quyết**

| Việc | Câu hỏi cần trả lời | Lựa chọn | Nếu làm |
|---|---|---|---|
| M-2 (P3) | Board trống ghi "Nhấp đúp vào khoảng trống để tạo ý tưởng" nhưng nháy đúp không làm gì (`components/board/BoardHints.jsx`) | (a) sửa câu gợi ý cho khớp cách tạo thẻ hiện có; (b) thêm tính năng nháy đúp vào khoảng trống để tạo thẻ | 1 PR nhỏ. (a) chỉ đổi chữ (và bản dịch); (b) thêm thao tác mới, cần test smoke |
| Task 3.3 | i18n panel game-design (~260 chuỗi) | 1. Có dịch file xuất Markdown/JSON không? 2. Nhãn tiếng Anh xen kẽ (Game Brief, Balance, Handoff…) giữ hay dịch? 3. Có đổi chữ bản `vi` không? | 1 PR lớn; phải giữ luật plan "không đổi chữ trên UI" trừ khi chủ dự án cho phép |
| Ảnh base64 trong board | Có chuyển ảnh trong thẻ sang kho file như PDF không | Làm / không | PR lớn, đụng dữ liệu cũ (cần chuyển đổi các board đã có ảnh) |
| `board:update` gửi cả board | Có đổi sang gửi phần thay đổi không | Làm / không | PR lớn, đụng hàng đợi lưu và ghép (`save-queue.js`, `rebase.js`, `useLiveSync.js`) |
| Pointer Events | Có chuyển chuột/chạm sang Pointer Events không | Làm / không | PR lớn, đụng mọi cử chỉ kéo |
| TypeScript | Có chuyển sang TypeScript không | Làm / không | Nhiều PR; thêm dependency (trái luật plan nếu không có quyết định riêng) |

**B. Dọn máy (cần chủ dự án đồng ý, không có PR)**
- Xoá 8 worktree cũ ở mục 7 (7 trong `.claude/worktrees/`, 1 ở `/private/tmp/board-tools-pr9-r55`), tất cả thuộc PR đã merge. `r3-trial` có 10 file sửa tay đã lỗi thời.
- Nhánh trên GitHub: 26 nhánh, không nhánh nào bị xoá sau merge (repo tắt "Automatically delete head branches", mục 1). Xoá hay giữ là quyết định của chủ dự án.
- Dev server `server-manual-test` + `client` vẫn chạy trên DB thử nghiệm riêng; tắt khi không cần.

**Lượt 11:15 (chủ dự án: "sửa hết 1 lượt"):** A và B đều được làm. Mỗi việc một nhánh từ `origin/main` `d56049b` (3.3 từ nhánh M-2). Code do Claude (M-2, TypeScript, dọn máy) và bốn subagent Claude trong worktree riêng (3.3, ảnh, diff, Pointer Events) viết; Claude chạy lại `verify` trên từng nhánh.

| Việc | Nhánh · commit | Tóm tắt | Kiểm | Cần kiểm tay / chủ dự án xem |
|---|---|---|---|---|
| M-2 | `fix/m2-empty-board-hint` · `ae73682` | Gợi ý board trống: "Bấm nút Thêm ý tưởng (phím N) rồi bấm lên bảng…" (+en) | Smoke `board` thêm ca M-2: đỏ với câu cũ, xanh sau sửa | — |
| 3.3 | `feat/3.3-i18n-game-design` · `6b28bbd` | 27 file panel/section dùng Lingui; nhãn qua `components/game-design/labels.js` (`msg` lười); lib game-design không đổi; +377 chuỗi | Smoke `game-design-panels` chạy cả `en`; test đơn vị: msgid khớp chuỗi lib, lib không import Lingui | Câu chữ tiếng Anh tự chọn (vd "Mốc"); `balanceText()` dò lỗi Balance bằng regex |
| TypeScript bước 1 | `feat/typescript-checkjs` · `1eed05e` | `typescript` devDep; `client/tsconfig.json` (strict, chỉ file có `// @ts-check`); `npm run typecheck:client` trong `verify`; JSDoc cho `shared/*` và `multi-click.js` | Cố ý gây lỗi kiểu → `tsc` exit 2 | Bước sau: thêm `@ts-check` dần (save-queue 184 lỗi), rồi đổi đuôi .ts |
| Pointer Events | `feat/pointer-events` · `5c5006a` | `startDrag`, `useInk` và mọi `onMouseDown` sang pointer; capture cho pen/touch; `pointercancel`; bỏ ngón thứ hai; `touch-action: none` | Smoke mới `pointer-input`; +3 test `drag-session` | Kiểm trên máy cảm ứng/bút; Firefox: focus công cụ chữ; hợp âm nút chuột không còn tạo cử chỉ |
| Ảnh ra kho file | `feat/card-images-file-storage` · `147f258` | Ảnh qua `POST /api/boards/:id/files?kind=image`, thẻ chỉ giữ `imageFile`; PUT/restore đổi base64 thành file; `npm run migrate:images` (chạy thử mặc định, `-- --go` để ghi) | +20 test server, +3 client, smoke mới `card-images` | Chạy migrate trên bản sao DB+R2; hạn mức 8GB/500MB, 120 ảnh/giờ; snapshot vẫn giữ base64 |
| `board:update` gửi diff | `feat/board-update-diff` · `8924201` | `shared/board-diff.js`; server cache trạng thái phát gần nhất (32 board/96MB) và gửi diff, thiếu thì gửi cả board; client `remote-mirror.js` dựng lại gói đầy đủ, lệch bản thì GET lại | +30 test; smoke `concurrent-nudge` thêm ca diff và ca lệch bản | Kiểm tay hai tài khoản (9 ca trong báo cáo subagent); giả định một tiến trình server |

Dọn máy (11:30, Claude): 8 worktree cũ ở mục 7 không còn trên máy này; xoá 27 nhánh GitHub đã merge vào `main` (giữ `codex/project-refactor` chưa merge; SHA từng nhánh ở dòng nhật ký 11:30 để khôi phục); xoá image `mongo:7`; không có dev server nào chạy.

**C. Chưa kiểm tay (không chặn, chỉ có test tự động)**
- Danh sách "Chưa kiểm" ở mục 6, cộng R4-5 (a), (c) và luồng mất ACK của R5-7(a). Làm khi có thời gian hoặc trước một bản phát hành.

**D. Cách làm đã thống nhất trong chuỗi #15–#21 (để agent sau làm theo)**
- Chủ dự án tự bấm merge trên GitHub; Claude không chạy `gh pr merge`.
- Mỗi lần sửa có test đỏ trước sửa và xanh sau sửa, chạy `npm run verify` trước khi bàn giao; Codex review trước khi merge.
- Khi một PR tài liệu chưa merge mà cần mở PR code mới, tách nhánh từ PR tài liệu đó để tracker không xung đột, và ghi rõ thứ tự merge.
- Không mở PR tài liệu riêng chỉ để ghi nhận một lần merge tài liệu; gộp vào commit tracker của việc kế tiếp.
- Mốc giờ trong tracker lấy từ đồng hồ máy ngay lúc ghi (bài học dòng 07:10, xem nhật ký 07:19 và 07:22).
- Dòng review của agent khác chưa commit thì commit nguyên văn, không sửa.

## 4. Phát hiện review và lỗi

Nguồn:
- **Codex** là reviewer của cả 3 vòng review (chủ dự án xác nhận 2026-11-28).
- **Claude** là tác giả các PR refactor.

Từ nay mỗi dòng ghi rõ `Claude` / `Codex` / `Chủ dự án`.

### 4.1 Đang mở

Chi tiết cách sửa nằm trong commit message; bằng chứng test ở mục 5, kiểm tay ở mục 6.

| Mã | PR | Mức | Nguồn | Vấn đề | Tiêu chí đóng | Trạng thái |
|---|---|---|---|---|---|---|
| M-2 | — (có sẵn) | P3 | Claude (kiểm tay) | Board trống ghi "Nhấp đúp vào khoảng trống để tạo ý tưởng", nhưng không có code tạo thẻ bằng nháy đúp (`components/board/BoardHints.jsx`). | Sửa gợi ý hoặc thêm tính năng. | ✅ **Đóng**: `ae73682`, merge qua [#25](https://github.com/chauipp/board-tools-38/pull/25) (`462c812`). Chủ dự án chọn sửa câu gợi ý (11:15). **Claude sửa `ae73682`** (nhánh `fix/m2-empty-board-hint`, chưa push): gợi ý chỉ tới nút Thêm ý tưởng (N); smoke `board` đỏ với câu cũ, xanh sau sửa |
| R21-5 | #21 (có sẵn) | P3 | Claude (review #21 lần hai) | `GameDesignFlowPanel` (dòng 56) và `GameDesignBalancePanel` (dòng 11) còn đúng mẫu của R21-1: effect nạp lại form theo `nodes` rồi `setDirty(false)`, nên board đổi (kể cả gói của người khác) xoá phần đang sửa dở. #21 chỉ sửa `GameDesignPanel`. Suy ra từ đọc code, chưa tái hiện. | Hai panel không nạp lại khi đang sửa dở; có kiểm chứng. Nên làm cùng cách với R21-4. | ✅ **Đóng**: `2e09079`, merge qua [#23](https://github.com/chauipp/board-tools-38/pull/23) (`59a5d6e`). **Claude sửa `2e09079` (nhánh `fix/r21-5-panel-reload` từ `main` `c242924`):** hai panel không nạp lại khi đang sửa dở; Lưu dùng `mergeEditedKeys` (`lib/game-design-form.js`) chỉ ghi khoá mình đã sửa (playerLoop / progressionMap; metrics / curves), cùng khoá thì người lưu sau thắng. +3 test đơn vị; smoke `game-design-panels` thêm ca R21-5: đỏ khi bỏ bản sửa của từng panel, xanh sau sửa. `verify` đạt. Chưa kiểm tay. |
| R28-1 | #28 | P2 | Claude (review #28, đọc code) | Chốt "bỏ qua ngón thứ hai" (`lib/useViewportInput.js`, `handleSecondaryPointerDownCapture`) chỉ xét `isPrimary`, mà mỗi loại con trỏ có con trỏ chính riêng. Bút đang vẽ + lòng bàn tay chạm (hoặc chuột + ngón tay): `useInk.handleMouseDown` chạy lần hai, đặt lại `ptsRef`/`activeRef` và ghi đè `cleanupRef` mà không gọi cleanup cũ → nét bị trộn; với `startDrag`, chạm nền giữa lúc kéo thẻ mở một lượt quét chọn rồi `clearSelection()`. Chưa tái hiện trên máy thật. | Chỉ một `pointerId` được hoạt động mỗi lúc, bất kể loại; có smoke bút + chạm. | ✅ **Đóng**: `6a1a46a` + `75b8a4e`, merge qua [#28](https://github.com/chauipp/board-tools-38/pull/28) (`b57ffb1`). **Claude sửa `6a1a46a`** (nhánh `feat/pointer-events`, rebase lên `main` `7e77e7c`): nhớ pointerId đang giữ, bất kể loại; con trỏ khác chạm xuống khi nó chưa nhấc bị chặn ở pha bắt của `.shell`; nhả khi pointerup/pointercancel/blur. Smoke `pointer-input` thêm 2 ca (bút + lòng bàn tay isPrimary; chuột kéo thẻ + ngón tay chạm nền): ca bút đỏ với code cũ (bề ngang nét 1320 thay vì 120), xanh sau sửa; ca chuột + ngón tay chưa thử đỏ riêng. Chờ review lại. **Claude review lại 13:52: đạt** (đọc diff, smoke `pointer-input` đạt (đủ 2 ca mới) khi chạy lại) **Sửa thêm `75b8a4e`** (chủ dự án chọn, theo điểm nhỏ của lần review lại): con trỏ đang giữ di chuyển với `buttons` = 0 thì bỏ chốt (pointerup bị nuốt). Smoke `pointer-input` thêm ca 8: đỏ khi bỏ listener mới, xanh sau sửa. |
| R29-1 | #29 | P1 | Claude (review #29, đọc code) | `server/inline-images.js` `convertInlineImages`: `needsBytes = !row \|\| row.orphanedAt`. Dòng sổ đã ghi nhưng chưa có bytes (tiến trình bị ngắt giữa `recordUpload` và `storeBuffer`, hoặc `forgetUpload` lỗi và bị nuốt) được coi là "đã lưu": lần chạy lại `migrate:images -- --go` hay cú PUT kế tiếp bỏ base64 khỏi board và trỏ tới file không tồn tại → mất ảnh. Chưa có test (kho giả không có dòng sổ thiếu bytes). | Chạy lại sau khi bị ngắt giữa chừng vẫn ghi bytes; có test. | ✅ **Đóng**: `57b1925` (sau rebase `bca9df6`), merge qua [#29](https://github.com/chauipp/board-tools-38/pull/29) (`029aa39`). **Claude sửa `57b1925`** (nhánh `feat/card-images-file-storage`, rebase lên `7e77e7c`): luôn ghi bytes khi đổi base64, kể cả khi dòng sổ đã có (ghi đè cùng key là vô hại). +1 test (dòng sổ không bytes); đỏ với code cũ, xanh sau sửa. Chờ review lại. **Claude review lại 13:52: đạt** (đọc diff, 25 test `inline-images` + `board-images` đạt khi chạy lại) |
| R29-2 | #29 | P2 | Claude (review #29, đọc code) | `server/routes/boards.js` PUT: board còn ảnh base64 thì mọi cú lưu đều chạy đổi ảnh với hạn mức người lưu. Người đã hết 500MB (hoặc kho đầy) nhận 507 cho mọi cú lưu, kể cả chỉ sửa chữ; data URL không đổi được (định dạng ngoài `IMAGE_MIME_EXT`, base64 hỏng) nhận 400 cho mọi cú lưu. Migration bỏ qua loại sau nên không gỡ được. | Board cũ vẫn lưu được khi không đổi được ảnh; có test. | ✅ **Đóng**: `57b1925` (sau rebase `bca9df6`), merge qua [#29](https://github.com/chauipp/board-tools-38/pull/29) (`029aa39`). **Claude sửa `57b1925`**: PUT tách base64 MỚI (phải đổi được, không thì 400/413/507 như trước) khỏi base64 CŨ (đúng chuỗi đã có trong board: cố đổi, không được thì giữ nguyên và vẫn lưu). `convertInlineImages` thêm tuỳ chọn `select`. +1 test đơn vị, +3 test route; hai ca R29-2 đỏ với code cũ, xanh sau sửa. Chờ review lại. **Claude review lại 13:52: đạt** (đọc diff, 25 test `inline-images` + `board-images` đạt khi chạy lại) |
| R30-1 | #30 | P2 | Claude (review #30, đọc code; subagent chạy script lặp 200 GET/200ms) | `client/src/lib/remote-mirror.js` `resync()`: GET thành công nhưng không lấp được khoảng lệch thì `drain()` → "gap" → `resync()` ngay, không giãn cách và không giới hạn (chỉ GET lỗi mới đếm `failures`). Client tải cả board liên tục cho tới khi có người lưu tiếp. Điều kiện kích hoạt hẹp (restore snapshot đua với một PUT). | Resync không lấp được lệch thì giãn cách hoặc dừng; có test. | ✅ **Đóng**: `479225f` (sau rebase `7165c74`), merge qua [#30](https://github.com/chauipp/board-tools-38/pull/30) (`e966f58`). **Claude sửa `479225f`** (nhánh `feat/board-update-diff`, rebase lên `7e77e7c`): tải lại xong mà vẫn lệch thì hẹn giờ (`RESYNC_RETRY_MS`) và đếm vào `failures`; quá `MAX_RESYNC_RETRIES` thì bỏ gói đang chờ. +1 test: code cũ treo (vòng tải lại không dứt), code mới 5 lần tải rồi dừng. Chờ review lại. **Claude review lại 13:52: đạt** (đọc diff, 12 test `remote-mirror` đạt khi chạy lại) |

### 4.2 Đã đóng

| Mã | PR | Vấn đề | Sửa (commit) | Kiểm chứng |
|---|---|---|---|---|
| M-5 | #22 | Bản build (`vite build`) hiện mã thông điệp Lingui thô thay cho chữ: hộp thoại "+ Board mới" (`x1E_Kt`, `TQgXxe`, `nfbk9R`, `sw7SSX`, `OPLroL`, `Fg5ABX`…) và nút đầu thanh game-design (hiện là `MRVNHK`, CSS viết hoa). Các chuỗi này không có trong `client/src/locales/{vi,en}/messages.po` (ví dụ "Khởi tạo từ template": 0 kết quả), tức chưa chạy `npm run i18n:extract` sau khi thêm. Bản dev không lộ vì macro giữ chữ gốc. `BoardList.jsx` và `locales/` không đổi trong #21. Chưa đếm còn bao nhiêu chuỗi thiếu, chưa xem bản đang triển khai. | `b871593` (#22) · P2 · nguồn: Claude (kiểm tay #21). +32 chuỗi, −1 (`Email`), 32 bản dịch `en`; `client/i18n-check.mjs` trong `verify` | `i18n:check` đỏ với catalog cũ, xanh sau sửa; `verify` đạt; review không có phát hiện; merge `c242924`. Chưa xem bản đang triển khai |
| R21-4 | #21 (`dd2de2e`) | `GameDesignPanel`: sau bản sửa R21-1, form đang sửa dở không nạp lại, nhưng `save()` vẫn ghi `title`, `desc` và toàn bộ `design` từ state của form. Người khác đổi tên hoặc sửa thiết kế của **cùng thẻ** trong lúc đó thì cú Lưu của mình ghi đè bằng giá trị cũ, không báo gì (cùng loại với R3-3). Trước `dd2de2e` không có đường này vì form luôn nạp lại. Tái hiện bằng jsdom trên `95d6a40`: thẻ `A`/goal `g0`, gõ Tóm tắt, peer đổi thành `PEER TITLE`/`peer goal`, bấm Lưu → `onSave` nhận `title: A`, `goal: g0`. | `364e494` (#21) · P2 · nguồn: Claude. Lưu chỉ ghi trường mình đã sửa (`lib/game-design-form.js`) | +5 test (2 đỏ với logic cũ); `verify` đạt; kiểm tay hai tài khoản trên build `165cff8` (mục 6): server giữ tên và goal của editor cùng Tóm tắt của owner |
| R21-3 | #21 | Tắt lint quá rộng và ghi chú sai trong `9f36292`: (a) `useBoardKeyboard`, `Calculator` tắt `exhaustive-deps` cả mảng deps của listener phím; (b) `useNodeMedia` ghi "chỉ đọc ref" nhưng closure lúc mount còn giữ `t`, `store`; (c) `useEdgeLayerHandlers` ghi controller cố định suốt đời IdeaMap, thực tế đổi theo `profile`; (d) bảng PR dòng #19 còn ghi CI "còn chạy", #21 đứng trước #20, #19. | `dd2de2e` (#21) · P3 · nguồn: Claude. Listener gắn một lần qua ref; sửa ghi chú, bảng PR | Lint 0 cảnh báo; `verify` đạt; kiểm tay phím tắt board (mục 6). Chưa kiểm tay: dán ảnh, Ctrl+Z trang Bàn tính |
| R21-2 | #21 (có sẵn) | `GameDesignImpactPanel`: thẻ chọn trong ô select bị đặt lại về `initialCardId`/thẻ đầu mỗi khi `board.nodes` đổi. Suy ra từ đọc code, chưa tái hiện trên app. | `dd2de2e` (#21) · P3 · nguồn: Claude. Giữ `pickedId`, chỉ theo `initialCardId` | `verify` đạt; kiểm tay hai tài khoản (mục 6): giữ Stamina khi board đổi, rơi về thẻ đầu khi Stamina bị xoá |
| R21-1 | #21 (có sẵn) | `GameDesignPanel`: effect nạp form theo `nodes` (mảng mới sau mỗi lần board đổi), nên gói `board:update` của người khác xoá chữ đang gõ; ghi chú tắt lint của `9f36292` nói ngược lại. Suy ra từ đọc code, chưa tái hiện trên app. | `dd2de2e` (#21) · P3 · nguồn: Claude. Không nạp lại form khi đang sửa dở cùng thẻ | `verify` đạt; kiểm tay hai tài khoản (mục 6): form giữ chữ đang gõ khi editor nhích thẻ |
| L-1 | #10 | Cảnh báo `exhaustive-deps` tăng từ 36 lên 41 (deps không đổi). | `9f36292`, `dd2de2e` (#21) · P3 · nguồn: Claude. 41 → 0 cảnh báo; còn 7 dòng tắt lint có lý do | Lint 0 cảnh báo; `verify` đạt; Codex và Claude review #21; merge `bcee037` |
| P-2 | #7 → #19 | Task 2.8 chưa đo React Profiler. Đo ra: kéo một thẻ trên board 120 thẻ làm cả 120 thẻ render lại ở mỗi lượt (`onDesign={() => …}` viết thẳng trong JSX làm `memo(IdeaCard)` vô dụng; có từ `af04a68`, trước refactor). | `5276bf0` (#19) · P3 · nguồn: Codex. Truyền setter ổn định, `IdeaCard` gọi `onDesign(node.id)` | Đo tay trên app dev (mục 6): 720 → 4 lượt `IdeaCard` cho một cú kéo. Smoke `board` đếm render qua hook DevTools: đỏ trước sửa, xanh sau. Codex đếm trong smoke jsdom 120 thẻ: 240 → 2 lượt; `verify` đạt |
| R15-4 | #15 → #17 | Lần gửi lại qua `prepare` trả object mới cùng nội dung được gộp vào mục cũ, nhưng `noteApplied` chỉ bỏ bản nháp gác theo tham chiếu: khi gói peer xác nhận PUT đầu, client gửi thừa một PUT (dữ liệu đúng). | `bc1906e` (#17) · P3 · nguồn: Codex. Gộp xong thì mục trỏ sang bản vừa gửi (`last.board = next`) | Test `prepare: structuredClone` đỏ trên `5ca16d0` (3 PUT), xanh trên `bc1906e` (2 PUT, một MINE/2 ở x=99). Kèm test R15-3 với `arrangeLockedTrees` thật: đỏ trên `44631f8`, xanh sau. Codex xác nhận cả hai trên `4a73226`; `verify` đạt |
| R15-1 | #15 | Danh sách cú lưu chưa rõ kết quả ở client (`unknown`) bị cắt 20 mục; sau 20 lần thử lại lỗi trước khi tới server, client quên mã PUT đầu đã ghi và tạo thêm MINE/3. P2, chặn merge lúc tìm ra. | `89cf5fb` (#15) · P2 · nguồn: Codex. Bỏ giới hạn; lần tự gửi lại cùng nội dung, nền, mốc với cú lỗi trước thì thêm mã vào mục đó (`saveIds`) | Test 22 vòng `failNext` + `fireTimers`: đỏ trên `59dca01`, xanh trên `89cf5fb`; Codex xác nhận trên `44631f8`; `verify` đạt |
| R15-2 | #15 | So nội dung bằng `JSON.stringify` nên khác thứ tự key bị coi là khác thẻ. | `89cf5fb` (#15) · P3 · nguồn: Codex. `sameContent`: object không phụ thuộc thứ tự key, mảng giữ thứ tự, khoá `undefined` coi như không có | Test thứ tự `title,y,id,x` đỏ trên `59dca01`, xanh sau sửa; đối chứng thứ tự mảng; +1 test đơn vị; Codex xác nhận trên `44631f8` |
| R15-3 | #15 | Gộp lần gửi lại theo bản nháp đầu vào dù `prepare` đã xếp lại cây; mã PUT đầu xác nhận nhầm bố cục của PUT sau (y=110 thay vì 190). | `369caa4` (#15) · P2 · nguồn: Codex. Chỉ gộp khi bản thực gửi sau `prepare` có cùng nội dung (`sameContent` hoặc cùng tham chiếu); mục đã gộp giữ `board` cũ | Test `prepare` giả 110 → 190 đỏ trên `44631f8`, xanh trên `369caa4`; Codex chạy ca `arrangeLockedTrees` thật: đỏ trên `44631f8`, xanh trên `5c84a9a`. Nhánh còn lại tách thành R15-4 |
| R4-5 | #7 → #15 | (a) Overlay kéo của peer bị dọn theo gói đang bị giữ, thẻ giật về chỗ cũ. (b) `key` thẻ theo id nên đổi id làm remount, mất chữ đang gõ. (c) Bản nháp gác sau lỗi mạng không tự gửi lại. (d) đã đóng theo R5-3 ở #12. | `be21e17`, `b0f29a1` (#15) · P3 · nguồn: Claude. (a) `handleBoardUpdate` dọn theo board đang hiện. (b) `lib/card-keys.js`. (c) `armRetry` nhịp 2s, 5s, 15s, 30s; tắt khi rời board (`setAutoRetry`) | (a) +2 test; (b) +5 test và kiểm tay hai tài khoản (mục 6); (c) +6 test, 3 đỏ khi bỏ `armRetry`. (a), (c) chưa kiểm tay |
| R5-7(a) | #7 → #15 | Phòng lưu hơn 20 lần trong lúc client mất ACK thì client không nhận ra lần ghi của mình, tạo trùng thẻ. | `be21e17`, `b0f29a1` (#15) · P3 · nguồn: Claude. Server lưu `recentSaveAt` và trả `recentSaveFrom`; client chỉ đoán "đã lưu" bằng so nội dung (`assumeApplied`) với cú lỗi ngoài cửa sổ mã. Giới hạn chấp nhận, có test: cú chưa tới server mà peer tạo thẻ y hệt cùng id trong lúc phòng lưu hơn 20 lần | +5 test client, +2 test server; kiểm `recentSaveFrom` trên MongoDB thật (mục 6). Chưa kiểm tay luồng mất ACK |
| P-3 | #14 | README: client không import `shared/board-fields.js`; `source-checks` không nằm ở `scenarios/`. | `8763f95` (#14) · P3 · nguồn: Claude | README khớp code (review 22:40); `verify` đạt |
| L-2 | #14 | Bảy hook còn `depsRef` + `bind` không ai gọi, tham số `theme` thừa, 8 import thừa trong `IdeaMap.jsx`. | `8763f95`, `18e2966` (#14) · P3 · nguồn: Claude | Lint 0 lỗi / 41 cảnh báo; `IdeaMap.jsx` 387 dòng; `verify` đạt |
| P-1 | #14 | `uploadPdfFile` chưa đi qua `api.js` (task 5.1). | `8763f95`, `18e2966` (#14) · P3 · nguồn: Codex | +3 test `api.test.js` đỏ trước; kiểm tay PDF thật 201 và PDF 31MB báo giới hạn (mục 6) |
| M-3 | #14 | Cửa sổ ~1024px: panel trong `edit-dock` tràn, che nút Khôi phục và nút Nhập vào bản đồ. | `8763f95`, `18e2966` (#14) · P3 · nguồn: Claude | Kiểm tay 1024px và 500px (mục 6) |
| M-4 | #14 | Ô sửa thẻ hiện tên của lần sửa trước ở khung hình đầu. | `8763f95`, `6820586` (#14) · P3 · nguồn: Claude | +4 test jsdom `useCardEditForm.test.js` (2 đỏ trên logic cũ; ca giữ bản nháp đỏ trên bản thử sai); kiểm tay (mục 6) |
| R12-1 | #12 | Peer sửa thẻ trên server trước khi tab tạo thẻ nhận socket. Tab bấm Undo, PUT nhận 409, rebase lọc thẻ theo id và retry xoá cả thẻ peer vừa sửa. | `c586678`, `993d986` · P1 · nguồn: Codex | Undo gặp 409 giữ tên peer và dây 1→2 trong payload retry. |
| R12-2 | #12 | Tạo thẻ, peer xoá, Undo không đổi board, Redo dựng lại thẻ do future giữ nguyên bước tạo ban đầu. | `c586678`, `993d986`, `4102bc3` · P1 · nguồn: Codex | Redo sau Undo không có hiệu lực giữ nguyên thẻ peer đã xoá; test cả Undo một phần. |
| R12-3 | #12 | Restore đọc counter 16; PUT khác nâng lên 17 trước lúc restore ghi; findByIdAndUpdate theo id ghi lại 16. | `c586678` · P1 · nguồn: Codex | Test route xen PUT giữa lúc đọc và restore: DB, HTTP và socket đều giữ bộ đếm 17. |
| R12-4 | #12 | Không cần peer: xoá phần tử đầu của [1,2], Undo trả [2,1] do list.push. Nét vẽ có thể đổi thứ tự chồng lớp. | `c586678`, `993d986` · P2 · nguồn: Codex | Test Undo sau 409 vẫn lưu thứ tự [1,2], giữ sửa đổi trên thẻ 2. |
| R12-5 | #12 | Một thẻ xuất hiện hai lần dưới hai ID sau Undo và retry. | `993d986` · P2 · nguồn: Claude | Hai test rút từ giả lập xác nhận một thẻ, đúng ID, giữ dây và phần sửa tiếp. |
| R12-6 | #12 | Peer sửa tên thẻ tạo cuối; giữ PUT Undo đầu, bấm Undo liên tiếp rồi thả PUT để gặp 409. 20 bước: server giữ thẻ peer; 21 bước: server trả nodes rỗng. saveNow cắt guards ở 20 trong khi history cho 50 bước. | `4102bc3` · P1 · nguồn: Codex | Test 20/21 Undo và đối chứng 50 bước: thẻ peer sửa vẫn còn. |
| R12-7 | #12 | Local đổi (title A,x0) thành (B,10); peer trả title về A giữ x10. Undo gặp 409, DB thành (A,0); Redo ghi (B,10), đè tên peer. guardChanges báo skip theo ID cho thêm/xoá, chưa ghi phần trường thực sự được hoàn tác. | `4102bc3` · P1 · nguồn: Codex | Sau Undo gặp 409, Redo trả A, x=10 và giữ tên peer. |
| R12-8 | #12 | Thẻ 1 được đổi tên qua hai bước A→B→C đã lưu. Peer chỉ dời thẻ 2 đến x=42. Giữ PUT đầu, Undo hai bước trên thẻ 1 trước khi nhận 409, rồi thả PUT. Ba payload lần lượt B,B,C; server cuối C, cần A. guardChanges xét bước B→A trên server C, bỏ qua kết quả C→B của bước liền trước. | `aa7d3cf` · P1 · nguồn: Codex | Hai Undo trả A, hai Redo trả B rồi C; test thêm PUT đã lưu nhưng mất phản hồi. |
| R12-9 | #12 | Thẻ 1 tên A. Giữ PUT đổi A→B, Undo ngay về A. Peer chỉ dời thẻ 2 tới x=99. Thả PUT: 409, retry, lưu Undo. Sau khi hàng đợi rỗng, bấm Redo. Payload lần lượt B,B,A,A; DB cuối A, cần B. fx.fields của Undo đã đánh dấu bỏ title. | `2db03fb` · P2 · nguồn: Codex | Giữ PUT đổi tên đang bay; Redo lưu B, thẻ peer vẫn x=99. |
| R12-10 | #12 | (a) Thẻ mình tạo bị cấp lại id ở cú PUT đang bay (409), nhưng bản đồ đổi id không tới lịch sử khi màn hình hiện một bản chờ mới hơn: `rebaseChain` chỉ trả plan của bản cuối. (b) Thẻ tạo rồi xoá trước khi kịp lưu vẫn nằm trong lịch sử dưới id cũ; server cấp id đó cho thẻ người kia (hoặc phép ghép của chính mình cấp nó cho thẻ khác): Undo dời, đổi tên hoặc xoá nhầm thẻ người kia. (c) Phần dựng lại (R12-5) coi "server có id X" là chính thẻ đó cả khi X chưa từng lên server. Tỉ lệ sai ngữ nghĩa trên `3ded2b1`: 2 client 219/1.000, 3 client 219/500, 40 thao tác 144/300. | `2db03fb` · P1 · nguồn: Claude | Hai test với history và queue thật xác nhận Undo khôi phục Mine và bảo toàn ID của Peer. |
| R12-11 | #12 | Sau các bản sửa vẫn còn lệch giữa thẻ trên server và mô hình một người: 2 client 10/1.000, 3 client 16/500, 40 thao tác 19/300 (đo trên `2db03fb`). Loại lệch: Undo/Redo không làm gì, làm lại một trường cũ, hoặc dựng lại một thẻ lẽ ra đã bỏ. Giả lập cấu trúc (nhân đôi thẻ, dây treo, hội tụ) vẫn 0. Chưa lần ra nguyên nhân. Giả lập nằm ở scratchpad phiên Claude (`sim5/sim-own.mjs`), chưa đưa vào repo. | `4bd4932` · P2 · nguồn: Claude | PUT B đã ghi nhưng phản hồi trễ: Undo lưu C, Redo lưu D; peer vẫn x=99. |
| R12-12 | #12 | Còn lệch hiếm giữa thẻ trên server và mô hình một người: không lỗi mạng 1/3.000 (2 client), 0/1.000 (3 client), 0/300 (5 client), 0/500 (40 thao tác); lỗi mạng 20% + mất ACK: 2 client 4/1.000, 3 client 10/1.000. Gần như toàn bộ là Undo không dựng lại được một thẻ (loại "thiếu"). Giả lập cấu trúc vẫn 0. Chưa lần nguyên nhân. | `a218a6f`, `5450314`, `e137cd8` · P2 · nguồn: Claude | Hai test phân biệt lỗi trước ghi với mất ACK sau ghi, kiểm cả server, PUT cuối và màn hình. Giả lập 3 máy với lỗi mạng và mất ACK đạt 0/3.000. CI main 46275699524 đạt. |
| R5-3 | #12 | Local và peer cùng tạo thẻ 1. Sau rebase có 1:Peer và 2:Mine. Undo thao tác tạo Mine lấy snapshot lịch sử rỗng; useBoardStore.js:217 gửi **nodes=[] với mốc mới nhất**, xóa cả Peer. | `2a26742` + chuỗi sửa R12 (`c586678` … `e137cd8`), vào `main` qua merge #12 `48b4f6c` · P1 · nguồn: Codex | Kiểm tay hai editor: Undo chỉ bỏ thẻ local đã đổi ID; Redo và tải lại giữ thẻ peer. Các test R12 ở trên bao phủ nhánh xung đột. |
| R5-5 | #9/#10 | `d344c0c` sửa `server/board-fields.js`, nhưng #9 đã dời file này sang `shared/board-fields.js`. `git merge-tree` #7 + #9 và #7 + #10 đều xung đột ở file đó (trước `d344c0c`, #9 gộp `main` sạch). Giải sai là mất `recentSaveIds` khỏi GET/409 và R5-1 quay lại. | `c6a76ab` · P2 · nguồn: Claude | Ba test server R5-1 xác nhận GET/409 trả recentSaveIds, chống ghi lặp và giới hạn 20 mã; verify sau tích hợp #10 đạt. |
| D-1 | #11 | Tracker này là "nguồn duy nhất" và ghi rằng nó thay `docs/review-pr-4-9.md` cùng master plan, nhưng chính nó chưa từng được commit (chỉ nằm chưa track trong thư mục chính, cùng bản sửa `AGENTS.md`). Merge #9 lại đưa hai file cũ đó vào `main`. | `d6201a6` · P3 · nguồn: Claude | Diff #11 đúng bốn file, CI đạt; merge vào main tại 71d96d5. |
| R5-7(b) | #12 | Undo, restore và nhập JSON có thể hạ bộ đếm ID. | `2a26742`, `c586678` · P3 · nguồn: Claude | Kiểm hai editor giữ bộ đếm 16; test restore đồng thời với PUT giữ 17. |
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

### 4.3 Rà soát chất lượng code toàn repo (2026-12-03, Claude)

Nguồn: Claude, theo yêu cầu chủ dự án. Bốn lượt rà song song (ink/sync, lib client khác, component/page, server/shared) trên `main` `16883ff`, khoảng 28,8k dòng nguồn, không tính test. Claude đọc lại code để xác nhận mọi mục mức cao. Bảy hạng mục: (1) trùng lặp, (2) hàm dài, (3) dead code, (4) magic value, (5) đặt tên, (6) xử lý lỗi, (7) lồng sâu. Mã `CQ-n` trùng số thứ tự trong báo cáo gốc (`conversation/repo-code-review/26-12-03_10-26-24.md`), nên đọc file đó để biết chi tiết cách sửa và rủi ro.

Chủ dự án chọn sửa **nhóm 1** trước (10:45): CQ-1, 2, 3, 4, 5, 7, 19 (chỉ phần `Set`), 22, 24, 30.

| Mã | Mức | Loại | Vị trí | Vấn đề | Trạng thái |
|---|---|---|---|---|---|
| CQ-1 | Cao | 6 | `server/validation/game-design.js:177` | `nodes: {}` kèm balance làm `.map` ném lỗi, nên trả 500 thay vì 400 | 🔧 Sửa `8c632c2` ([#39](https://github.com/chauipp/board-tools-38/pull/39), chờ review/merge): `Array.isArray`. Test `board-payload.test.js` CQ-1: đỏ trước, xanh sau |
| CQ-2 | Cao | 6 | `server/http.js` `asyncRoute` | Lỗi 500 không được log; ném lỗi sau khi đã trả lời thì ghi response lần hai | 🔧 Sửa `8c632c2` (#39): `console.error` (response vẫn chỉ mang câu chung); `headersSent` thì `next(e)`. 2 test `http.test.js`: đỏ trước, xanh sau |
| CQ-3 | Cao | 6 | `server/pdf-storage.js:154` | `Body.pipe(res)` không có listener `error`: stream R2 đứt giữa chừng làm sập tiến trình | 🔧 Sửa `8c632c2` (#39): `pipeToResponse` (`stream.pipeline`) trong `http.js`. Test `http.test.js` CQ-3 |
| CQ-4 | Cao | 6 | `server/realtime/presence.js:169, 181` | `selection:update` không giới hạn độ dài; `edge-draft:update` giữ nguyên payload và phát lại qua `presence:sync`/`cursor:move` | 🔧 Sửa `8c632c2` (#39): `realtime/sanitize-presence.js` (cắt theo `BOARD_LIMITS.nodes`; chỉ giữ `fromKind/fromId/x/y`). 3 test mới |
| CQ-5 | Cao | 6 | `client/src/lib/save-queue.js:705-709` | `e.code` không có `?.`: `reject(null)` làm hàng đợi kẹt ở `saving`. Lỗi trong `saved()` bị coi như lưu thất bại mà không để lại dấu vết | 🔧 Sửa `8c632c2` (#39): `e?.code`; log `console.error` khi server đã nhận cú lưu. **Giữ nguyên** nhánh lỗi (gửi lại → 409 → ghép) để hàng đợi không kẹt; không đổi sang `.then(ok, err)` như báo cáo đề xuất. 2 test `save-queue.test.js`: đỏ trước, xanh sau |
| CQ-6 | Cao | 1/4 | `client/src/lib/rebase.js:21-32, 245` | `COLLECTIONS`, `SCALARS`, `CARD_REF_SCALARS` chép tay từ `shared/board-fields.js` | 🔧 Sửa `1a15833` ([#40](https://github.com/chauipp/board-tools-38/pull/40), stack lên #39): thêm `BOARD_COLLECTIONS` vào shared, ghép cặp tường minh. Báo cáo gốc nói ghép hai mảng shared theo vị trí là được, nhưng không đúng: `drawings` lệch chỗ giữa hai mảng. Giữ thứ tự rebase đang duyệt. `SCALARS`, `CARD_REF_SCALARS` dựng từ shared. 2 test `shared-contract.test.js` là test canh, không có bản đỏ vì danh sách hiện chưa lệch |
| CQ-7 | Cao | 5 | `client/src/lib/useGameDesignBoard.js:76, 82, 91`; Reports, DevHandoff | Board trong store không có `name`/`updatedAt`: Markdown ra `# undefined`, phiên bản luôn là "unsaved" | 🔧 Sửa `8c632c2` (#39): `exportSource`, `exportFileName`, `boardExport(…, updatedAt)` trong `board-export.js`; mốc lấy từ `store.lastUpdatedAtRef`; panel Reports/Handoff nhận prop `updatedAt`. 3 test `board-export.test.js`: đỏ trước, xanh sau |
| CQ-8 | Cao | 4 | Panel và section game-design (`GameDesignBalancePanel.jsx:46-61`, `*Section.jsx`) | Trần của server viết thành literal, trong khi `shared/game-design-limits.js` đã có | 🔧 Sửa `1a15833` ([#40](https://github.com/chauipp/board-tools-38/pull/40), stack lên #39): 36 chỗ trong 15 file lấy từ shared; `ItemFields` bắt buộc truyền `maxLength`. Source-check mới trong smoke `source-checks`: đỏ trước (36 chỗ), xanh sau. Giá trị không đổi |
| CQ-9 | Cao | 1/5 | `components/board/BoardTopBar.jsx:279-313` | 9 nút panel GD chép chuỗi `setXOpen(false)` thừa; nút Playtests thiếu bước bỏ chọn dây và `title` | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): 9 nút dựng từ một mảng `designPanels` + `openDesignPanel` (bỏ chọn dây rồi mở panel). Bỏ chuỗi `setXOpen(false)` thừa vì inspector chỉ giữ một giá trị. Nút Playtests được thêm bước bỏ chọn dây và `title`. Bỏ prop thừa `setDesignEditId`, `setImpactOpen` của BoardTopBar. Smoke `game-design-panels` CQ-9: đỏ trước (Playtests thiếu title), xanh sau |
| CQ-10 | Cao | 1 | `normalize-board.js:27-45`, `game-design-form.js:18-53`, `game-design/cards.js:16-27` | Danh sách section thẻ design viết 4 lần | 🔧 Sửa `1a15833` ([#40](https://github.com/chauipp/board-tools-38/pull/40), stack lên #39): `lib/game-design/sections.js` (`DESIGN_SECTIONS`, `normalizeDesignSections`) dùng ở `normalize-board.js`, `formFromNode` và `formPayload`. `emptyDesign` là mặc định cho thẻ mới nên để riêng. 3 test `game-design-sections.test.js` là test canh, không có bản đỏ vì 3 chỗ hiện chưa lệch |
| CQ-11 | Cao | 2/5 | `client/src/lib/useInk.js:146-1059` | `handleMouseDown` khoảng 914 dòng, 6 việc | 🔧 Sửa `4c703a3` ([#42](https://github.com/chauipp/board-tools-38/pull/42), stack lên #41): file mới `lib/ink-session.js` với một session `{ move, finish, dispose }` cho mỗi tool (`eraserSession`, `shapeSession`, `penSession`), bộ đếm giữ tay chung `createHold`, `resetInk`/`clearDraft`/`clearPen`/`saveStroke`/`cutParts`. `useInk.js` từ 1096 còn 215 dòng; `handleMouseDown` còn 82 dòng, chỉ gắn/gỡ listener. `penSession` vẫn dài nhất (473 dòng, 203 dòng code) nhưng đã chia thành khoảng 12 hàm con có tên. Comment giữ nguyên. Hằng `HOLD_*_MS` chuyển sang `ink-session.js` (smoke `board` import theo) |
| CQ-12 | Cao | 2/1 | `useNodeInteractions.js:232-441`, `useGroupInteractions.js:103-246` | Lõi kéo chép giữa hai handler | 🔧 Sửa `4c703a3` ([#42](https://github.com/chauipp/board-tools-38/pull/42), stack lên #41): `lib/move-session.js` (`createMoveSession`: `step`, `apply`, `payload`, `finalItems`; `MOVE_SNAP_PX = 6` thay `6 / scale` viết tay) dùng ở `handleNodeMouseDown` (210 → 124 dòng) và `handleGroupMouseDown` (144 → 67 dòng). Test mới `move-session.test.js` (3 test) |
| CQ-13 | TB | 6 | `server/routes/boards.js:263-275` | Xoá board không xoá `BoardSnapshot`/`WorkspaceState` | 🔧 Sửa `99a1601` ([#43](https://github.com/chauipp/board-tools-38/pull/43), vào `main`). Chủ dự án chọn (2026-12-04): **giữ snapshot 24 giờ rồi xoá**, như file của board. Module mới `server/deleted-boards.js`: `forgetDeletedBoard` (DELETE board gọi: xoá `WorkspaceState` ngay, đặt `orphanedAt` cho snapshot; lỗi thì chỉ `console.warn`) và `sweepDeletedBoards` (cron `reconcile` gọi: bắt snapshot/workspace của board đã xoá từ trước, xoá snapshot mồ côi quá `PDF_ORPHAN_GRACE_HOURS`). Field mới `BoardSnapshot.orphanedAt`. Sửa kèm: `collectAllReferencedIds` bỏ snapshot mồ côi ra, vì trước đây snapshot của board đã xoá làm mỗi vòng reconcile hồi sinh file của board đó, nên file không bao giờ bị dọn. `scripts/pdf-usage.mjs` in thêm số snapshot. 6 test mới (`deleted-boards.test.js` 4, `routes/boards.test.js` 2); 2 test route đỏ trước, xanh sau |
| CQ-14 | TB | 2/1 | `server/routes/boards.js:106-261` | PUT 156 dòng, 7 việc; khối 404/409 lặp | 🔧 Sửa `4c703a3` ([#42](https://github.com/chauipp/board-tools-38/pull/42), stack lên #41): tách `sendConflict` (khối 404/409 dùng hai lần), `isStaleBase`, `moveInlineImagesToStorage`, `writeSave`; PUT còn 71 dòng (41 dòng code). `withNormalizedFlow` mới trong `validation/game-design.js` thay đoạn chuẩn hoá `gameDesignFlow` chép ở PUT và ở restore snapshot |
| CQ-15 | TB | 2/1 | `save-queue.js:612-762` | `send` 150 dòng; nhánh `adoptPlanned` lặp | 🔧 Sửa `508f7c7` ([#46](https://github.com/chauipp/board-tools-38/pull/46), stack lên #45): `send` còn khoảng 35 dòng: chốt mốc vào một object `flight` rồi giao cho `onSaved`, `onFailed` (kèm `noteUnknown`), `onConflict`. `takeHeld` thay 3 chỗ lấy gói giữ lại, `clearSentGuards` thay closure `clearGuards`, `adoptRebased` thay cặp `adoptPlanned` lặp. Comment giữ nguyên. 94 test `save-queue` đạt |
| CQ-16 | TB | 2/1 | `rebase.js:380-452, 514-573, 624-696` | Ba hàm 60–72 dòng, vòng merge theo field gần giống nhau | 🔧 Sửa `4c703a3` ([#42](https://github.com/chauipp/board-tools-38/pull/42), stack lên #41): helper chung `changedFields`, `fieldAsIn`, `copyField` cho vòng ghép theo trường của `mergeFields`, `applyStep` (qua `stepFields`) và `guardChanges`; tách `rebaseCollection`, `applyGuards`, `stepCollection`. `rebaseBoardDetailed` và `applyStep` còn dưới 40 dòng; `guardChanges` còn 66 dòng (từ 72) |
| CQ-17 | TB | 2/1 | `game-design/export.js:32-329` | `gameDesignMarkdown` khoảng 300 dòng | 🔧 Sửa `991e562` ([#45](https://github.com/chauipp/board-tools-38/pull/45), stack lên #44): mỗi section một hàm (`pushBrief`, `pushFlow`, `pushBalance`, `pushCard` gọi 13 hàm con…) cùng helper `titlesOf`, `inlineFields`, `withDetail`, `pushFieldList`, `pushBlock`; nhãn trạng thái thành bảng hằng. `gameDesignMarkdown` còn 19 dòng. Đầu ra so từng byte với bản cũ trên 8 ca (board đủ mọi section, 3 team bàn giao, lọc `nodeIds`, board rỗng): giống hệt. 51 test sẵn có xanh. **Không đổi** nhãn trộn Việt/Anh (đổi là đổi file người dùng đang nhận) |
| CQ-18 | TB | 2 | `server/realtime/presence.js:26-207` | `onConnection` 182 dòng | 🔧 Sửa `991e562` ([#45](https://github.com/chauipp/board-tools-38/pull/45), stack lên #44): bảng `PRESENCE_HANDLERS` (9 sự kiện → `handler(ctx, payload)`), `onDisconnect`, `sendWatchedCount(ctx, id)` ra ngoài; `onConnection` còn 21 dòng. Comment giữ nguyên. Test mới `realtime/presence.test.js` (5 test, io/socket giả: gắn đủ handler, sync/join, chặn viewer ở live:ink, ghim rồi rời phòng, edge-draft volatile/tin cậy). Là test canh: module trước đây không có test, bản cũ đỏ chỉ vì chưa export bảng |
| CQ-19 | TB | 2/7 | `server/validation/board.js:71-204` | Hàm 134 dòng, lồng 4 cấp; `:102` dựng lại `Set` cho mỗi thẻ (O(n²), 5000 thẻ khoảng 750ms) | 🔧 Phần `Set` sửa `8c632c2` (#39): dựng một lần ngoài vòng lặp. Test CQ-19 (5000 thẻ < 150ms): đỏ 754ms trước, xanh sau. Phần tách hàm: mở |
| CQ-20 | TB | 4 | Workspace, live move, follow-up, snapshot, regex ngày, tên socket event | Hằng chép tay giữa client và server, chưa đưa vào `shared/` | 🔧 Sửa `1a15833` ([#40](https://github.com/chauipp/board-tools-38/pull/40), stack lên #39): shared mới: `live-events.js` (15 tên sự kiện, 77 chỗ trong 8 file), `workspace-fields.js`, `live-limits.js` (60/4000/20000), `board-snapshots.js` (30/160); `game-design-limits.js` thêm `GAME_DESIGN_FOLLOW_UP_LIMITS` và `ISO_DATE_RE` (7 chỗ). Test `shared-contract.test.js` quét code nguồn tìm tên sự kiện viết tay: đỏ trước, xanh sau. Đổi msgid snapshot ("tối đa {maxSnapshots}") và bản `en` |
| CQ-21 | TB | 1 | `useCameraControls.js:164-184` và 6 chỗ khác | Công thức screen → canvas chép khoảng 8 lần | 🔧 Sửa `991e562` ([#45](https://github.com/chauipp/board-tools-38/pull/45), stack lên #44): `screenToCanvas(clientX, clientY, rect, view)` trong `board-geometry.js` thay 10 bản chép (`useCameraControls` ×2, `useViewportInput`, `useBoardSelection`, `ink-session`, `useNodeMedia`, `useEdgeInteractions` ×3, và comment sai về `boardRef`). `toCanvasPoint` (trùng hệt `clientToCanvas`) bị bỏ, 3 hook và `IdeaMap` dùng `clientToCanvas`. `rect` và `view` tách tham số vì cú kéo dây chụp `rect` lúc ấn nhưng đọc `view` mỗi lần di. MiniMap không đổi (công thức khác). 1 test mới |
| CQ-22 | TB | 6/1 | `GameDesignBriefPanel.jsx:10`, `GameDesignFlowPanel.jsx:15-16` | `crypto.randomUUID()` không có fallback (HTTP qua IP LAN); 9 cách sinh id khác nhau | 🔧 Sửa `8c632c2` (#39): `lib/new-id.js` `newId(prefix)` dùng ở 9 file. 2 test `new-id.test.js` |
| CQ-23 | TB | 1/2 | `GameDesignPanel.jsx:35-104`; Brief/Flow/Balance | 15 `useState` song song; logic draft chép qua 3 panel | 🔧 Sửa `508f7c7` ([#46](https://github.com/chauipp/board-tools-38/pull/46), stack lên #45): `GameDesignPanel` dùng một state `form` (khởi tạo và nạp lại bằng `formFromNode`), sửa trường qua `editField` (nhận giá trị hoặc hàm cập nhật, vì `SpecSection` truyền hàm). Hook mới `lib/useDraftPanel.js` (nạp lại khi không dirty, lưu bằng `mergeEditedKeys`, bấm ra ngoài thì lưu rồi đóng) dùng cho Brief, Flow, Balance. Smoke `game-design-panels` (có ca R21-5/U-4) đạt |
| CQ-24 | TB | 6/1 | `GameDesignReportsPanel.jsx:21`, `DevHandoffPanel.jsx:25` | `useCloseOnOutside(outsideRef)` không có fallback: thiếu prop thì ném lỗi ở mọi lần bấm chuột | 🔧 Sửa `8c632c2` (#39): `outsideRef \|\| panelRef`. Smoke `game-design-panels` thêm bước bấm ra ngoài cả 11 panel: đỏ trước ("Cannot read properties of undefined (reading 'current')" ở Reports), xanh sau |
| CQ-25 | TB | 4/5 | `IdeaCard.jsx:219-220` | "Tiêu chí …" chưa i18n; regex source-check bỏ sót | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): `t`/`<Trans>` cho aria-label và chữ "Tiêu chí". Source-check JSX thêm 2 dạng: thuộc tính `={`…`}` và chữ giữa thẻ có xen `{…}` (che biểu thức không chứa JSX trước khi dò). Đỏ trước (2 chuỗi ở IdeaCard), xanh sau; không có báo nhầm ở 79 file |
| CQ-26 | TB | 6 | `board/BoardPopovers.jsx:73-78` | `navigator.clipboard` không guard, nên dùng `copyText` | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): dùng `copyText`; chép không được (HTTP qua IP LAN, bị từ chối quyền) thì `window.prompt` hiện link để chép tay |
| CQ-27 | TB | 6 | `context/AuthContext.jsx:33-36`, `api.js:259-261` | Logout lỗi mạng thì không xoá user | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): `logout` dùng `try/catch/finally`: luôn `setUser(null)`; lỗi mạng hoặc server không xác nhận (`api.logout` giờ trả `res.ok`) thì `console.warn` |
| CQ-28 | TB | 6 | `main.jsx:71-78` | Route lazy không có error boundary | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): `components/RouteErrorBoundary.jsx` bọc Suspense của các route: thông báo + nút "Tải lại trang"; đổi đường dẫn thì thử dựng lại. Smoke CQ-28 (chunk lazy reject) |
| CQ-29 | TB | 6 | `remote-mirror.js:110-113` | Bỏ buffer mà không đếm, không log | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): bỏ gói thì cộng `stats.dropped` và `console.warn` kèm lý do reject. Test R30-1 thêm assert: đỏ trước, xanh sau |
| CQ-30 | TB | 6 | `server/routes/board-snapshots.js:130-146` | Không kiểm tra `after` null: board bị xoá giữa lúc restore vẫn broadcast | 🔧 Sửa `8c632c2` (#39): 404 `not_found`. Test `board-images.test.js` CQ-30: đỏ trước, xanh sau. Fixture của `board-fields.test.js` trả `{ _id }` thay vì `null` |
| CQ-31 | TB | 6/1 | `server/app.js`, `routes/boards.js:65`, `calculator.js:46-79` | Không có error middleware JSON; `name.trim()` không kiểm kiểu; try/catch tay | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): `jsonErrorHandler` (http.js) cuối chuỗi middleware: JSON hỏng → 400 `invalid_json`, thân quá lớn → 413 `payload_too_large`, `next(e)` → 500 JSON + log. Tên board phải là chuỗi, cắt 200 ký tự (`MAX_BOARD_NAME_LENGTH`). GET/POST `/boards`, GET/PUT `/calculator` và `/api/pdf-usage` dùng `asyncRoute`. 3 test mới, đỏ trước |
| CQ-32 | TB | 6 | `useBoardImportExport.js:43-59` | `view` nhập vào chỉ được kiểm tra truthy | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): `parseBoardImport` (board-export.js): camera phải có panX/panY hữu hạn và scale > 0 (kẹp vào khoảng zoom); nodes/edges phải là mảng. Lỗi lúc ghép vào board không còn bị báo thành "JSON không hợp lệ". 3 test mới |
| CQ-33 | TB | 1/5 | `useBoardStore.js:258, 272` | undo/redo không cập nhật `boardRef` như các chỗ khác | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): `applyHistoryStep` chung cho undo/redo, dùng `preview` nên `boardRef` theo ngay |
| CQ-34 | TB | 4/5 | `useInk.js:22, 320`, `board-constants.js:19-22` | Click bút dùng `ERASE_RADIUS` 8; comment nói dùng PICK 6 | 🔧 Sửa `933463f` ([#44](https://github.com/chauipp/board-tools-38/pull/44), stack lên #43): **chỉ sửa comment, không đổi bán kính**: cú ấn bút dùng `ERASE_RADIUS` (8) vì nó còn là đích của giữ-để-tẩy; comment ở `board-constants.js` (từng nói PICK rộng hơn gôm) và `ink-session.js` nói đúng điều đó. Đổi sang 6 sẽ thu nhỏ vùng giữ-để-tẩy |
| CQ-35 | TB | 3 | Hook: `depsRef`, import, input, prop thừa; khoảng 20 tên thừa trong `IdeaMap.jsx` | Dead code | 🔧 Sửa `17db33b` ([#41](https://github.com/chauipp/board-tools-38/pull/41), stack lên #40): bỏ `depsRef`/`bind` thừa ở 4 hook (`useCameraControls`, `useSelectionActions`, `useTreeLayout`, `useViewportInput`); 22 input hook không đọc (8 hook) và key tương ứng ở IdeaMap; 6 wrapper gọi trễ không dùng; import thừa (`useInk` ×3, `applyGeomOverlay`, `useLingui`, `PresenceBar`, `emptyGameDesignBrief`); prop/biến component thừa ở 10 file; 23 tên destructure thừa trong `IdeaMap.jsx`. Quét lại bằng `no-unused-vars` (lọc tên dùng trong JSX): còn 0 |
| CQ-36 | TB | 1/2 | `pages/Calculator.jsx:86-122` | Viết lại history của `lib/history.js` | 🔧 Sửa `991e562` ([#45](https://github.com/chauipp/board-tools-38/pull/45), stack lên #44): `lib/calculator.js` (lịch sử bản chụp `recordCalc`/`undoCalc`/`redoCalc`/`revertTyping` với trần `MAX_HISTORY` của `lib/history.js`; `findStat`, `duelPreview`, `simulateDuel` với `DUEL_MAX_ROUNDS = 500`). **Không** dùng lịch sử của `lib/history.js` như báo cáo đề xuất: nó là cặp `{before, after}` rút lại bằng rebase cho board nhiều người, bàn tính là bản chụp của riêng một người. Trang dùng một state `history` thay hai state `past`/`future`. 6 test mới |
| CQ-37 | TB | 1 | Kéo resize ×3, kéo edge ×3, publish geometry ×4 | Khung kéo chép | 🔧 Sửa `508f7c7` ([#46](https://github.com/chauipp/board-tools-38/pull/46), stack lên #45): `lib/resize-drag.js` `startResizeDrag` thay 3 khung kéo resize (khung, ảnh với `axes: "x"`, PDF với `toGeom` đổi `pdfH` → `h`), +2 test. `startLinkDrag` trong `useEdgeInteractions` thay 3 khung kéo dây (connector thẻ dùng `threshold: 5` và `session.moved` của `startDrag` thay cho biến `dragging` tự đếm). `sendGeom` trong `useDrawingSelection` thay 4 khối phát geometry |
| CQ-38 | TB | 1 | `useInk.js` clear draft / reset; `:1030-1048` chép `startDrag` | Reset tay nhiều chỗ | Phần reset đã gom thành `resetInk`/`clearDraft`/`clearPen` trong `ink-session.js` (cùng CQ-11, `4c703a3`, [#42](https://github.com/chauipp/board-tools-38/pull/42)). Phần còn lại sửa `508f7c7` ([#46](https://github.com/chauipp/board-tools-38/pull/46)): `useInk` gọi `startDrag` (`throttle: false`, không khai `onCancel` nên `pointercancel` tới `onEnd` và đi đường huỷ nét) thay cho đoạn tự gắn listener, lọc `pointerId` và bắt con trỏ. Smoke `pointer-input` (bút + lòng bàn tay, pointercancel) đạt |
| CQ-39 | TB | 1 | Object thẻ mới ×6, xoá edge ×3, prologue pan ×6, kiểm ô nhập ×5 | Copy-paste đã lệch nhau | 🔧 Sửa `991e562` ([#45](https://github.com/chauipp/board-tools-38/pull/45), stack lên #44): `lib/board-items.js` (`newNode` thay 6 object thẻ mới, `edgesWithoutEndpoints` thay 3 bộ lọc dây) và `lib/input-targets.js` (`isPanGesture` thay 6 cặp prologue lia, `isEditableTarget` thay 5 bản kiểm ô nhập). **Đổi hành vi nhỏ:** cả 5 chỗ giờ cùng coi `select` là ô nhập; trước đây Space-để-lia, phím tắt có `select` còn menu chuột phải và chặn bôi đen thì không. 4 test mới |
| CQ-40 | TB | 1 | `board-access.js`, `workspace.js`, `handshake.js`; các file sanitize | Kiểm role ×3; sanitize pts/color chép | 🔧 Sửa `991e562` ([#45](https://github.com/chauipp/board-tools-38/pull/45), stack lên #44): `boardRoleFor(boardId, email, { projection, lean, BoardModel })` trong `board-access.js` dùng ở `loadBoardWithRole`, route workspace và handshake socket (handshake vẫn tự bắt lỗi DB để log). `realtime/sanitize-stroke.js`: `validPts`, `validColor`, `validStrokeWidth` thay bản chép ở `sanitize-ink.js`, `sanitize-laser.js`, `live-text.js` (lượt dời nét); hằng màu/độ dày chuyển sang đó, `sanitize-ink.js` export lại. 2 test mới; test sanitize/route/workspace sẵn có xanh |
| CQ-41 | TB | 5 | `server/pdf-storage.js`, `models.js:152`, `board-files.js:20` | Tên PDF nhưng xử lý cả ảnh | 🔧 Sửa `508f7c7` ([#46](https://github.com/chauipp/board-tools-38/pull/46), stack lên #45): `pdf-storage.js` → `file-storage.js`; `storePdf`/`deletePdf`/`listStoredPdfs`/`sendPdf`/`PDF_DIR` → `storeFile`/`deleteStoredFile`/`listStoredFiles`/`sendStoredFile`/`FILE_DIR`; biến `PdfFile` → `BoardFile`; `collectPdfFileIds` → `collectBoardFileIds` (16 file server). **Giữ nguyên** mọi thứ chạm dữ liệu: tên model Mongoose `"PdfFile"` (collection `pdffiles`, có test canh mới), prefix R2 `pdf/`, thư mục `uploads/pdf`. Không đổi: `pdf-quota.js`, model `PdfQuotaState`, tên file `scripts/migrate-pdf-to-r2.mjs`, `scripts/pdf-usage.mjs` (`pdf-usage` đang nằm trong checklist trước deploy) |
| CQ-42 | Thấp | 3 | `rebaseBoard`, `isEmptyDelta`, `cutPolyline`, `cancelTimer`, re-export `board-payload.js:5-18`… | Code chỉ test dùng hoặc không ai dùng | 🔧 Sửa `17db33b` ([#41](https://github.com/chauipp/board-tools-38/pull/41), stack lên #40): **xoá** code không còn dùng trong sản phẩm: `loadCamera`/`saveCamera` (camera đã sang workspace-state), `segmentIntersectsRect`, `segmentsIntersect`, `rectForEndpoint`, `isEmptyDelta` (2 test chuyển nó thành helper cục bộ), `cancelTimer` khỏi API, `at`/`now` của `planRefSync`, re-export `GAME_DESIGN_*_LIMITS` ở `board-payload.js` và `validation/game-design.js`; bỏ 13 test của code đã xoá. **Bỏ `export`** của 9 tên chỉ dùng trong file. **Giữ** `rebaseBoard`, `cutPolyline` và option `rebase` của save-queue: wrapper mỏng mà test dùng nhiều (37, 16 chỗ), xoá thì phải viết lại test mà không giảm rủi ro |
| CQ-43 | Thấp | 3 | 11 shim `client/src/components/*.jsx` | Lớp gián tiếp thừa | 🔧 Sửa `17db33b` ([#41](https://github.com/chauipp/board-tools-38/pull/41), stack lên #40): trỏ 23 import (`EditDock.jsx` và 2 smoke) thẳng vào `components/game-design/`, xoá 11 shim. Tên chunk lazy không đổi (Vite đặt theo basename) |
| CQ-44 | Thấp | 1 | bbox ×5, arrowhead, `r1`, `distToSeg`, rectsOverlap | Hàm hình học chép | Mở |
| CQ-45 | Thấp | 1 | `useInkLive.js:45-107, 156-212`; effect socketRef ×3 | Boilerplate | Mở |
| CQ-46 | Thấp | 4 | Server: giờ/phút, `"30d"`, `"20mb"`, prefix room/R2, role, `11000` | Magic value | Mở |
| CQ-47 | Thấp | 4 | Client: kích thước thẻ, flash 1600, nudge 600 và comment 500, PDF MIME/30MB, SWEEP/TTL | Magic value | Mở |
| CQ-48 | Thấp | 7 | `history.js:95-130`, `save-queue.js:723-747`, `remote-mirror.js:186-196`, ternary 4–5 cấp | Lồng sâu | Mở |
| CQ-49 | Thấp | 1/4 | Nhãn status ở 6 chỗ; `CardActionSections.jsx:30-43` | Nhãn đã lệch nhau | Mở |
| CQ-50 | Thấp | 1 | Header panel ×11, modal dismiss ×2, page header ×3 | JSX lặp | Mở |
| CQ-51 | Thấp | 5 | `*MouseDown` gắn vào pointer, `sorted()`, `SNAP_MOVE_TOL`, `MAX_LIVE_TEXT_LEN`, comment cũ | Tên gây hiểu nhầm | Mở |
| CQ-52 | Thấp | 6 | `board-files.js`, `board-snapshots.js:147`, `inline-images.js:151`, `edge-routing.js:162` | Nuốt lỗi lặng | Mở |
| CQ-53 | Thấp | 5 | `BoardCanvas.jsx:218` | `memo` vô hiệu vì context value mới mỗi lần render | Mở |
| CQ-54 | Thấp | 2 | `BoardTopBar`, `ToolOptions`, `IdeaCard`, `useBoardKeyboard`, `ink-live`, `smoke-run.mjs`… | Hàm dài khác | Mở |
| CQ-55 | Thấp | 5/1 | `auth.js`, `workspace.js:52`, `boards.js:20` | Chuẩn hoá email không nhất quán | Mở |

Ngoài 7 hạng mục: `client/src/lib/png-export.js` không vẽ `board.drawings` (nét bút, hình, chữ không có trong PNG). Mở, chưa có mã CQ.

## 5. Kiểm thử tự động

Mỗi lần chạy một dòng, sắp theo thời gian.

| Thời điểm | Cây | Kết quả |
|---|---|---|
| Commit gốc `cc60553` | `main` | client 726, server 155, build pass, smoke mặc định **fail** (B3) |
| Vòng 2 | `refactor/7.2-docs` | lint 0/36, client 807, build, 6 smoke, server 217 |
| 2026-11-28 | #10 `0cd1d94` | lint 0 lỗi / 41 cảnh báo, client 810, build, 6 smoke, server 217 |
| 2026-11-28 | Gộp thử #4+#6+#5 (trước khi merge) | Claude ghi nhận client 753, server 216, build đạt. Runner tại merge commit `d19eb75` khai báo **5** smoke. Kịch bản thứ sáu `concurrent-nudge` nằm trên #7. |
| 2026-11-28 | CI `main` sau merge `96b2018`, `c780045`, `d19eb75` | ✅ cả ba xanh |
| 2026-11-28 19:40 | Codex · cây #10 có patch M-1 · thử riêng R3-1 bằng queue và rebase thật | Cho socket mang board có thẻ 1 và 2 đến trước phản hồi PUT đầu. PUT cuối chứa `1@x=0, 2@x=20, 3@x=10`. Kỳ vọng `1@x=10, 2@x=20`. Tái hiện ở cấp module; R3-1 vẫn mở. |
| 2026-11-28 19:41 | #10 `0cd1d94` + bản sửa M-1 (chưa commit) | Codex chạy lại `npm run verify`: 811 test client, build đạt, 6 smoke đạt, 217 test server; lint 0 lỗi / 41 cảnh báo. |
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
| 2026-11-29 03:40 | Codex · bản gộp thử `0ccfd87` | Codex chạy lại trên bản gộp thử `0ccfd87` ngày 2026-11-29 03:40: `npm run verify` exit 0, 834 test client, 6 smoke, 216 test server. R5-1…R5-3 được thử riêng trên head #7. |
| 2026-11-29 12:49 | Claude · #7 `d5f3688` + bản sửa R5-2 (chưa commit, worktree `r3-1`) | +6 test R5-2, 6 đỏ trên `d5f3688` → xanh; ca tái hiện R5-2 ở scratchpad xanh (R5-1, R5-3 vẫn đỏ, chưa sửa). Giả lập nhiều client 6 cấu hình × 1.500 lượt: 0 sai. `verify` exit 0: client 813, build, 6 smoke, server 155. |
| 2026-11-29 13:17 | Claude · nhánh cục bộ `r5-1/save-ids` (`bd07854` + `main`, chưa commit) + bản sửa R5-1, R5-4 | Server +3 test (`board-fields.test.js`, sửa 3 hợp đồng tập key để thêm `recentSaveIds`); client +11 test R5-1 (`save-queue.test.js` 10, `api.test.js` 1) + 1 test R5-4, đều đỏ trước khi sửa. Giả lập thêm chế độ "đã ghi nhưng mất phản hồi": trên `bd07854` 277/1.500, 348/1.500, 870/1.500 lượt sai (nhân đôi thẻ 234–1.259); trên bản sửa 0 ở 9 cấu hình × 2.000 seed mới (gồm lỗi mạng 10–30%, 2–5 client). Một lượt sai giữa chừng chỉ ra lỗi trong chính bản sửa (coi nhầm cú hiện tại là đã lưu khi chỉ cú trước vào), đã sửa và có test riêng. `verify` exit 0: client 852, build, 6 smoke, server 219. |
| 2026-11-29 13:27 | Claude · #7 `d344c0c` (= `bd07854` + gộp `main` `fe30101` + R5-1/R5-4) | `verify` exit 0: client 852, build, 6 smoke, server 219. Cây sau gộp trùng bản gộp thử `8f6e95f` (0 dòng khác); bản sửa áp lên trùng bản đã kiểm tay (0 dòng khác). CI `verify` #7 pass (run 46233547788). |
| 2026-11-29 13:38 | Claude · #7 `d344c0c` + bản sửa R5-6 (chưa commit, worktree `r3-1`) | +1 test server (tạo snapshot không chụp `recentSaveIds`), +2 test client (`board-export.test.js`); 3 đỏ trước khi sửa → xanh. `verify` exit 0: client 854, build, 6 smoke, server 220. |
| 2026-11-29 13:43 | Codex · #7 `d45a45f` | Codex chạy lại `npm run verify` trên head #7 `d45a45f`: exit 0, 854 test client, build đạt, 6 smoke và 220 test server. |
| 2026-11-29 13:43 | Codex · #7 `d45a45f` (vòng 6) | Vòng 6 · `d45a45f`: Codex chạy 19 test client chọn theo R5-1/2/4 và metadata, tất cả đạt. Thử R6-1 bằng router Express, queue/rebase thật và MongoDB local riêng: middleware cấp vai owner/editor, bắt payload tại broadcast và điều khiển mất ACK. Ngay sau restore: GET có 0 thẻ, 1 mã lưu; event thiếu trường mã lưu. Sau retry: tổng 2 PUT, GET có lại thẻ `mine`. Phép thử ở tầng tích hợp, chưa chạy lại UI bằng hai trình duyệt. |
| 2026-11-29 13:50 | Claude · #7 `d45a45f` + bản sửa R6-1 (chưa commit, worktree `r3-1`) | +2 test server R6-1 (restore và PUT phát mã đọc lại sau khi ghi; restore không ghi đè danh sách mã), đỏ trên `d45a45f`; +3 test client, ca chính đỏ khi gói restore thiếu `recentSaveIds` (2 PUT `S,MINE`). `verify` exit 0: client 857, build, 6 smoke, server 222. |
| 2026-11-29 14:01 | Codex · #7 `43f8ffa` | Codex chạy độc lập trên head #7 `43f8ffa` ngày 2026-11-29 14:01: `npm run verify` exit 0, 857 test client, build đạt, 6 smoke, 222 test server. |
| 2026-11-29 14:27 | CI `main` sau merge #7 `c143cdb` | ✅ xanh (run 46237993709). Cây `main` trùng cây `43f8ffa` (đã `verify` ở mục trên: client 857, 6 smoke, server 222). |
| 2026-11-29 14:33 | Codex · cây gộp #8 `2d7c509` + `main` `c143cdb` | Codex chạy `npm run verify` trên cây gộp #8 `2d7c509` với `main` `c143cdb` (tree `5c95ad8`): exit 0, build đạt, 857 test client, 6 smoke, 222 test server. |
| 2026-11-29 14:55 | CI `main` sau merge #8 `89ae2e7` | ✅ xanh (run 46239957760). Cây `main` `5c95ad8` trùng cây gộp đã `verify` (Codex, mục trên). |
| 2026-11-29 15:01 | Codex · #9 `c6a76ab` | #9 `c6a76ab`: lint, 859 test client, build, 6 smoke và 223 test server đạt, gồm cả 3 test server R5-1. CI run `46240447463` đạt. |
| 2026-11-29 15:20 | CI `main` sau merge #9 `c2df206` | ✅ xanh (run 46241912571). Cây `main` trùng cây `c6a76ab` (Codex `verify`: client 859, 6 smoke, server 223). |
| 2026-11-29 18:54 | Claude · #10 `1b1863d` (= `0cd1d94` + gộp `main` `c2df206` + bỏ `editingIdRef`) | `verify` exit 0: lint 0 lỗi / 41 cảnh báo (L-1 không đổi), client 862, build, 6 smoke, server 223. CI #10 trên base `main` pass (run 46259331971). |
| 2026-11-29 19:07 | CI `main` sau merge #10 `7101cd5` | ✅ xanh (run 46260491257). Cây `main` trùng cây `1b1863d` (đã `verify`: client 862, 6 smoke, server 223). `IdeaMap.jsx` trên `main`: 395 dòng. |
| 2026-11-29 19:18 | CI `main` sau merge #11 `71d96d5` | ✅ xanh (run 46261409416). Chỉ tài liệu. |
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
| 2026-11-29 21:58 | CI `main` sau merge #12 `48b4f6c` | ✅ xanh (run 46275699524). Cây trùng head `e35364d` (`verify`: client 902, 6 smoke, server 225). |
| 2026-11-29 22:13 | CI #13 `e0cf767` | ✅ đạt (run 46277066044). Chỉ tài liệu. |
| 2026-11-29 22:18 | CI #13 `1554aac` | ✅ đạt (run 46277367829). Chỉ tài liệu. |
| 2026-11-29 22:36 | Claude · #14 `8763f95` (P-3, L-2, P-1, M-3, M-4) | +3 test `api.test.js` (`uploadBoardFile`, đỏ trước khi có hàm), +3 test `useCardEditForm.test.js` (jsdom, 2 đỏ trên logic `useEffect` cũ). `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 908, build, 6 smoke, server 225. |
| 2026-11-29 22:36 | CI #14 `dd111ce` | ✅ đạt (run 46279355834). |
| 2026-11-29 22:22 | CI #13 `f40ed7c` | ✅ đạt (run 46277926362). Codex đối chiếu workflow `pull_request` và SHA trên GitHub. |
| 2026-11-29 22:25 | Codex · #13 `f40ed7c` | `verify`: lint 0 lỗi / 41 cảnh báo, 902 test client, build và 6 smoke đạt. Sandbox chặn mở loopback (`EPERM`) ở phần server; chạy lại `npm test --prefix server` với quyền loopback đạt 225/225. |
| 2026-11-29 22:49 | Codex · #14 `18e2966` | CI 46280071179 đúng head. Chạy lại `npm run verify` đạt, lint 0 lỗi / 41 cảnh báo, 908 test client, build, 6 smoke, 225 test server. |
| 2026-11-29 22:52 | CI #14 `6820586` · CI `main` `70481dc` | ✅ đạt (run 46280705886; `main` run 46280854601). |
| 2026-11-30 05:58 | Claude · #15 `be21e17` (R5-7(a), R4-5 a–c) | +5 test R5-7(a) và +6 test R4-5 (c) trong `save-queue.test.js`, +2 test (a) trong `useLiveSync.test.js`, +5 test `card-keys.test.js`. Đột biến: bỏ `assumeApplied` → 4 đỏ; bỏ `armRetry` → 3 đỏ; dọn overlay theo gói → 1 đỏ. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 926, build, 6 smoke, server 225. |
| 2026-11-30 06:00 | CI #15 `3b91945` | ✅ đạt (run 46320738485). |
| 2026-11-30 06:10 | Claude · #15 `b0f29a1` (sửa góp ý review 06:03) | Server +2 test (`recentSaveFrom`, board cũ trả null), cập nhật 4 test tập key. Client: ca "danh sách đầy nhưng còn phủ mốc, peer tạo thẻ y hệt" giờ giữ hai thẻ; +3 test (giới hạn ngoài danh sách, server cũ không có `recentSaveFrom`, mất mạng lâu), +1 test `setAutoRetry`. Đột biến: bỏ `windowCovers` → ca còn phủ đỏ. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 930, build, 6 smoke, server 227. |

Mọi lần `verify` trên đều có build và 6 smoke đạt. Smoke in stack trace `Element is not defined` ở `isBoardBackground`; lỗi có từ trước, smoke vẫn pass.

Codex, #15 `59dca01`: `npm run verify` exit 0 (client 930, build, 6 smoke, server 227). Hai test bổ sung chạy tạm trên `realRebaseHarness` của repo đều đỏ, mỗi ca cho ra MINE/2 và MINE/3 (R15-1, R15-2).

Claude, #15 `89cf5fb` (2026-11-30 06:22): +3 test R15 trong `save-queue.test.js` (R15-1 và R15-2 đỏ trên `59dca01`, ca đối chứng mảng xanh trên cả hai) và +1 test đơn vị `sameContent`. `verify` exit 0: lint 0 lỗi / 41 cảnh báo, client 934, build, 6 smoke, server 227.

Codex, #15 `44631f8`: R15-1 và R15-2 đỏ trên `59dca01`; cả 4 test mới xanh trên head. `npm run verify` exit 0: 934 test client, build, 6 smoke, 227 test server. Test bổ sung R15-3 và đối chứng ở mục 4.1.

Codex, #15 `5c84a9a`: CI run 46323643767 đạt; `npm run verify` cục bộ exit 0 (935 test client, build, 6 smoke, 227 test server). Ca R15-3 với `arrangeLockedTrees` thật đỏ trên `44631f8`, xanh trên head. R15-4 và đối chứng ở mục 4.1.

Claude, #17 `bc1906e` (2026-11-30 06:55): +2 test trong `save-queue.test.js` (R15-4; R15-3 với `arrangeLockedTrees` thật). `npm run verify` exit 0: lint 0 lỗi / 41 cảnh báo, 937 test client, build, 6 smoke, 227 test server.

Codex, #17 `4a73226` (code `bc1906e`). Verify cục bộ đạt với 937 test client, build, 6 smoke, 227 test server, lint 0 lỗi / 41 cảnh báo. Cùng hai test trên ba phiên bản: R15-3 đỏ trên `44631f8` (110 thay vì 190), R15-4 đỏ trên `5ca16d0` (3 PUT thay vì 2), cả hai xanh trên head.

Claude, #19 `5276bf0` (2026-11-30 07:16): smoke `board` đếm lượt render `IdeaCard` lúc kéo thẻ 1 (hook DevTools cài trong `smoke-run.mjs`); đỏ khi bỏ bản sửa (`{"1":2,"2":2,"3":2}`), xanh sau sửa (`{"1":2}`). `npm run verify` exit 0: lint 0 lỗi / 41 cảnh báo, 937 test client, build, 6 smoke, 227 test server.

Claude, #21 `9f36292` (2026-11-30 07:42): `npm run verify` exit 0: lint 0 lỗi / **0 cảnh báo** (trước 41), 937 test client, build, 6 smoke, 227 test server. Tab mới trên app dev, board 16 thẻ: Ctrl+F focus ô tìm, console không lỗi.

Claude, #21 head `95d6a40` (2026-11-30 09:18, review lần hai): `npm run verify` exit 0: lint 0 lỗi / 0 cảnh báo, 937 test client, build, 6 smoke, 227 test server. Bản thử jsdom tạm (ngoài repo, đã xoá) cho `GameDesignPanel` và `GameDesignImpactPanel`: R21-1 giữ chữ đang gõ qua ba lần board đổi; R21-2 giữ thẻ đã chọn khi board đổi và rơi về thẻ đầu khi thẻ đó bị xoá; cùng bản thử tái hiện R21-4.

Claude, #21 head `165cff8` (2026-11-30 10:09): CI GitHub xanh, run 46344174704, job `verify` 1m40s (xem bằng trình duyệt). Bản thử jsdom tạm (ngoài repo, đã xoá) dựng `GameDesignPanel` thật với `364e494`: (1) mình gõ Tóm tắt, peer đổi tên + goal + dời thẻ, bấm Lưu → `onSave` nhận tên, goal, x của peer và Tóm tắt của mình; (2) thẻ đã lưu quay về qua props → form nạp lại; (3) form không sửa dở thì theo sửa đổi của peer; (4) cả hai sửa tên → tên của mình thắng, Tóm tắt của peer giữ. Đây là kiểm ở mức component, không phải kiểm tay trên app.

Claude, #39 `8c632c2` (2026-12-03 11:23): `npm run verify` exit 0: lint 0 lỗi, i18n 778 chuỗi, 981 test client, build, 10 smoke, 270 test server. Mười test hoặc bước smoke mới của nhóm 1 (mục 4.3) đều đỏ trước khi sửa và xanh sau khi sửa. CQ-19 đo 754 ms trước sửa với 5000 thẻ, dưới 150 ms sau sửa.

Claude, #40 `1a15833` (nhóm 2, 2026-12-03 11:50, chạy trên cây trước khi commit; commit không đổi code): `npm run verify` exit 0. Kết quả: lint 0, i18n 778 chuỗi, typecheck đạt, 988 test client, build, 10 smoke (kể cả source-check CQ-8 mới), 270 test server.

Claude, #41 `17db33b` (nhóm 3, 2026-12-03 12:23, chạy trên cây trước khi commit; commit không đổi code): `npm run verify` exit 0. Kết quả: lint 0, i18n 778 chuỗi, typecheck đạt, 975 test client, build, 10 smoke, 270 test server.

Claude, nhóm 8 (code `508f7c7`, [#46](https://github.com/chauipp/board-tools-38/pull/46), 2026-12-07 08:43): `npm run verify` exit 0. Kết quả: lint 0, i18n 784 chuỗi, typecheck đạt, 994 test client (thêm 2, `resize-drag`), build, 10 smoke, 287 test server (thêm 1, canh collection `pdffiles`). Smoke `board` vẫn in 11 cảnh báo act và 4 lần `ReferenceError: Element is not defined`, y như nhóm 4–7. CQ-15, 23, 37, 38 là tái cấu trúc không đổi hành vi, chỉ dựa vào test và smoke có sẵn (`save-queue` 94 test, `game-design-panels`, `pointer-input`, `board`); chưa có test nào đỏ trước, xanh sau.

Claude, nhóm 7 (code `991e562`, [#45](https://github.com/chauipp/board-tools-38/pull/45), 2026-12-04 13:00): `npm run verify` exit 0. Kết quả: lint 0, i18n 784 chuỗi, typecheck đạt, 992 test client (thêm 11), build, 10 smoke, 286 test server (thêm 7). Smoke `board` vẫn in 11 cảnh báo act và 4 lần `ReferenceError: Element is not defined` ở `isBoardBackground` (`useViewportInput.js:76`, môi trường smoke thiếu global `Element`); cả hai có y hệt trong log verify nhóm 4, 5, 6 nên không do nhóm 7. Smoke vẫn đạt.

Claude, #44 `933463f` (nhóm 6, 2026-12-04 10:51, chạy trên cây trước khi commit; commit không đổi code): `npm run verify` exit 0. Kết quả: lint 0, i18n 784 chuỗi (thêm 6, en dịch đủ), typecheck đạt, 981 test client (thêm 3), build, 10 smoke, 279 test server (thêm 3). Lần chạy đầu đỏ hai smoke do chính code mới (log tiếng Việt trong `AuthContext`, fixture CQ-9 thiếu `groups`), đã sửa. Smoke `board` 11 cảnh báo act như nhóm 4–5.

Claude, #43 `99a1601` (nhóm 5, 2026-12-04 08:25, chạy trên cây trước khi commit; commit không đổi code): `npm run verify` exit 0. Kết quả: lint 0, i18n 778 chuỗi, typecheck đạt, 978 test client, build, 10 smoke, 276 test server (thêm 6). Smoke `board` lại in 11 cảnh báo "not wrapped in act"; nhóm 5 chỉ đổi server nên không liên quan (xem dòng nhóm 4).

Claude, #42 `4c703a3` (nhóm 4, 2026-12-03 14:44, chạy trên cây trước khi commit; commit không đổi code): `npm run verify` exit 0. Kết quả: lint 0, i18n 778 chuỗi, typecheck đạt, 978 test client (thêm 3 test `move-session`), build, 10 smoke, 270 test server. Lần chạy này smoke `board` in ra 11 cảnh báo React "not wrapped in act", 3 cảnh báo dư nằm sau bước "workspace restore". Chạy lại `board` hai lần trên cây này và một lần trên `d7eb7e7` (nhóm 3): cả ba lần đều 8 cảnh báo, nên 3 cảnh báo dư là do thời điểm, không do code mới.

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

**#14 `8763f95` · M-3, M-4** (Claude, 2026-11-29 22:36; dev server chạy code thư mục chính, DB riêng `board-tools-manual-test`, tài khoản owner, board "R4 kiểm tay"):

| Ca | Kết quả |
|---|---|
| M-3, cửa sổ 1024px: mở Snapshots | ✅ panel rộng 249px trong dock 275px; hai nút "Khôi phục" bấm tới được; dock không cuộn ngang |
| M-3: focus ô tên snapshot | ✅ `.viewport` và dock đều `scrollLeft` 0 |
| M-3: mở thêm ngăn Nhập JSON khi Snapshots đang mở | ✅ ngăn nằm 409–729px, dock 737–1012px; nút "Nhập vào bản đồ" bấm tới được |
| M-3, cửa sổ 500px | ✅ ngăn nằm trên dock, nút bấm tới được, trang không cuộn ngang |
| M-4: mở sửa thẻ 3, gõ thêm " XYZ", Esc, mở lại | ✅ giá trị đầu tiên của ô (bắt bằng MutationObserver lúc ô xuất hiện) là tên thật "Ý tưởng mới", không phải chữ vừa huỷ. Không đối chứng tay trên code cũ; test jsdom đã đỏ trên code cũ |
| Console | Không lỗi mới |

**#14 · P-1** (Claude, 2026-11-29 22:42; cùng cách dựng, board "R4 kiểm tay"):

| Ca | Kết quả |
|---|---|
| Thả một PDF nhỏ (241 byte) lên board | ✅ `POST /api/boards/…/files` 201; thẻ 21 "p1-kiem-tay.pdf" hiện và được lưu trên server có `pdf.fileId`; tải lại file: 200, `application/pdf`; không alert |
| Thả PDF 31MB | ✅ alert "PDF vượt giới hạn 30MB.", không tạo thẻ |
| Dọn | Hoàn tác bỏ thẻ 21; server còn 16 thẻ như trước |

**#15 `be21e17` · R4-5 (b)** (Claude, 2026-11-30 05:58; dev server chạy code thư mục chính, DB riêng `board-tools-manual-test`; tab A tài khoản owner ở `localhost`, tab B tài khoản editor ở `[::1]`; board "R4 kiểm tay"; tab A cài tạm lớp bọc `fetch` giữ một PUT):

| Ca | Kết quả |
|---|---|
| Code mới: A chọn thẻ, Enter tạo thẻ con (id 22, PUT bị giữ), gõ thêm "Nháp A"; B tạo thẻ con (id 22, lưu ngay); thả PUT của A | ✅ PUT 409, thẻ của A thành id 23; ô sửa vẫn là đúng phần tử cũ (`isConnected`), giữ chữ và focus; Enter lưu "Ý tưởng mớiNháp A" vào thẻ 23, thẻ 22 của B nguyên |
| Đối chứng: tạm trả `key={liveNode.id}`, làm lại đúng các bước | ❌ như dự đoán: ô sửa bị dựng lại, chữ " Nháp A" mất, ô hiện "Ý tưởng mới". Đã trả lại bản sửa |
| Dọn | Xoá bốn thẻ thử 22–25; server còn 16 thẻ như trước. Console chỉ có các 409 dự kiến |

Chưa kiểm tay: R4-5 (a), (c) và R5-7(a) (chỉ có test module).

Kiểm trên MongoDB thật sau `b0f29a1` (Claude, 2026-11-30 06:10; khởi động lại `server-manual-test`): board "R4 kiểm tay" trước đó trả `recentSaveFrom: null` (chưa có `recentSaveAt`); nhích một thẻ sang phải rồi về chỗ cũ (hai lần lưu) thì GET trả `recentSaveFrom` đúng bằng mốc trước lần lưu đầu, 16 thẻ, vị trí như cũ.

**Chưa kiểm:**
- R3-4 (Game Flow trỏ thẻ bị đổi id) và R3-5 (hết lượt thử lại): mới có test cấp module;
- lưu Game Flow, Balance, chi tiết thẻ rồi tải lại;
- nét vẽ, hình, chữ, tẩy;
- nối dây, menu dây;
- kéo badge/màu; ảnh, PDF;
- xếp cây, khoá cây;
- trình chiếu, ghim màn hình, minimap, phím tắt;
- xuất/nhập JSON, PNG, nhập nhanh;

Đo P-2 (Claude, 2026-11-30 07:05–07:15; app dev cổng 7155 + `server-manual-test`, DB thử nghiệm, tài khoản thử nghiệm chủ board): tạo board "P-2 đo render" 120 thẻ qua API, thêm bộ đếm tạm vào `IdeaCard` và `BoardCanvas`, kéo một thẻ bằng chuột trong Browser pane. Trước sửa: 6 lượt `BoardCanvas`, 720 lượt `IdeaCard` (120 thẻ × 6; dev có StrictMode nên số gấp đôi lượt thật). Sau sửa: 6 lượt `BoardCanvas`, 4 lượt `IdeaCard`, đều của thẻ đang kéo. Thẻ vẫn dời đúng (480,320 → 585,446 trên server). Đã bỏ bộ đếm tạm và xoá board thử. Mở chi tiết thiết kế bằng click thẻ và nút `gd-card-btn` có smoke `tree-panel` phủ.

**Kiểm tay #21 trên head `165cff8`** (Claude, 2026-11-30 10:15; máy Linux của chủ dự án, chủ dự án đồng ý dựng bằng Docker). Cách dựng: MongoDB tạm `mongo:7` trong Docker (cổng 127.0.0.1:27018, dữ liệu trong RAM), server chạy qua script bọc đặt biến môi trường, không sửa `server/.env`, không đụng Atlas; hai tài khoản mật khẩu mới `tester-owner`, `tester-editor` chỉ cho lần này. Client là **bản build** của `165cff8` qua `vite preview` (cổng 7156), vì `vite dev` dừng với ENOSPC (hết hạn mức file watcher). Owner dùng `localhost`, editor dùng `[::1]`. Board game-design "R21 kiểm tay", hai thẻ Dash, Stamina. Sau khi kiểm đã dừng container, xoá script, mật khẩu và `.claude/launch.json`; image `mongo:7` còn trên máy.

| Ca | Kết quả |
|---|---|
| R21-1: owner gõ Tóm tắt trong form thiết kế của Dash (chưa lưu); editor nhích Stamina bằng Shift+↓ | Đạt: thẻ Stamina dời trên màn hình owner, form vẫn giữ chữ đang gõ |
| R21-4: editor mở form của Dash, đổi tên thành `Dash PEER`, điền goal, Lưu; owner (form còn tên `Dash`, goal trống) bấm Lưu | Đạt: `GET /api/boards/:id` trả thẻ 1 `title: Dash PEER`, `design.goal: peer goal`, `desc: owner summary`. Tải lại: form editor hiện đủ ba giá trị |
| R21-2: owner mở Impact từ thanh trên, chọn Stamina; editor nhích Stamina | Đạt: ô select vẫn Stamina |
| R21-2: editor xoá Stamina (phím Delete) | Đạt: ô select rơi về `Dash PEER`. Editor Ctrl+Z khôi phục thẻ thì ô select trở lại Stamina |
| R21-3: phím tắt board sau khi listener gắn một lần (editor): Shift+mũi tên, Delete, Ctrl+Z, Ctrl+Shift+Z | Đạt: nhích 10px mỗi lần, xoá, khôi phục, xoá lại; khớp dữ liệu server |
| Console hai phiên | Chỉ có 401 của `/api/auth/me` trước khi đăng nhập |

Chưa kiểm: dán ảnh (listener `paste`, R21-3), Ctrl+Z ở trang Bàn tính, R21-5. Ghi nhận ngoài #21: M-5 (mục 4.1). Khi click nút "Lưu chi tiết" bằng tham chiếu phần tử, công cụ trình duyệt cuộn nút vào khung nhìn và cả trang bị lệch (panel nằm giữa màn hình) cho tới khi tải lại; chưa xác định người dùng có gặp được không (ví dụ Tab tới nút nằm ngoài khung), chưa ghi thành phát hiện.

## 7. Thư mục chính, worktree và thay đổi chưa commit (đối chiếu 2026-11-30 07:29)

**Cập nhật 2026-12-07 (Claude):** thư mục chính ở `fix/code-review-group-8` (#46, đã commit `508f7c7` và push), tách từ `fix/code-review-group-7` `9a590dc` (#45). Nhánh `fix/code-review-group-7` (#45, đã commit `991e562` và push), tách từ `fix/code-review-group-6` `1a3d399` (#44). Nhánh `fix/code-review-group-6` (#44, đã commit và push) tách từ `fix/code-review-group-5` (#43), tách từ `fix/code-review-group-4` (#42), tách từ `fix/code-review-group-3` (#41), tách từ `fix/code-review-group-2` (#40), tách từ `fix/code-review-quick-wins` (#39), mà #39 tách từ `main` `16883ff`. Cả bốn nhánh đã commit và push. `conversation/ui-bug-survey/` chưa track (của phiên khác). Phần dưới là đối chiếu cũ, giữ để tra cứu.

Thư mục chính ở `fix/l1-exhaustive-deps` (#21), từ `main` `3465f0d`. Commit tracker của #21 gồm dòng Codex 07:32 và các dòng Claude 07:35 chưa commit trước đó. Nhánh `fix/sync-r5-7a-r4-5` giữ trên GitHub. Dev server `server-manual-test` + `client` vẫn chạy code thư mục chính trên DB thử nghiệm.

Bản ghi review #17 của Codex (07:02) được commit nguyên văn trong PR tài liệu `docs/tracker-after-17`.

| File | Nội dung | Tác giả |
|---|---|---|
| `.claude/launch.json` | Cấu hình dev server trên máy local, thuộc thư mục Git bỏ qua; không có trong PR | Claude |
| `.codex/`, `fs-probe-harmless.txt`, các file mới trong `conversation/` | Chưa track, ngoài phạm vi các PR | — |

Đã dọn (2026-11-29 19:17, Claude): patch M-1 cũ trong `useLiveSync.js` và test (bản ghim 4 trường, đã bị `09f7754` thay; lưu bản sao ở scratchpad của phiên) đã bỏ; `AGENTS.md` và hai file tài liệu cũ trả về như nhánh rồi nhận bản của `main` khi chuyển nhánh; thư mục chính chuyển từ nhánh cục bộ `refactor/2.9b-ideamap-compose` (`0cd1d94`) về `main`, fast-forward tới `71d96d5`. `conversation/` còn nguyên.

Worktree (đều thuộc PR đã merge; xoá được khi chủ dự án đồng ý):

| Đường dẫn | Nhánh / commit | Tình trạng |
|---|---|---|
| `.claude/worktrees/r5-3` | `fix/r5-3-undo-keeps-peer-changes` `e35364d` (#12) | `client/node_modules`, `server/node_modules` là symlink chưa track tới `r3-trial` |
| `.claude/worktrees/r3-trial` | detached `1b1863d` (#10) | **10 file sửa tay** để thử R5-3; lỗi thời vì bản chính thức đã vào `main`. Dev server thử nghiệm `server-r3-test`/`client-r3` từng chạy ở đây (đã dừng) |
| `.claude/worktrees/r3-1` | `refactor/2.9-cleanup` `43f8ffa` (#7) | Sạch |
| `.claude/worktrees/d1` | `docs/d1-refactor-tracking` `d6201a6` (#11) | Sạch |
| `.claude/worktrees/agent-a34c196e17bbc6c5a` | `refactor/1.4-split-board-payload` `f45cec9` (#5) | Sạch; có `client/node_modules`, `server/node_modules` chưa track |
| `.claude/worktrees/agent-a58ad49e0cbec1531` | `refactor/3.2-split-gd-panels` `2d7c509` (#8) | Sạch; có `client/node_modules`, `server/node_modules` chưa track |
| `.claude/worktrees/agent-adb894a49c102ab3e` | `refactor/5.1-api-client` `61fd73d` (#6) | Sạch; có `client/node_modules`, `server/node_modules` chưa track |
| `/private/tmp/board-tools-pr9-r55` | `refactor/7.2-docs` `c6a76ab` (#9) | Sạch |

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
| 2026-11-29 22:00 | Codex | #12 | Xác nhận R12-12, merge đúng head và theo dõi CI main | 2/2 test hồi quy đạt, CI PR 46275491788 đạt. Merge commit 48b4f6c có hai cha 71d96d5 và e35364d, tree d296e52 trùng head PR. CI main 46275699524 đạt. |
| 2026-11-29 22:04 | Claude | — | Rà tracker sau khi #12 merge (`48b4f6c`) | Chưa sửa gì ngoài dòng này. Lệch với thực tế: R12-1, R12-2, R12-4..R12-12 vẫn ở 4.1 với ghi chú "chờ Codex xác nhận"/"chặn merge"; R12-3, R5-3, R5-7(b), R5-5, D-1 đã xong nhưng chưa chuyển sang 4.2; mục 2 (việc còn lại), bảng mục 3 (#8, #9 "sẵn sàng merge"), mục 7 (thư mục chính ở `71d96d5`, worktree) đã cũ; worktree `r3-trial` còn bản sửa R5-3 áp tay chưa commit. Việc thật còn mở: R5-7(a), M-2, M-3, M-4, P-1, P-2, P-3, L-1, L-2, R4-5 a–c, task 3.3 (i18n). Chờ chủ dự án đồng ý trước khi đóng mã |
| 2026-11-29 22:08 | Codex | #4–#12 | Đối chiếu sau merge, cập nhật mục 1–4 và 7 | Chuyển 16 phát hiện sang 4.2 kèm SHA và bằng chứng; giữ R5-7(a), R4-5(a–c) và các P3 ở 4.1. Main ở 48b4f6c; r3-trial còn 10 file sửa tay. |
| 2026-11-29 22:10 | Claude | #4–#12 | Đối chiếu bản dọn tracker của Codex (22:08) | Đúng: 4.1 còn 10 mục P3 (R5-7(a), R4-5 a–c, M-2, M-3, M-4, P-1, P-2, P-3, L-1, L-2); 4.2 có thêm 16 mục (R12-1..R12-12, R5-3, R5-5, R5-7(b), D-1), không mất dòng đóng cũ nào; mục 2, 3, 7 khớp `main` `48b4f6c`. `git diff --check` đạt. Chưa commit |
| 2026-11-29 22:11 | Claude | tài liệu | Commit bản dọn tracker sau #12 (của Codex 22:08 và dòng đối chiếu của Claude) lên nhánh `docs/tracker-after-pr12`; push; mở PR tài liệu | Chỉ `docs/refactor-tracking.md`. `git diff --check` đạt. Merge do chủ dự án bấm |
| 2026-11-29 22:12 | Claude | #13 | Mở PR tài liệu [#13](https://github.com/chauipp/board-tools-38/pull/13) từ `docs/tracker-after-pr12` (`e314e65`); ghi #13 vào bảng mục 1 | Chỉ `docs/refactor-tracking.md`, không đổi code. Chờ CI; merge do chủ dự án bấm |
| 2026-11-29 22:15 | Claude | #13 | Dọn tracker theo trạng thái thực tế | Thêm khối Hiện trạng có giờ cập nhật (và luật 4 nhắc sửa nó); mục 1 ghi #13 CI đạt; mục 2 gộp thành bảng lịch sử merge #4–#12 (bỏ bàn giao #7 đã xong, chỉ chỗ đọc nguyên văn); mục 3 sửa trạng thái 2.9, 3.3; mục 5 đưa 6 đoạn rời vào bảng, sắp theo thời gian, thêm CI sau #11, #12, #13; mục 7 ghi đúng nhánh thư mục chính và đủ 8 worktree. Không xoá phát hiện hay dòng nhật ký nào |
| 2026-11-29 22:19 | Claude | #13 | Review PR #13 theo yêu cầu chủ dự án (head `1554aac`, chỉ `docs/refactor-tracking.md`) | Không có lỗi chặn merge. Đã đối chiếu: tập mã phát hiện ở mục 4 giữ nguyên (chỉ tách R5-7 thành (a)/(b)), 16 mã chuyển sang 4.2, 4.1 còn 10 mã P3; 12 commit sửa đều nằm trong `main`; tree `48b4f6c` = tree `e35364d` = `d296e52`; giờ merge #4–#12 và các run CI khớp GitHub; 8 worktree và 10 file sửa tay ở `r3-trial` khớp máy; không mất dòng nhật ký; `git diff --check` đạt; CI #13 trên `1554aac` đạt (run 46277367829). Góp ý nhỏ, chưa sửa: (1) 16 dòng mới ở 4.2 mất cột Mức/Nguồn (các dòng cũ ghi `· P1` cạnh commit); (2) R5-3 ghi merge commit `48b4f6c` làm commit sửa; (3) khối Hiện trạng và dòng #13 mục 1 còn ghi CI "chạy lại", mục 5 thiếu dòng CI `1554aac`, cột Head của #13 ghi tên nhánh; (4) mục 7 ghi ba worktree `agent-*` "Sạch" nhưng cũng có `node_modules` chưa track như `r5-3`; (5) ghi chú mục 1 còn "395 dòng (trên #10)". Dòng này chưa commit, trên nhánh `docs/tracker-after-pr12` |
| 2026-11-29 22:20 | Claude | #13 | Sửa 5 góp ý không chặn của bản review #13 lúc 22:19 | 16 dòng mới ở 4.2 có lại mức và nguồn (lấy từ 4.1 tại `48b4f6c`); R5-3 ghi `2a26742` + chuỗi R12, merge `48b4f6c` chỉ là đường vào `main`; #13 ghi head SHA, CI `1554aac` run 46277367829 (Hiện trạng, mục 1, mục 5); ba worktree `agent-*` ghi `node_modules` chưa track; ghi chú mục 1 "trên `main` từ #10". Giữ nguyên dòng review 22:19 |
| 2026-11-29 22:22 | Claude | #13 | Kiểm lại commit sửa góp ý `f40ed7c` theo yêu cầu chủ dự án | Cả 5 góp ý của bản review 22:19 đã sửa đúng: mức và nguồn của 16 dòng ở 4.2 khớp bảng 4.1 tại `48b4f6c`, cột Vấn đề và Kiểm chứng không đổi; R5-3 ghi `2a26742` + chuỗi R12; #13 ghi head SHA và CI `1554aac` (run 46277367829) ở Hiện trạng, mục 1, mục 5; ba worktree `agent-*` ghi `node_modules` chưa track; ghi chú mục 1 đã sửa. Mục 4 vẫn 10 mở / 42 đóng. `git diff --check` đạt. CI trên `f40ed7c` (run 46277926362) đang chạy lúc kiểm. Dòng này chưa commit, trên nhánh `docs/tracker-after-pr12` |
| 2026-11-29 22:25 | Codex | #13 | Review `f40ed7c` so với `main` `48b4f6c` và kiểm CI trên GitHub | Đủ điều kiện merge. Chỉ đổi tracker; giữ toàn bộ nhật ký và 26 mục đã đóng cũ, thêm 16 mục đã đóng có SHA nằm trong `main`, còn 10 mục P3. `git diff --check` đạt; CI 46277926362 đạt. Cập nhật CI, người merge #12 và ghi chú worktree trong bản cục bộ chưa commit. |
| 2026-11-29 22:27 | Claude | #13 | Xác nhận merge #13; đưa thư mục chính về `main` | GitHub: MERGED 2026-11-29 22:26, merge commit `2fc5416`, head `f40ed7c` (chủ dự án bấm). Thư mục chính `git switch main` + `pull --ff-only` tới `2fc5416`, mang theo các dòng tracker chưa commit của Codex/Claude (22:22–22:25). CI `main` run 46278466012 đang chạy lúc ghi. Cập nhật Hiện trạng, mục 1, 2, 7. Chưa commit |
| 2026-11-29 22:36 | Claude | #14 | Sửa P-3, L-2, P-1, M-3, M-4 trên nhánh `fix/p3-small-batch` (từ `main` `2fc5416`); test đỏ trước cho P-1, M-4; `verify`; kiểm tay M-3, M-4; commit; push; mở [#14](https://github.com/chauipp/board-tools-38/pull/14) | `8763f95` + commit tracker. `verify` exit 0 (client 908, server 225, 6 smoke, lint 0/41). Đổi dev server sang code thư mục chính. Các mã vẫn ở 4.1 tới khi #14 merge. Chưa kiểm tay tải PDF thật |
| 2026-11-29 22:40 | Claude | #14 | Review PR #14 theo yêu cầu chủ dự án (head `dd111ce`, code `8763f95`) | Không có lỗi chặn merge. Đọc toàn bộ diff 18 file; chạy lại `api.test.js`, `useCardEditForm.test.js`, `card-edit.test.js`: 41/41 đạt; CI #14 trên `dd111ce` đạt (run 46279355834), CI `main` `2fc5416` đạt (run 46278466012). Đã đối chiếu: 7 hook hết `depsRef`/`bind`, ba hook còn `bind` là hook được `bind-all.js` gọi thật; `IdeaMap.jsx` 387 dòng; msgid Lingui của câu báo lỗi PDF không đổi; `.edit-dock > .gd-panel` thắng `.snapshot-panel` và `.gd-insights-panel`/`.gd-impact-panel` về độ ưu tiên; `EditDock` đứng trước `IoDrawer` cùng cha nên `~` khớp, dock chỉ render khi có nội dung; hai câu README khớp code. Chưa ai kiểm: tải PDF thật qua `request()` + `FormData` (P-1). Góp ý nhỏ, chưa sửa: (1) lỗi ném ra sau khi tải xong (lúc `store.commit`) không còn hiện alert như trước; (2) số 275px của dock lặp lại trong luật `.io-drawer`; (3) bảy hook còn dòng trống sau dấu `{`; (4) tracker: mục 7 còn ghi "ngoài phạm vi PR #13", Hiện trạng và mục 1–2 còn ghi CI `main` 46278466012 "đang chạy", mục 2 không còn ghi ai merge #4–#7. Dòng này chưa commit, trên nhánh `fix/p3-small-batch` |
| 2026-11-29 22:42 | Claude | #14 | Kiểm tay tải PDF thật (P-1) theo review 22:40; sửa góp ý 1–4 | PDF nhỏ: 201, thẻ lưu server, file đọc lại được; PDF 31MB: alert giới hạn, không tạo thẻ; thẻ thử đã hoàn tác. Code: alert cho lỗi lúc dựng thẻ sau tải xong (như cũ); `--edit-dock-w` thay số 275px lặp; bỏ dòng trống thừa ở 5 hook. Tracker: CI `main` `2fc5416` xanh, mục 7 ghi #14, mục 2 ghi ai merge #4–#13. Giữ nguyên dòng review 22:40 |
| 2026-11-29 22:46 | Claude | #14 | Kiểm lại commit sửa góp ý `18e2966` theo yêu cầu chủ dự án | Không có lỗi chặn merge; cả 4 góp ý của review 22:40 đã sửa đúng, không phát sinh lỗi mới. Đọc diff `dd111ce..18e2966` (9 file): đoạn dựng thẻ PDF bọc lại `try`/alert; `--edit-dock-w` khai một chỗ ở `docks.css`, dùng cho dock, khoảng né của `.io-drawer` và luật ≤560px, không còn số 275px lặp trong CSS; 5 hook bỏ dòng trống; tracker ghi CI `main` xanh, mục 7 ghi #14, mục 2 ghi người merge #4–#13. `git diff --check` đạt. CI #14 trên `18e2966` đạt (run 46280071179). Kết quả kiểm tay tải PDF (P-1) do tác giả ghi ở mục 6; Claude review không chạy lại. Dòng này chưa commit, trên nhánh `fix/p3-small-batch` |
| 2026-11-29 22:49 | Codex | #14 | Đối chiếu diff với năm mục P3, CI và kết quả verify độc lập | Sẵn sàng merge tại `18e2966`. Góp ý bổ sung ca nhập nháp thật ở M-4 (mục 4.1). Kiểm tay PDF và bố cục do Claude thực hiện, xem mục 6. |
| 2026-11-29 22:50 | Claude | #14 | Bổ sung test M-4 theo góp ý của Codex (22:49) | Test "không ghi đè chữ đang gõ" gõ "Nháp" trước khi nhận tên B của người kia, rồi kiểm ô vẫn "Nháp" và `origin.title` vẫn A. Xanh trên code; đỏ trên bản thử nạp lại form khi tên thẻ đổi lúc đang sửa (đã trả code về nguyên). Chỉ đổi test. Giữ nguyên các dòng review 22:46/22:49 |
| 2026-11-30 05:42 | Claude | #14 | Ghi nhận merge #14 (chủ dự án bấm trên GitHub 22:52); chuyển thư mục chính về `main` | `70481dc`, CI `main` xanh (46280854601). P-3, L-2, P-1, M-3, M-4 chuyển sang 4.2. Không còn PR mở; 4.1 còn M-2, P-2, L-1, R4-5 (a–c), R5-7(a) |
| 2026-11-30 05:58 | Chủ dự án | #15 | Yêu cầu mở PR sửa R5-7(a) và R4-5 (a–c) | — |
| 2026-11-30 05:58 | Claude | #15 | Tái hiện và sửa R5-7(a), R4-5 (a), (b), (c) trên nhánh `fix/sync-r5-7a-r4-5` (từ `main` `70481dc`); test đỏ trước; đột biến; `verify`; kiểm tay (b) hai tài khoản kèm đối chứng code cũ; commit; push; mở [#15](https://github.com/chauipp/board-tools-38/pull/15) | `be21e17` + commit tracker. `verify` exit 0 (client 926, server 225, 6 smoke, lint 0/41). Các mã vẫn ở 4.1 tới khi #15 merge. Chưa kiểm tay (a), (c), R5-7(a) |
| 2026-11-30 06:03 | Claude | #15 | Review theo yêu cầu chủ dự án: đọc diff code `70481dc..3b91945` (7 file code, 3 file test, tracker), chạy lại ba file test | Không có lỗi chặn merge. CI #15 trên `3b91945` đạt (run 46320738485). `node --test` cho `save-queue`, `card-keys`, `useLiveSync`: 120/120. `git diff --check` đạt. Không chạy lại `verify`, đột biến hay kiểm tay. Lưu ý chính (R5-7(a)): board đã lưu ≥ 20 lần thì `recentSaveIds` luôn đầy, nên `assumeApplied` chạy cho mọi PUT lỗi mạng/5xx không có mã trong danh sách, kể cả PUT chưa tới server; hai người cùng tạo thẻ con của một thẻ có thể ra thẻ y hệt (cùng id, tên mặc định, vị trí) nên ca "giới hạn" là hai thẻ thành một khi PUT của mình lỗi mạng đúng lúc đó (code cũ giữ hai). Chấp nhận được ở P3, nên ghi rõ ở 4.1 và mô tả PR. Góp ý nhỏ: hẹn gửi lại (c) không huỷ khi rời board (vẫn lưu đúng board cũ, nhưng lỗi kéo dài thì chạy tới khi đóng tab); `unknown`/`sentLog` dài dần khi mất mạng lâu; Hiện trạng và mục 1 còn ghi "chờ CI". Dòng này chưa commit, trên nhánh `fix/sync-r5-7a-r4-5` |
| 2026-11-30 06:10 | Claude | #15 | Sửa góp ý review 06:03: R5-7(a) kiểm chính xác phần danh sách mã còn phủ (server lưu `recentSaveAt`, trả `recentSaveFrom`); tắt tự gửi lại khi rời board; giới hạn danh sách cú lỗi chưa rõ; tracker ghi CI đạt | `b0f29a1`. `verify` exit 0 (client 930, server 227, 6 smoke, lint 0/41). Kiểm MongoDB thật. Giữ nguyên dòng review 06:03 |
| 2026-11-30 06:13 | Claude | #15 | Kiểm lại commit sửa góp ý `b0f29a1` (head `59dca01`) theo yêu cầu chủ dự án: đọc diff `3b91945..59dca01`, chạy test client và server | Không có lỗi chặn merge; lưu ý chính và ba góp ý của review 06:03 đã xử lý đúng. CI #15 trên `59dca01` đạt (run 46321877840), PR CLEAN. `node --test` `save-queue` + `api`: 116/116; `npm test --prefix server`: 227/227; `git diff --check` đạt. Không chạy lại `verify` đầy đủ, đột biến, hay kiểm MongoDB thật. Đã đối chiếu: `recentSaveAt` đẩy và cắt cùng lệnh với `recentSaveIds`; mốc tăng đơn điệu (`nextUpdatedAt`) nên PUT có mốc ≥ `recentSaveFrom` mà không có mã thì chưa ghi; board cũ có mã mà chưa có mốc thì `recentSaveFrom` chỉ phủ hẹp hơn thực tế (an toàn); `recentSaveFrom` được bỏ ở mọi chỗ `recentSaveIds` được bỏ (PUT, xuất JSON, snapshot). Góp ý nhỏ, không chặn: PUT không mốc (nhập JSON) ghi `savedAfter` theo bản đọc trước lệnh ghi, nếu có lần lưu chen giữa thì mốc ghi cũ hơn thực tế; khi mục đó là mục đầu danh sách, một PUT mất phản hồi bị đẩy khỏi danh sách có thể bị coi là chưa ghi và nhân đôi thẻ như trước PR. Dòng này chưa commit, trên nhánh `fix/sync-r5-7a-r4-5` |
| 2026-11-30 06:17 | Codex | #15 | Review `70481dc..59dca01`, đối chiếu CI và tái hiện hai ca bằng hàng đợi lưu | CI run 46321877840 đạt. R15-1 chặn merge; R15-2 cùng tạo bản sao. Chi tiết và tiêu chí kiểm ở mục 4.1. |
| 2026-11-30 06:22 | Claude | #15 | Sửa R15-1 và R15-2 theo review Codex 06:17; test đỏ trước theo đúng tiêu chí đóng ở mục 4.1 | `89cf5fb`. R15-1: bỏ giới hạn 20 mục của `unknown` (do chính `b0f29a1` thêm), gộp lần tự gửi lại cùng nội dung vào một mục. R15-2: `sameContent`. `verify` exit 0 (client 934, server 227, 6 smoke, lint 0/41). Các mã vẫn ở 4.1 tới khi Codex review lại và #15 merge. Giữ nguyên các dòng 06:13, 06:17 |
| 2026-11-30 06:25 | Codex | #15 | Đối chiếu CI, kiểm đỏ/xanh R15-1/2, tái hiện R15-3 và chạy đối chứng | `44631f8`, CI run 46322985610 đạt. Chờ sửa R15-3 trước khi merge. |
| 2026-11-30 06:30 | Claude | #15 | Sửa R15-3 theo review Codex; test hồi quy đỏ trước | `369caa4`: gộp lần tự gửi lại chỉ khi bản thực gửi sau `prepare` không đổi. `verify` exit 0 (client 935, server 227, 6 smoke, lint 0/41). Giữ nguyên dòng review của Codex |
| 2026-11-30 06:32 | Codex | #15 | Kiểm R15-3 với layout thật trên hai head; đối chiếu CI; kiểm nhánh retry có cùng nội dung | `5c84a9a`: MERGEABLE/CLEAN, CI 46323643767 đạt. R15-3 đã sửa, R15-4 P3: một PUT thừa, dữ liệu đúng. Đủ điều kiện merge. |
| 2026-11-30 06:35 | Claude | #15 | Chủ dự án báo đã merge; đối chiếu GitHub | GitHub API: #15 vẫn `open`, `merged: false`, head `5c84a9a`, `mergeable_state: clean`, CI đạt. Chưa chuyển mã sang 4.2, chưa đổi thư mục chính sang `main`. Giữ nguyên dòng Codex 06:32 và R15-4 (chưa commit) |
| 2026-11-30 06:40 | Claude | #15 | Ghi nhận merge #15 (chủ dự án bấm trên GitHub 06:35); chuyển thư mục chính về `main` | `5ca16d0`, CI `main` run 46324116718 xanh. Chuyển R15-1, R15-2, R15-3, R4-5, R5-7(a) sang 4.2; R15-4 còn mở. Thư mục chính sang nhánh `docs/tracker-after-15` từ `main`. Giữ nguyên dòng Codex 06:32 và dòng Claude 06:35 (lúc đó GitHub chưa báo merge) |
| 2026-11-30 06:55 | Claude | #17 | Sửa R15-4 theo yêu cầu chủ dự án; test hồi quy đỏ trước | `bc1906e`: mục gộp trỏ sang bản vừa gửi. +1 test R15-3 dùng `arrangeLockedTrees` thật. `verify` exit 0 (client 937, server 227, 6 smoke, lint 0/41). Nhánh tách từ #16 để tracker không xung đột; R15-4 ở 4.1 tới khi #17 merge |
| 2026-11-30 07:02 | Codex | #16, #17 | Review code `bc1906e`, chạy hai test đối chứng và verify trên head `4a73226` | R15-4 đã xác nhận, chờ merge để đóng. Hai PR CLEAN, CI #16 46324513083 và #17 46326220733 xanh. Merge #16 trước, rồi #17. |
| 2026-11-30 07:10 | Claude | #16, #17 | Ghi nhận merge #16 (`c6554ca`, 07:06) và #17 (`06b6658`, 07:07), chủ dự án bấm trên GitHub; chuyển thư mục chính về `main` | Chuyển R15-4 sang 4.2. CI `main` run 46326950358 và 46326968176 đang chạy lúc ghi, chưa xác nhận xanh. Commit nguyên văn dòng Codex 07:02 |
| 2026-11-30 07:16 | Claude | #19 | Đo P-2 theo yêu cầu chủ dự án, sửa nguyên nhân, thêm smoke đếm render | Board 120 thẻ: trước sửa mọi thẻ render lại ở mỗi lượt kéo (720 lượt), sau sửa chỉ thẻ đang kéo. `5276bf0`. `verify` exit 0 (client 937, server 227, 6 smoke, lint 0/41). CI `main` của #16, #17 đã xanh. Nhánh tách từ #18; P-2 ở 4.1 tới khi #19 merge |
| 2026-11-30 07:19 | Codex | #18 | Đối chiếu diff tài liệu, lịch sử Git và các run CI | Head `4f2cd7a` CLEAN, verify 46327073237 đạt, đủ điều kiện merge trước #19. R15-4 đóng đúng. Đính chính dòng 07:10: CI main của #16 và #17 đã xanh từ 07:08:34 và 07:08:54 (+07). |
| 2026-11-30 07:22 | Claude | #18, #19 | Đối chiếu đính chính 07:19 của Codex | Đúng: run 46326950358 xong 07:08:34, 46326968176 xong 07:08:54. Nguyên nhân là mốc giờ: Claude đọc CI trước 07:08:22, lúc cả hai còn chạy, rồi ghi dòng đó là 07:10, sau lúc CI xong; câu "đang chạy lúc ghi" đúng với lúc đọc. Giữ nguyên dòng 07:10 (luật không xoá dòng). Từ nay lấy mốc giờ từ đồng hồ máy lúc ghi. Commit nguyên văn dòng Codex 07:19 |
| 2026-11-30 07:27 | Codex | #19 | Review P-2 trên `6027809`, code `5276bf0` | Đếm trực tiếp lời gọi IdeaCard trong smoke jsdom 120 thẻ: callback cũ 240 lượt trên 120 thẻ, head 2 lượt trên một thẻ. Smoke tree-panel đạt; verify exit 0, client 937, 6 smoke, server 227, lint 0/41. CI 46328568574 xanh trên đúng head. #18 đã merge tại `6457dae`; cây trùng `4f2cd7a`. Đủ điều kiện merge, đóng P-2 khi vào main. |
| 2026-11-30 07:29 | Claude | #18, #19 | Ghi nhận merge #18 (`6457dae`, 07:25) và #19 (`aba74d3`, 07:28), chủ dự án bấm trên GitHub; chuyển thư mục chính về `main` | Chuyển P-2 sang 4.2, task 2.8 xong. CI `main` của #18 xanh (46328841645); của #19 (46329097911) còn chạy lúc 07:29:10. Commit nguyên văn dòng Codex 07:27 |
| 2026-11-30 07:32 | Codex | #20 | Review tài liệu trên `a933b4b` | Đóng P-2 đúng; cây #19 trùng head đã review. CI main #18/#19 và verify #20 xanh. P3 mục 6: bỏ dòng P-2 trong “Chưa kiểm”; phép đo bằng bộ đếm render đã mô tả ở đoạn ngay dưới. Đủ điều kiện merge. |
| 2026-11-30 07:35 | Claude | #20 | Ghi nhận merge #20 (`3465f0d`, 07:34, chủ dự án bấm); sửa góp ý P3 của Codex 07:32 | Bỏ dòng P-2 khỏi danh sách "Chưa kiểm" ở mục 6 (phép đo đã ghi ở đoạn "Đo P-2"). CI `main` của #19 xanh lúc 07:30:07 (46329097911); của #20 (46329714708) còn chạy lúc 07:34:44. Thư mục chính về `main` `3465f0d`. Chưa commit: gộp vào commit tracker của việc kế tiếp, không mở PR tài liệu riêng. Giữ nguyên dòng Codex 07:32 |
| 2026-11-30 07:42 | Claude | #21 | Sửa L-1 theo yêu cầu chủ dự án | `9f36292`: 41 → 0 cảnh báo (sửa 25, giữ 16 kèm lý do). `verify` exit 0 (client 937, server 227, 6 smoke). CI `main` của #19, #20 xanh. Commit tracker gồm luôn dòng Codex 07:32 và dòng Claude 07:35 (chưa commit trước đó); L-1 ở 4.1 tới khi #21 merge |
| 2026-11-30 07:45 | Claude | #21 | Rà mục 1–3 theo câu hỏi của chủ dự án ("cập nhật hết vào tracker chưa") | Bảng plan còn ghi task 5.1 "Còn P-1" và 2.9 "Còn L-2", dù cả hai đã đóng ở #14; ghi chú của #7, #9, #10, #15 trong bảng PR còn ghi mã "còn mở". Đã sửa bảng plan, giữ ghi chú cũ và ghi thêm nơi đóng. Theo tracker, sau #21 chỉ còn M-2, task 3.3, bốn đề xuất ngoài plan (đều chờ chủ dự án) và việc dọn máy |
| 2026-11-30 07:47 | Chủ dự án | — | Yêu cầu ghi hết việc còn lại vào tracker trước khi làm tiếp | — |
| 2026-11-30 07:47 | Claude | #21 | Ghi mục 3.1 "Việc còn lại sau chuỗi refactor" | Bốn nhóm: A chờ quyết (M-2, 3.3, bốn đề xuất, kèm câu hỏi và lựa chọn), B dọn máy (8 worktree, 26 nhánh remote, dev server), C chưa kiểm tay, D cách làm đã thống nhất. Khối hiện trạng trỏ về 3.1. Chưa bắt đầu việc nào trong 3.1 |
| 2026-11-30 08:50 | Claude | #21 | Review #21 theo yêu cầu chủ dự án (head `5ff227c`, so với `origin/main` `3465f0d`) | Trên head: `eslint .` 0 cảnh báo; `eslint --no-inline-config` còn 21 (16 của #21 trên 11 dòng, 5 có từ trước); client 937 đạt; build đạt. Chưa chạy smoke và server test. Không thấy thay đổi hành vi trong 25 chỗ sửa deps (các setter là `useState`, ref từ `useBoardRefs`, `workspace.update` = `controller.update`; `treeLockOwners`, `selectionBounds`, `rectsOf` chỉ đọc đúng các mảng được truyền). Sáu góp ý, không chặn merge, chưa ghi vào mục 4 (chờ chủ dự án quyết): (1) `GameDesignPanel.jsx:70` lý do tắt lint sai, deps vẫn có `nodes` nên form vẫn nạp lại khi board đổi (có từ trước); (2) `GameDesignImpactPanel.jsx:13` thẻ đang chọn bị đặt lại khi board đổi (có từ trước); (3) `useBoardKeyboard.js:121` tắt lint cả mảng deps, nên dùng `depsRef` sẵn có; (4) `useNodeMedia.js:38` ghi chú "chỉ đọc ref" sai, closure còn giữ `t`, `store`; (5) `useEdgeLayerHandlers.js:34` ghi chú sai, controller đổi theo `profile`; (6) bảng PR dòng #19 còn ghi CI "còn chạy". Dòng này chưa commit, nằm trên detached HEAD `5ff227c` ở thư mục chính |
| 2026-11-30 08:56 | Chủ dự án | #21 | Yêu cầu sửa cả sáu góp ý của review 08:50 | — |
| 2026-11-30 08:56 | Claude | #21 | Sửa sáu góp ý, ghi thành R21-1…R21-3 ở mục 4.1 | **Chưa commit**, thư mục chính ở detached HEAD `5ff227c` (= `origin/fix/l1-exhaustive-deps`): 6 file client + tracker. `npm run verify` exit 0: lint 0 cảnh báo, client 937, build, smoke đạt, server 227. Đổi hành vi có chủ ý: form thiết kế không nạp lại khi đang sửa dở; ô select Impact giữ thẻ đã chọn; ba listener (`keydown` board, `keydown` Calculator, `paste`) gắn một lần thay vì gắn lại theo deps. Chưa có test riêng cho R21-1, R21-2; chưa kiểm tay; chưa có Codex review |
| 2026-11-30 09:00 | Chủ dự án | #21 | Đồng ý commit các bản sửa R21 | — |
| 2026-11-30 09:00 | Claude | #21 | Commit R21-1…R21-3 | `dd2de2e` trên nhánh cục bộ `fix/l1-exhaustive-deps` (tạo từ `origin/fix/l1-exhaustive-deps` `5ff227c`); commit tracker này đi kèm, gồm cả dòng review 08:50 và các dòng 08:56. **Chưa push**: chờ chủ dự án đồng ý. `verify` 08:56 chạy trên đúng cây code của `dd2de2e` |
| 2026-11-30 09:09 | Chủ dự án | #21 | Đồng ý push | — |
| 2026-11-30 09:09 | Claude | #21 | Push `dd2de2e`, `95d6a40` lên `origin/fix/l1-exhaustive-deps` | `5ff227c..95d6a40`, không force. Chưa xem CI của head mới (máy không có `gh`). Dòng này và phần sửa khối Hiện trạng, bảng PR chưa commit: gộp vào commit tracker của việc kế tiếp |
| 2026-11-30 09:18 | Claude | #21 | Review lần hai trên head `95d6a40` (cả `9f36292` và `dd2de2e`), theo yêu cầu chủ dự án | `verify` exit 0 (lint 0 cảnh báo, client 937, build, 6 smoke, server 227). Đối chiếu từng chỗ sửa deps: setter thêm vào đều là setter `useState`; `rectsOf`, `selectionBounds`, `treeLockOwners` chỉ đọc các mảng được truyền; 7 dòng tắt lint của #21 khớp tracker. Bản thử jsdom tạm xác nhận R21-1, R21-2 chạy đúng. Phát hiện mới: **R21-4** (P2, do `dd2de2e`, đã tái hiện), **R21-5** (P3, có sẵn, chưa tái hiện); ghi ở mục 4.1, chưa sửa. Không sửa code. Chưa xem CI của head (máy không có `gh`). Tracker chưa commit |
| 2026-11-30 09:48 | Chủ dự án | #21 | Yêu cầu sửa R21-4 trên #21 ("sửa đi") | — |
| 2026-11-30 09:48 | Claude | #21 | Sửa R21-4 | `364e494` trên nhánh cục bộ `fix/l1-exhaustive-deps`: Lưu chỉ ghi trường mình đã sửa. +5 test (2 đỏ với logic cũ). `npm run verify` exit 0: lint 0 cảnh báo, client 942, build, 6 smoke, server 227. Commit tracker này gồm cả các dòng 09:09 và 09:18 chưa commit trước đó. **Chưa push.** R21-5 chưa đụng tới. Chưa kiểm tay |
| 2026-11-30 09:53 | Claude | #21 | Review `364e494` (bản sửa R21-4), theo yêu cầu chủ dự án | Đọc diff: `designNodeToSave` so form với bản nạp sau khi chuẩn hoá cả hai bằng cùng `nodes`, trường không đổi lấy từ thẻ hiện hành, khoá peer thêm được giữ; sau Lưu form nạp lại và mốc so được đặt lại. Không có phát hiện mới. `eslint .` 0 cảnh báo, client 942 đạt (chưa chạy lại build, smoke, server). Chưa kiểm tay, chưa xem CI. `364e494`, `1912427` chưa push. Dòng này chưa commit |
| 2026-11-30 09:58 | Chủ dự án | #21 | Đồng ý push; R21-5 tách sang PR riêng | — |
| 2026-11-30 09:58 | Claude | #21 | Commit nguyên văn dòng review 09:53 (`165cff8`), push `364e494`, `1912427`, `165cff8` | `95d6a40..165cff8`, không force. Chưa xem CI (máy không có `gh`). Dòng này chưa commit: gộp vào commit tracker của việc kế tiếp |
| 2026-11-30 10:09 | Claude | #21 | Xem CI của head `165cff8`; kiểm dây nối panel với bản sửa R21-4 ở mức component | CI run 46344174704 xanh. Bản thử jsdom tạm trên `GameDesignPanel` thật: 4 ca đạt (mục 5). Ghi nhận, không tính là phát hiện: mốc so của form chỉ đặt lại khi thẻ đã lưu quay về qua props (`saveDesignNode` → `store.commit` luôn làm vậy). **Chưa kiểm tay trên app dev:** máy này không có MongoDB cục bộ, không có `.claude/launch.json` và không có mật khẩu hai tài khoản test; chờ chủ dự án chọn cách dựng. Chưa có Codex review. Tracker chưa commit |
| 2026-11-30 10:10 | Chủ dự án | #21 | Đồng ý dựng MongoDB tạm bằng Docker để Claude kiểm tay | — |
| 2026-11-30 10:15 | Claude | #21 | Kiểm tay hai tài khoản trên bản build của `165cff8` | 6 ca ở mục 6 đều đạt: R21-1, R21-4, R21-2 (hai ca), phím tắt R21-3, console. Phát hiện mới ngoài #21: **M-5** (P2, có sẵn): bản build hiện mã thông điệp thô. Chưa kiểm: dán ảnh, Ctrl+Z Bàn tính, R21-5. Môi trường thử đã dọn (image `mongo:7` còn lại). Không sửa code. Chưa có Codex review. Tracker chưa commit |
| 2026-11-30 10:30 | Chủ dự án | #21 | Merge #21 trên GitHub | `bcee037`, head `165cff8` |
| 2026-11-30 10:30 | Claude | #21 | Ghi nhận merge #21 | Đóng L-1, R21-1…R21-4 (chuyển sang 4.2); bảng PR, lịch sử merge, khối Hiện trạng. CI `main` sau merge chưa xem (máy không có `gh`). Chưa commit: gộp vào commit tracker của việc kế tiếp, kèm phần kiểm tay và M-5 chưa commit của lượt trước |
| 2026-11-30 10:32 | Claude | #21 | Xem CI `main` sau merge | Run CI #80 trên `bcee037` thành công (1m50s), xem bằng trình duyệt. Đồng ý thứ tự việc kế tiếp: M-5 trước, R21-5 sau, mỗi việc một PR. Không sửa code |
| 2026-11-30 10:38 | Chủ dự án | — | Đồng ý làm M-5 trước rồi R21-5, mỗi việc một PR | — |
| 2026-11-30 10:38 | Claude | M-5 | Sửa M-5 (`b871593`) trên nhánh `fix/m5-i18n-catalog` từ `main` `bcee037` | Catalog: +32 chuỗi, −1 (`Email`), 32 bản dịch `en`. `client/i18n-check.mjs` vào `verify`: exit 1 với catalog cũ, exit 0 sau sửa. `npm run verify` exit 0: lint 0 cảnh báo, i18n khớp (346 chuỗi), client 942, build, 6 smoke, server 227. README ghi bước kiểm mới. Commit tracker gồm các dòng 10:30 và dòng 10:32 (commit nguyên văn). Chưa push, chưa có PR |
| 2026-11-30 10:40 | Claude | M-5 | Review `b871593` trên `fix/m5-i18n-catalog` | Không có phát hiện. `i18n:check` đạt (346 chuỗi) và cây làm việc sạch sau khi chạy; thêm thử một file có chuỗi mới thì bước kiểm đỏ, báo đúng chuỗi (file thử đã xoá). Đã đọc 32 bản dịch `en`. Không chạy lại `verify` đủ, chưa mở bản build trên trình duyệt. Đề nghị push và mở PR. Không sửa code; dòng này chưa commit |
| 2026-11-30 10:45 | Chủ dự án | M-5 | Đồng ý push | — |
| 2026-11-30 10:45 | Claude | M-5 | Push `fix/m5-i18n-catalog` (`b871593`, `24737b3`, `82d16db`) lên GitHub, nhánh mới | Chưa có PR: máy không có `gh`, chủ dự án mở PR trên GitHub. Dòng này chưa commit: gộp vào commit tracker kế tiếp (ghi số PR) |
| 2026-11-30 10:50 | Chủ dự án | #22 | Yêu cầu Claude mở PR; đăng nhập GitHub trong trình duyệt của app | — |
| 2026-11-30 10:50 | Claude | #22 | Mở PR #22 qua trình duyệt (máy không có `gh`) | Base `main`, head `fix/m5-i18n-catalog` `82d16db`, GitHub báo merge được. Dòng này cùng dòng 10:45 chưa commit: gộp vào commit tracker kế tiếp |
| 2026-11-30 10:50 | Claude | #22 | Xem head và CI của #22 | Head `82d16db`; so với `b871593` đã review chỉ khác `docs/refactor-tracking.md`. CI #81 trên PR #22 thành công (1m37s), xem bằng trình duyệt. Không còn gì chặn merge. Không sửa code; dòng này chưa commit |
| 2026-11-30 10:55 | Chủ dự án | #22 | Merge #22; yêu cầu làm tiếp | `c242924` |
| 2026-11-30 10:55 | Claude | — | Ghi nhận merge #22, đóng M-5; sửa R21-5 trên nhánh `fix/r21-5-panel-reload` từ `c242924` | Đổi mốc 10:55 (ghi nhầm) của hai dòng #22 thành 10:50 theo đồng hồ máy. R21-5: +3 test đơn vị, +1 ca smoke (đỏ khi bỏ bản sửa của từng panel). `npm run verify` exit 0: lint 0 cảnh báo, i18n khớp, client 945, build, 6 smoke, server 227. Chưa push, chưa có PR, chưa kiểm tay |
| 2026-11-30 10:57 | Claude | R21-5 | Review `2e09079` trên `fix/r21-5-panel-reload` | Không có phát hiện. Đã đọc diff hai panel, `mergeEditedKeys` và đường Lưu (`saveGameDesignFlow`/`saveGameDesignBalance` luôn `store.commit`, nên form nạp lại sau Lưu). Chạy lại: 8 test `game-design-form`, smoke `game-design-panels`, eslint các file đổi, đều đạt. Không chạy lại `verify` đủ, chưa kiểm tay. Đề nghị push và mở PR. Không sửa code; dòng này chưa commit |
| 2026-11-30 10:58 | Claude | R21-5 | Xem nhánh `fix/r21-5-panel-reload` trên GitHub | Nhánh chưa được push, chưa có PR và chưa có run CI nào. Chưa merge được. Dòng này chưa commit |
| 2026-11-30 10:59 | Chủ dự án | #23 | Yêu cầu push và mở PR | — |
| 2026-11-30 10:59 | Claude | #23 | Push `fix/r21-5-panel-reload` (`2e09079`, `3252722`), mở PR #23 qua trình duyệt | Base `main`. Tiêu đề lúc tạo bị GitHub lấy theo tên nhánh, đã sửa lại thành tiêu đề commit. Dòng này chưa commit: gộp vào commit tracker kế tiếp |
| 2026-11-30 11:02 | Claude | #23 | Xem head và CI của #23 | Head `3252722`; so với `2e09079` đã review chỉ khác `docs/refactor-tracking.md`. CI #83 trên PR #23 thành công (1m42s), xem bằng trình duyệt. Không còn gì chặn merge; chưa kiểm tay trên app. Không sửa code; dòng này chưa commit |
| 2026-11-30 11:04 | Chủ dự án | #23 | Merge #23 trên GitHub (giờ là lúc Claude fetch thấy) | `59a5d6e` trên `main` |
| 2026-11-30 11:06 | Claude | #23 | Ghi nhận merge #23, đóng R21-5; xem CI `main` | CI #82 trên `c242924` (#22) xanh, 1m50s. CI #84 trên `59a5d6e` đang chạy lúc ghi. Tracker sửa trên nhánh `docs/tracker-23-merged` từ `origin/main` (gồm cả các dòng 10:57–11:02 chưa commit); `main` cục bộ lệch `origin/main` (8 commit cũ riêng), không đụng tới. `npm run verify` trên `59a5d6e` exit 0: lint, i18n khớp (346 chuỗi), client 945, build, 6 smoke, server 227. Không sửa code; chưa commit |
| 2026-11-30 11:07 | Chủ dự án | #24 | Đồng ý commit, push tracker và mở PR | — |
| 2026-11-30 11:08 | Claude | #24 | Commit `f4d38c7`, push `docs/tracker-23-merged`, mở PR #24 qua trình duyệt | Base `main`, tiêu đề đúng tiêu đề commit. Dòng này chưa commit: gộp vào commit tracker kế tiếp |
| 2026-11-30 11:09 | Claude | #23 | Xem CI `main` sau merge #23 | CI #84 trên `59a5d6e` thành công (1m49s), xem bằng trình duyệt. CI #85 của PR #24 đang chạy. Dòng này chưa commit |
| 2026-11-30 11:11 | Claude | #24 | Review #24 (`f4d38c7`), xem CI | Chỉ đổi `docs/refactor-tracking.md`; nội dung khớp diễn biến (merge #23, đóng R21-5, CI #82). CI #85 trên PR #24 thành công (1m49s), xem bằng trình duyệt. Merge được. Khối Hiện trạng còn ghi CI #84 "đang chạy", cần sửa ở commit tracker kế tiếp. Dòng này chưa commit |
| 2026-11-30 11:11 | Chủ dự án | #24 | Merge #24 trên GitHub (giờ là lúc Claude fetch thấy) | `d56049b` trên `main` |
| 2026-11-30 11:11 | Claude | #24 | Ghi nhận merge #24 | CI #86 trên `d56049b` đang chạy lúc ghi. Không còn PR mở. Dòng này và các dòng 11:07–11:09 chưa commit (trên nhánh `docs/tracker-23-merged` cục bộ) |
| 2026-11-30 11:15 | Chủ dự án | — | "sửa hết 1 lượt": chọn làm M-2 (sửa câu gợi ý), task 3.3 (giữ nhãn tiếng Anh, không dịch file xuất), bốn đề xuất lớn, dọn máy | — |
| 2026-11-30 11:20 | Claude | M-2 | Sửa M-2 | `ae73682` trên `fix/m2-empty-board-hint` từ `d56049b`; smoke `board` thêm ca M-2, đỏ khi trả câu cũ |
| 2026-11-30 11:22 | Claude | — | Giao 3.3, ảnh, diff, Pointer Events cho bốn subagent Claude, mỗi cái một worktree | Không subagent nào sửa tracker, push hay mở PR |
| 2026-11-30 11:30 | Claude | — | Dọn máy | Xoá 27 nhánh GitHub đã merge (nhánh `SHA`): codex/drag-no-detail `eb2bcdb`; docs/d1-refactor-tracking `d6201a6`; docs/tracker-23-merged `f4d38c7`; docs/tracker-after-15 `f13aa3b`; docs/tracker-after-17 `4f2cd7a`; docs/tracker-after-19 `a933b4b`; docs/tracker-after-pr12 `f40ed7c`; feature/password-login `a18f858`; fix/l1-exhaustive-deps `165cff8`; fix/m5-i18n-catalog `82d16db`; fix/p2-card-memo `6027809`; fix/p3-small-batch `6820586`; fix/r15-4-extra-put `4a73226`; fix/r21-5-panel-reload `3252722`; fix/r5-3-undo-keeps-peer-changes `e35364d`; fix/sync-r5-7a-r4-5 `5c84a9a`; full-board-access `340927c`; invite-gmail `72a86cd`; refactor/0.2-smoke-scenarios `73fb0ea`; refactor/1.4-split-board-payload `f45cec9`; refactor/2.1-ideamap-stateless `c84964e`; refactor/2.9-cleanup `43f8ffa`; refactor/2.9b-ideamap-compose `1b1863d`; refactor/3.2-split-gd-panels `2d7c509`; refactor/5.1-api-client `61fd73d`; refactor/7.2-docs `c6a76ab`; refactor/integration-trial `82ae48e`. Xoá image `mongo:7`. 8 worktree cũ không còn trên máy này; không có dev server chạy |
| 2026-11-30 11:35 | Claude | — | TypeScript bước 1 | `1eed05e` trên `feat/typescript-checkjs` từ `d56049b`. `npm run verify` exit 0 (lint, i18n, typecheck, client 945, build, 6 smoke, server 227) |
| 2026-11-30 11:42 | Claude | — | Nhận bốn nhánh subagent | 3.3 `6b28bbd` (Claude gộp 2 commit vì commit đầu đỏ smoke một mình), ảnh `147f258` (Claude thêm `card-images` vào AGENTS.md), diff `8924201`, Pointer Events `5c5006a`. Đang chạy lại `verify` từng nhánh. Chưa push, chưa có PR. Tracker chưa commit. Mốc 11:15–11:35 ở các dòng trên là ước lượng (lúc làm không ghi đồng hồ máy); 11:42 lấy từ `date` |
| 2026-11-30 11:44 | Claude | — | Chạy lại `npm run verify` trên bốn nhánh subagent | Cả bốn exit 0. 3.3 `6b28bbd`: client 947, 6 smoke, server 227. Ảnh `147f258`: client 940, 7 smoke, server 247. Diff `8924201`: client 967, 6 smoke, server 235. Pointer `5c5006a`: client 948, 7 smoke, server 227. Claude chưa đọc kỹ từng dòng diff của bốn nhánh này; chưa có Codex review, chưa kiểm tay. Tracker chưa commit |
| 2026-11-30 11:55 | Chủ dự án | — | Đồng ý push sáu nhánh và mở PR | — |
| 2026-11-30 11:59 | Claude | #25–#30 | Push sáu nhánh (`56d115a` M-2 kèm commit tracker, `6b28bbd`, `1eed05e`, `5c5006a`, `147f258`, `8924201`), mở PR #25–#30 qua trình duyệt | Base `main` cả sáu; tiêu đề đã sửa theo commit. Dòng này chưa commit |
| 2026-11-30 12:05 | Claude | #25–#30 | Review sáu nhánh (`ae73682`, `6b28bbd`, `1eed05e`, `5c5006a`, `147f258`, `8924201`): tự đọc M-2, 3.3, TypeScript; ba nhánh lớn do subagent đọc, Claude đọc lại code để xác nhận | #25, #26, #27: không phát hiện (3.3: i18n check 724 chuỗi, lint, 947 test đạt khi chạy lại; `vi` msgstr = msgid). #28: R28-1. #29: R29-1, R29-2. #30: R30-1. CI các PR chưa xem. Dòng này chưa commit |
| 2026-11-30 13:35 | Claude | #28, #29, #30 | Chủ dự án báo #25, #26, #27 đã merge (`462c812`, `af01fac`, `7e77e7c`) và yêu cầu review ba PR còn lại; fetch, so head, thử merge vào `main` `7e77e7c` | Head ba PR không đổi từ lần review 12:05 (`5c5006a`, `147f258`, `8924201`): R28-1, R29-1, R29-2, R30-1 còn mở, chưa merge được. #28 xung đột với `main` (3 panel game-design), #29 xung đột (2 catalog `.po`), #30 gộp sạch. Bảng PR mục 1 và khối Hiện trạng chưa ghi ba lần merge. Dòng này chưa commit |
| 2026-11-30 13:48 | Claude | #28, #29, #30 | Sửa R28-1 (`6a1a46a`), R29-1 + R29-2 (`57b1925`), R30-1 (`479225f`); rebase ba nhánh lên `main` `7e77e7c` (#28: giữ bản i18n của 3 panel game-design và đổi `onMouseDown` → `onPointerDown`; #29: catalog lấy của `main`, `i18n:extract`, điền lại 6 chuỗi `en` của nhánh); `npm install` client trong ba worktree (thiếu `tsc` của #27); `npm run verify` từng nhánh; push `--force-with-lease` | `verify` exit 0 cả ba: #28 950 test client / 227 server, #29 942 / 252, #30 970 / 235, smoke đạt hết. Test mới của cả bốn phát hiện đỏ (hoặc treo, R30-1) với code cũ. Chờ review lại; chưa kiểm tay. Bảng PR, phát hiện, khối Hiện trạng đã cập nhật. Dòng này chưa commit |
| 2026-11-30 13:52 | Claude | #28, #29, #30 | Review lại sau sửa và rebase (`6a1a46a`, `57b1925`, `479225f`), xem CI | R28-1, R29-1, R29-2, R30-1: phần sửa đạt, không phát hiện mới chặn merge. Chạy lại: smoke `pointer-input` đạt; server `inline-images.test.js` + `routes/board-images.test.js` 25/25; client `remote-mirror.test.js` 12/12. Rebase #28 chỉ khác `main` ở `onMouseDown`→`onPointerDown` trên 3 panel; catalog #29 chỉ thêm 6 chuỗi, bỏ 1 chuỗi cũ. CI #96, #97, #98 thành công. Ghi chú nhỏ #28: pointerup bị nuốt (menu chuột phải gốc trên ô nhập) để `activePointerRef` giữ id chuột, chặn bút/cảm ứng tới lần nhả chuột hoặc blur kế tiếp. Chưa kiểm tay. Dòng này chưa commit |
| 2026-11-30 13:59 | Claude | #28 | Chủ dự án chọn sửa điểm nhỏ của review lại #28 (pointerup bị nuốt làm chặn bút/cảm ứng) trước khi merge. Sửa `75b8a4e` trên `feat/pointer-events`: pointermove của con trỏ đang giữ với `buttons` = 0 thì bỏ chốt; push (fast-forward từ `6a1a46a`) | Smoke ca 8 đỏ khi bỏ listener, xanh sau sửa. `verify` exit 0: 950 test client, 227 server, smoke đạt hết. CI head mới chưa xem. Chờ review. Dòng này chưa commit |
| 2026-11-30 14:01 | Claude | #28 | Review `75b8a4e` (nối tiếp `6a1a46a`), xem CI | Đạt, không phát hiện mới. `useViewportInput.js`: con trỏ đang giữ mà `pointermove` có `buttons` = 0 thì bỏ chốt. Chạy lại smoke `pointer-input`: đạt, gồm ca 8 (thẻ 3 x 80 → 120). CI #99 thành công (1m52s). Còn lại, không chặn: chuột mất pointerup mà không rê thì vẫn chặn tới lần rê/nhả/blur kế tiếp. Chưa kiểm tay cảm ứng/bút. Claude không merge; chủ dự án tự merge. Dòng này chưa commit |
| 2026-11-30 14:13 | Chủ dự án, Claude | #28, #29 | Chủ dự án báo đã merge #28 (`b57ffb1`); R28-1 đóng. Claude rebase #29 lên `b57ffb1` (xung đột chỉ ở danh sách kịch bản smoke trong README, `client/smoke-run.mjs`, AGENTS.md: giữ cả `pointer-input` và `card-images`), `npm run verify`, push `--force-with-lease` `57b1925` → `bca9df6` | `verify` exit 0: i18n 729 chuỗi, 945 test client, 252 server, smoke đạt hết (gồm `pointer-input`, `card-images`). CI head mới chưa xem. Dòng này chưa commit |
| 2026-11-30 14:15 | Claude | #29 | Review bản rebase `bca9df6` (thay `57b1925`, trên `main` `b57ffb1`), xem CI | Đạt. `git range-diff` với bản đã review: commit sửa R29-1/R29-2 giống hệt; ba commit còn lại chỉ khác ở danh sách kịch bản smoke (README, `smoke-run.mjs`, `entry.jsx`, AGENTS.md: giữ cả `pointer-input` và `card-images`) và ngữ cảnh `onPointerDown` của #28. Không có handler chuột mới. Chạy lại: 25/25 test server phần ảnh, smoke `card-images` đạt. CI #101 thành công (1m48s). Chưa chạy migrate trên bản sao DB/R2. Dòng này chưa commit |
| 2026-11-30 14:24 | Chủ dự án, Claude | #29, #30 | Chủ dự án báo đã merge #29 (`029aa39`); R29-1, R29-2 đóng. Claude rebase #30 lên `029aa39`: xung đột ở README (mục `shared/`: giữ cả `board-files.js` và `board-diff.js`) và `client/smoke-run.mjs` (giữ cả `__uploads` + route POST file của #29 lẫn `__gets` + GET đếm của #30); đọc lại chỗ PUT đổi ảnh: gói diff dựng từ `content.nodes` đã đổi, `upsert` mang nguyên node. `npm run verify`, push `--force-with-lease` `479225f` → `7165c74` | `verify` exit 0: i18n 729 chuỗi, 968 test client, 260 server, smoke đạt hết. CI head mới chưa xem. Dòng này chưa commit |
| 2026-11-30 14:28 | Claude | #30 | Review bản rebase `7165c74` (thay `479225f`, trên `main` `029aa39`), xem CI | Đạt, merge được. `git range-diff` với bản đã review: commit định dạng diff và commit sửa R30-1 giống hệt; hai commit còn lại chỉ khác ở ngữ cảnh import của #29 (`inline-images.js`), dòng README mục `shared/` và `smoke-run.mjs` (giữ cả `__uploads` lẫn `__gets`). Đọc lại PUT trong `server/routes/boards.js`: gói diff dựng từ `content` sau bước đổi ảnh base64 ra file, restore snapshot vẫn gọi `forgetBoardState`. Chạy lại: 260 test server, 12 test `remote-mirror` đạt. CI #103 xanh. Chưa kiểm tay hai tài khoản; migrate ảnh #29 chưa chạy trên bản sao DB/R2. |
| 2026-11-30 14:32 | Chủ dự án, Claude | #30 | Chủ dự án báo đã merge #30 (`e966f58`); R30-1 đóng. Claude chuyển các thay đổi tracker chưa commit (11:59 → nay, của cả Claude và dòng review lại) sang nhánh `docs/tracker-25-30-merged` từ `e966f58`; tracker trên `main` không đổi từ `56d115a` nên không xung đột | Chuỗi #25–#30 xong. Còn: migrate trên bản sao DB+R2 trước khi deploy, kiểm tay #28/#29/#30 |
| 2026-12-03 10:26 | Claude | — | Rà soát chất lượng code toàn repo (7 hạng mục) theo yêu cầu chủ dự án, bốn lượt rà song song trên `main` `16883ff`; Claude đọc lại code để xác nhận mọi mục mức cao | 55 phát hiện (CQ-1…CQ-55) cùng PNG export thiếu nét vẽ, ghi ở mục 4.3; báo cáo đầy đủ ở `conversation/repo-code-review/26-12-03_10-26-24.md`. Không sửa file nào |
| 2026-12-03 10:45 | Chủ dự án | — | "ghi vào docs, bắt đầu sửa từ nhóm 1" | Nhóm 1: CQ-1, 2, 3, 4, 5, 7, 19 (phần `Set`), 22, 24, 30 |
| 2026-12-03 11:23 | Claude | #39 | Sửa nhóm 1 trên `fix/code-review-quick-wins` (từ `16883ff`), commit `8c632c2`. CQ-5 sửa hẹp hơn báo cáo: giữ nhánh gửi lại để hàng đợi không kẹt. Fixture `board-fields.test.js` trả `{ _id }` vì restore giờ coi `null` là board đã xoá | Mỗi mục có test đỏ trước, xanh sau. `npm run verify` exit 0 (mục 5). Chưa kiểm tay |
| 2026-12-03 11:25 | Claude | #39 | Chủ dự án yêu cầu commit và mở PR: push `fix/code-review-quick-wins`, mở [#39](https://github.com/chauipp/board-tools-38/pull/39) (base `main`) bằng tài khoản `sansanhatecode`; commit tracker này | CI chưa xem. Claude không merge |
| 2026-12-03 (sau 11:27) | Chủ dự án | — | "sửa tiếp nhóm 2" | Nhóm 2: CQ-6, 8, 10, 20 |
| 2026-12-03 11:46 | Claude | — | Sửa nhóm 2 trên `fix/code-review-group-2` (từ `e9c37ac` của #39): CQ-6, 8, 10, 20 (chi tiết ở mục 4.3). Đính chính báo cáo CQ-6: hai mảng shared không cùng thứ tự | Lint 0, typecheck đạt, 988 test client, 270 test server; source-check CQ-8 và test CQ-20 đỏ trước, xanh sau. `verify` exit 0 lúc 11:50 (mục 5). README bổ sung các file shared mới |
| 2026-12-03 11:58 | Claude | #40 | Chủ dự án yêu cầu commit và mở PR: commit `1a15833`, push `fix/code-review-group-2`, mở [#40](https://github.com/chauipp/board-tools-38/pull/40) với base `fix/code-review-quick-wins` (stack lên #39) bằng tài khoản `sansanhatecode`; commit tracker này | CI chưa xem. Merge #39 trước, rồi đổi base #40 sang `main`. Claude không merge |
| 2026-12-03 (sau 11:58) | Chủ dự án | — | "sửa tiếp nhóm 3" | Nhóm 3: CQ-35, 42, 43 |
| 2026-12-03 12:19 | Claude | — | Sửa nhóm 3 trên `fix/code-review-group-3` (từ `ab2e0d8` của #40): CQ-35, 42, 43 (chi tiết ở mục 4.3) | Lint 0; 975 test client (bỏ 13 test của code đã xoá); 270 test server; quét `no-unused-vars` còn 0. `verify` exit 0 lúc 12:23 (mục 5). Chưa commit, chờ chủ dự án |
| 2026-12-03 (sau 12:24) | Chủ dự án | #41 | "commit rồi mở PR đi" (nhóm 3) | — |
| 2026-12-03 14:09 | Claude | #41 | Chủ dự án yêu cầu commit và mở PR: commit `17db33b`, push `fix/code-review-group-3`, mở [#41](https://github.com/chauipp/board-tools-38/pull/41) với base `fix/code-review-group-2` (stack lên #40) bằng tài khoản `sansanhatecode`; commit tracker này | CI chưa xem. Thứ tự merge #39 → #40 → #41. Claude không merge |
| 2026-12-03 (sau 14:09) | Chủ dự án | — | "sửa tiếp nhóm 4" | Nhóm 4: CQ-11, 12, 14, 16 |
| 2026-12-03 14:44 | Claude | — | Sửa nhóm 4 trên `fix/code-review-group-4` (từ `d7eb7e7` của #41): CQ-11 (`ink-session.js`), CQ-12 (`move-session.js`), CQ-14 (tách PUT, `withNormalizedFlow`), CQ-16 (helper ghép theo trường trong `rebase.js`); CQ-38 sửa một phần (chi tiết ở mục 4.3) | `verify` exit 0 (mục 5). Chưa commit, chờ chủ dự án. Chưa kiểm tay phần vẽ (bút, hình, gôm, giữ tay) và kéo thẻ/khung |
| 2026-12-03 (sau 14:50) | Chủ dự án | #42 | "commit rồi mở PR đi" (nhóm 4) | — |
| 2026-12-03 17:03 | Claude | #42 | Chủ dự án yêu cầu commit và mở PR: commit `4c703a3`, push `fix/code-review-group-4`, mở [#42](https://github.com/chauipp/board-tools-38/pull/42) với base `fix/code-review-group-3` (stack lên #41) bằng tài khoản `sansanhatecode`; commit tracker này | CI chưa xem. Thứ tự merge #39 → #40 → #41 → #42. Claude không merge |
| 2026-12-03 (sau 17:03) | Chủ dự án | #39–#42 | "merge vào main, nhóm 5 mai sẽ làm sau". Chủ dự án tự merge #39–#42 trên GitHub (17:03–17:04) | #39 vào `main`; #40–#42 vào nhánh base của chúng, không vào `main` |
| 2026-12-03 (sau 17:03) | Claude | #39–#42 | Bắt đầu quy trình merge (chỉ đọc trạng thái PR); chủ dự án dừng lệnh giữa chừng | Không merge, không đổi gì |
| 2026-12-04 (trước 08:20) | Chủ dự án | — | "sửa tiếp nhóm 5"; quyết CQ-13: giữ snapshot 24 giờ rồi xoá, `WorkspaceState` xoá ngay | Nhóm 5 = CQ-13 (theo thứ tự đề xuất trong báo cáo gốc) |
| 2026-12-04 08:32 | Claude | — | Phát hiện #40–#42 merge vào nhánh base chứ không vào `main` (ghi ở Hiện trạng, mục 1, mục 2). Sửa CQ-13 trên `fix/code-review-group-5` (từ `35acc5f`): `server/deleted-boards.js`, `BoardSnapshot.orphanedAt`, DELETE board, cron `reconcile`, `pdf-usage.mjs` | `verify` exit 0 (mục 5). Chưa commit, chờ chủ dự án |
| 2026-12-04 (sau 08:32) | Chủ dự án | #43 | "commit rồi mở PR đi" (nhóm 5) | — |
| 2026-12-04 09:57 | Claude | #43 | Commit `99a1601`, push `fix/code-review-group-5`, mở [#43](https://github.com/chauipp/board-tools-38/pull/43) với base `main` (mang nhóm 2–5) bằng tài khoản `sansanhatecode` (lần đầu lỗi vì `gh` đang ở tài khoản khác, đã chuyển); commit tracker này | `git merge-tree` với `main`: không xung đột. CI chưa xem. Claude không merge |
| 2026-12-04 (sau 09:57) | Chủ dự án | — | "sửa tiếp nhóm 6" | Báo cáo gốc chỉ đề xuất 5 nhóm. Claude chọn nhóm 6 = CQ-9 (mục Cao cuối cùng) + các mục TB loại lỗi nhỏ: CQ-25, 26, 27, 28, 29, 31, 32, 33, 34. Các refactor TB lớn hơn để nhóm sau |
| 2026-12-04 10:51 | Claude | — | Sửa nhóm 6 trên `fix/code-review-group-6` (từ `78e8081` của #43); chi tiết ở mục 4.3. CQ-34 chỉ sửa comment | `verify` exit 0 (mục 5). Chưa commit, chờ chủ dự án. Chưa kiểm tay |
| 2026-12-04 (sau 10:51) | Chủ dự án | #44 | "commit rồi mở PR đi" (nhóm 6) | — |
| 2026-12-04 11:03 | Claude | #44 | Commit `933463f`, push `fix/code-review-group-6`, mở [#44](https://github.com/chauipp/board-tools-38/pull/44) với base `fix/code-review-group-5` (stack lên #43, vì #43 chưa merge) bằng tài khoản `sansanhatecode`; commit tracker này | CI chưa xem. PR body và Hiện trạng ghi rõ: đổi base sang `main` sau khi #43 merge. Claude không merge |
| 2026-12-04 (sau 11:03) | Chủ dự án | — | "sửa tiếp nhóm 7" | Claude chọn nhóm 7 = các mục TB loại trùng lặp, rủi ro thấp: CQ-17, 18, 21, 36, 39, 40. CQ-15, 23, 37, 41 và phần còn lại của CQ-38 để nhóm sau |
| 2026-12-04 13:14 | Claude | — | Sửa nhóm 7 trên `fix/code-review-group-7` (từ `1a3d399` của #44); chi tiết ở mục 4.3. CQ-17 so đầu ra từng byte với bản cũ; CQ-39 đổi nhẹ hành vi với `select` | `verify` exit 0 (mục 5). Chưa commit, chờ chủ dự án. Chưa kiểm tay |
| 2026-12-04 (sau 13:14) | Chủ dự án | #45 | "commit rồi mở PR đi" | — |
| 2026-12-04 15:21 | Claude | #45 | Commit `991e562`, push `fix/code-review-group-7`, mở [#45](https://github.com/chauipp/board-tools-38/pull/45) với base `fix/code-review-group-6` (stack lên #44, vì #44 chưa merge) bằng tài khoản `sansanhatecode`; commit tracker này | CI chưa xem. PR body và Hiện trạng ghi rõ thứ tự merge #43 → #44 → #45 và đổi base sang `main`. Claude không merge |
| 2026-12-07 (trước 08:00) | Chủ dự án | — | "sửa tiếp nhóm 8" | Claude chọn nhóm 8 = mọi mục TB còn lại: CQ-15, 23, 37, 38 (phần còn lại), 41 |
| 2026-12-07 08:44 | Claude | — | Sửa nhóm 8 trên `fix/code-review-group-8` (từ `9a590dc` của #45); chi tiết ở mục 4.3. CQ-41 đổi tên nhưng giữ tên model Mongoose `PdfFile`, prefix R2 và thư mục local | `verify` exit 0 (mục 5). Chưa commit, chờ chủ dự án. Chưa kiểm tay |
| 2026-12-07 (sau 08:44) | Chủ dự án | #43–#46 | "commit rồi mở PR đi, sau cùng merge tất cả vào main" | Lần đầu chủ dự án cho Claude merge chuỗi PR rà soát |
| 2026-12-07 08:45 | Claude | #46 | Commit `508f7c7`, push `fix/code-review-group-8`, mở [#46](https://github.com/chauipp/board-tools-38/pull/46) với base `fix/code-review-group-7` bằng tài khoản `sansanhatecode`; commit tracker này | CI #43, #44, #45 xanh, cả ba MERGEABLE/CLEAN. Bước kế: merge theo thứ tự, đổi base sang `main` trước mỗi lần |
