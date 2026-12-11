# 水庭 池塘庭園

放鬆的池塘庭園養成網頁遊戲，以手機直式為主。單一 HTML 檔，WebGL 繪圖，不需要安裝。

## 檔案

- `index.html`：可以直接打開玩的成品（由下面三個檔案組合而成）
- `head.html`：頁面結構與樣式
- `game.js`：遊戲程式
- `tail.html`：結尾
- `docs/content-plan.md`：內容總規劃（系統、訪客、圖鑑）
- `archive/`：之前各階段的備份

## 組合

```bash
{ cat head.html; echo '<script>'; cat game.js; echo '</script>'; cat tail.html; } > index.html
```
