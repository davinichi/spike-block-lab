## JavaScript型チェックの段階導入（2026年12月12日）

作品保存・履歴・接続管理にJSDocとTypeScriptによる開発時の検査を追加しました。JavaScript、作品形式、保存キー、動作と版番号は維持しています。[検査手順](docs/JAVASCRIPT-TYPECHECK.md) ／ [検証記録](docs/JS-TYPECHECK-VALIDATION.md) ／ [利用者向け説明](docs/typecheck-guide.html)。本体への再転送は不要です。


## SBL・EBL・NBL 機能比較（2026年12月11日）

SBL 1.6.4／EBL 0.27.0／NBL 0.4.0。共通改善、機種固有の違い、アプリの実装差を区別した比較表です。[PDF](docs/blocklab-feature-comparison-2026-12-11.pdf) ／ [HTML](docs/blocklab-feature-comparison-2026-12-11.html) ／ [編集用Markdown](docs/blocklab-feature-comparison-2026-12-11.md)。

# SPIKE Block Lab（SBL）

Chromebook・WindowsのChrome／EdgeからSPIKE PrimeをプログラミングするWebアプリです。ブロックとPythonを見比べ、本体へ転送して動かせます。

**現行版：v1.6.6 ／ 更新日：2026年12月14日**

- [通常サイト](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/)
- [Cloudflare Pages](https://spike-block-lab.pages.dev/)（正式運用後は通常サイト、ChatGPT Siteを予備サイトにする方針）
- 旧GitHub Pagesは2026年12月14日に公開停止しました。ソースリポジトリは継続使用します。
- [ドキュメント一覧](docs/README.md)
- [基本HTMLマニュアル（v1.6.4）](docs/manuals/manual-v1.6.4.html) ／ [基本PDFマニュアル（v1.6.4）](docs/manuals/SPIKE-Block-Lab-manual-v1.6.4.pdf)
- [変更履歴](CHANGELOG.md) ／ [学校サーバー用ファイルと手順](deploy/README.md)

## 最近の改善

v1.6.6で「転送して実行」を黄色・濃い文字へ変更しました。「SPIKEに転送」は青、「実行を停止」は赤い文字と枠です。ボタンの動作と作品形式は維持しています。[色と操作のマニュアル追補](docs/run-button-guide-v1.6.6.html) ／ [検証記録](docs/TRANSFER-RUN-VALIDATION.md)。Cloudflare Pages v1.6.5の接続・Primary_School_02の前後進と左右旋回が正常だったとの利用者報告も、条件を分けて記録しました。

v1.6.5では有限の直進・旋回終了後に両輪の回転角を確認してから次へ進みます。「0秒待つ」は追加待機なしです。基本マニュアルに加え[追補HTML](docs/motion-stop-guide-v1.6.5.html)／[追補PDF](docs/motion-stop-guide-v1.6.5.pdf)を併読してください。本体への再転送が必要です。2026年12月11日、利用者からSBL v1.6.5が「正常に動作しました」との実機報告を受領しました。今回の使用条件での正常動作を確認済みです。詳細な機材条件や距離・角度の実測値は未記録です。 [実機確認と検証記録](docs/MOTION-STOP-VALIDATION.md)に反映しています。


v1.6.4では右下の照準ボタンでスタートを標準倍率85％で中央に表示します。スタートなしは全体表示。配置と作品内容は変わりません。予備サイトも依頼によりv1.6.4へ更新しました。


作品の自動退避と復元履歴、退避失敗時のファイル保存確認、履歴の削除、折りたたんだマイブロック定義の削除防止、読み込み時の表示位置統一、0秒待機と条件ループ後の動作改善を反映しています。接続する本体名と保存場所の番号を区別し、選択画面の案内を追加しました。学校向け配布機能は通常画面から一時的に隠し、この端末への一覧適用は利用できます。

## 作品と運用

自動保存・履歴は端末のブラウザー内で管理します。クラウドへの作品保存ではありません。通常サイト・予備サイト・学校サーバー間ではファイルで作品を移します。詳しくは[授業と復旧のガイド](docs/CLASSROOM-GUIDE.md)を参照してください。

授業での安定した利用と不具合修正を優先し、既存作品の互換性を維持します。EBL・EBL-RTはプレビュー開発を継続します。SPIKE-RTへの統合は将来構想で、現行SBLは標準Hub OS用です。

## ソースと検証

`src/`はアプリ、`tests/`は自動試験、`scripts/`はビルドと配布、`docs/`は資料、`deploy/`は別サーバー向けファイルです。Node.js 24以上で `npm ci`、`npm test`、`npm run build` を実行します。構成を変えずに配布する場合はビルド済みZIPを使用できます。

自動試験・模擬動作と実機確認は区別します。学校端末や本体での確認範囲は[確認資料](docs/TESTING.md)と各版の記録を参照してください。

## ライセンス

[利用条件](LICENSE.txt) ／ [第三者ライセンス](THIRD_PARTY.md)。教育目的（有料授業・研修を含む）の条件と免責は本文を確認してください。

過去のREADMEの詳しい記録は[記録保管資料](docs/RELEASE-NOTES-ARCHIVE.md)へ移しました。現行の操作案内は上記の資料一覧を参照してください。
